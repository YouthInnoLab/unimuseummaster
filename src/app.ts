import cors from "cors";
import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { z } from "zod";
import mime from "mime-types";
import { config } from "./config.js";
import {
  createAudioOutput,
  createPhoto,
  createSession,
  createVisitRecord,
  createVisionResult,
  getRecord,
  getSession,
  getVisionResult,
  listRecordsBySession,
} from "./db.js";
import { retrieveSources } from "./knowledge-base.js";
import {
  analyzePhotoWithOpenAI,
  generateNarrationWithOpenAI,
  synthesizeSpeechWithOpenAI,
} from "./openai-service.js";
import { ensureDataDirs, newId, sha256 } from "./utils.js";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

const { uploadsDir, audioDir, exportsDir } = ensureDataDirs(config.dataDir);

app.use(cors());
app.use(express.json({ limit: "3mb" }));
app.use("/public/audio", express.static(audioDir));
app.use("/public/exports", express.static(exportsDir));
app.use("/app", express.static(path.resolve(process.cwd(), "apps", "web")));

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post("/v1/sessions", (req: Request, res: Response) => {
  const schema = z
    .object({
      user_id: z.string().optional(),
      museum_id: z.string().optional(),
      device_id: z.string().optional(),
    })
    .default({});
  const input = schema.parse(req.body ?? {});
  const created = createSession({
    userId: input.user_id ?? null,
    museumId: input.museum_id ?? null,
    deviceId: input.device_id ?? null,
  });
  res.status(201).json({ session_id: created.id });
});

app.post("/v1/photos/analyze", upload.single("file"), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: { code: "INVALID_INPUT", message: "Missing image file." } });
    }
    const bodySchema = z.object({
      session_id: z.string().optional(),
      museum_id: z.string().optional(),
      museum_code: z.string().optional(),
      language: z.string().optional(),
    });
    const input = bodySchema.parse(req.body ?? {});
    const language = input.language ?? config.defaultLanguage;

    let sessionId = input.session_id;
    if (!sessionId) {
      sessionId = createSession({ museumId: input.museum_id ?? null }).id;
    }
    if (!getSession(sessionId)) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Session not found." } });
    }

    const ext = mime.extension(req.file.mimetype) || "bin";
    const uploadId = newId();
    const filePath = path.join(uploadsDir, `${uploadId}.${ext}`);
    fs.writeFileSync(filePath, req.file.buffer);

    const photo = createPhoto({
      sessionId,
      storageUri: filePath,
      sha256: sha256(req.file.buffer),
      mimeType: req.file.mimetype,
    });

    const imageBase64 = req.file.buffer.toString("base64");
    const vision = await analyzePhotoWithOpenAI({
      imageBase64,
      mimeType: req.file.mimetype,
      language,
    });
    const visionResult = createVisionResult(photo.id, config.modelVision, "v1", vision);
    const retrieval = retrieveSources({
      museumCode: input.museum_code ?? null,
      entities: vision.detectedEntities,
      labels: vision.labels,
      ocrText: vision.ocrText,
      limit: 8,
    });

    return res.json({
      session_id: sessionId,
      photo_id: photo.id,
      vision_result_id: visionResult.id,
      vision_result: {
        labels: vision.labels,
        ocrText: vision.ocrText,
        detectedEntities: vision.detectedEntities,
        confidence: vision.confidence,
      },
      detected_entities: vision.detectedEntities,
      retrieval_preview: retrieval,
      confidence: vision.confidence,
    });
  } catch (error) {
    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error instanceof Error ? error.message : "Unknown server error",
      },
    });
  }
});

app.post("/v1/responses/generate", async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      session_id: z.string(),
      photo_id: z.string(),
      vision_result_id: z.string(),
      mode: z.enum(["summary", "details", "intensive"]),
      language: z.string().optional(),
      museum_name: z.string().optional(),
      museum_id: z.string().optional(),
      museum_code: z.string().optional(),
    });
    const input = schema.parse(req.body);
    const visionResult = getVisionResult(input.vision_result_id);
    if (!visionResult) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Vision result not found." } });
    }
    const sources = retrieveSources({
      museumCode: input.museum_code ?? null,
      entities: visionResult.detectedEntities,
      labels: visionResult.labels,
      ocrText: visionResult.ocrText,
      limit: 12,
    });

    const generated = await generateNarrationWithOpenAI({
      mode: input.mode,
      language: input.language ?? config.defaultLanguage,
      museumName: input.museum_name ?? null,
      vision: visionResult,
      sources,
    });

    const record = createVisitRecord({
      sessionId: input.session_id,
      photoId: input.photo_id,
      visionResultId: input.vision_result_id,
      museumId: input.museum_id ?? null,
      language: input.language ?? config.defaultLanguage,
      mode: input.mode,
      title: generated.title,
      textOutput: generated.textOutput,
      confidence: generated.confidence,
      sources: generated.sources,
      modelName: config.modelText,
      modelVersion: "v1",
    });

    return res.json({
      record_id: record.id,
      title: generated.title,
      mode: input.mode,
      text_output: generated.textOutput,
      confidence: generated.confidence,
      sources: generated.sources,
    });
  } catch (error) {
    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error instanceof Error ? error.message : "Unknown server error",
      },
    });
  }
});

app.post("/v1/audio/synthesize", async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      record_id: z.string(),
      voice_id: z.string().default("alloy"),
      audio_format: z.enum(["mp3", "wav"]).default("mp3"),
      text: z.string().min(1).optional(),
    });
    const input = schema.parse(req.body);
    const record = getRecord(input.record_id) as
      | { text_output?: string }
      | undefined;
    const text = input.text ?? record?.text_output;
    if (!text) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Record or text not found." } });
    }

    const audioBuffer = await synthesizeSpeechWithOpenAI({
      text,
      voiceId: input.voice_id,
      audioFormat: input.audio_format,
    });
    const fileName = `${newId()}.${input.audio_format}`;
    const filePath = path.join(audioDir, fileName);
    fs.writeFileSync(filePath, audioBuffer);

    const saved = createAudioOutput({
      recordId: input.record_id,
      voiceId: input.voice_id,
      audioFormat: input.audio_format,
      storageUri: filePath,
    });

    return res.json({
      audio_output_id: saved.id,
      record_id: input.record_id,
      audio_uri: `/public/audio/${fileName}`,
    });
  } catch (error) {
    return res.status(500).json({
      error: {
        code: "TTS_FAILURE",
        message: error instanceof Error ? error.message : "TTS generation failed",
      },
    });
  }
});

app.get("/v1/records", (req: Request, res: Response) => {
  const schema = z.object({
    session_id: z.string(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    offset: z.coerce.number().int().min(0).optional(),
  });
  const input = schema.parse(req.query);
  const items = listRecordsBySession(input.session_id, input.limit ?? 20, input.offset ?? 0);
  res.json({ items });
});

app.get("/v1/records/:recordId", (req: Request, res: Response) => {
  const recordId = String(req.params.recordId);
  const row = getRecord(recordId) as
    | {
        id: string;
        text_output: string;
        mode: string;
        title: string;
        confidence: number;
        sources_json: string;
        audio_output_id: string | null;
        audio_uri: string | null;
      }
    | undefined;
  if (!row) {
    return res.status(404).json({ error: { code: "NOT_FOUND", message: "Record not found." } });
  }
  return res.json({
    record_id: row.id,
    text_output: row.text_output,
    mode: row.mode,
    title: row.title,
    confidence: row.confidence,
    sources: JSON.parse(row.sources_json || "[]"),
    audio: row.audio_output_id
      ? {
          audio_output_id: row.audio_output_id,
          audio_uri: row.audio_uri && row.audio_uri.startsWith("/public/")
            ? row.audio_uri
            : `/public/audio/${path.basename(row.audio_uri || "")}`,
        }
      : null,
  });
});

app.post("/v1/records/:recordId/export", (req: Request, res: Response) => {
  const schema = z.object({ format: z.literal("txt").default("txt") });
  schema.parse(req.body ?? {});
  const recordId = String(req.params.recordId);
  const row = getRecord(recordId) as
    | { id: string; title: string; text_output: string; mode: string }
    | undefined;
  if (!row) {
    return res.status(404).json({ error: { code: "NOT_FOUND", message: "Record not found." } });
  }

  const safeTitle = (row.title || "museum-record").replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileName = `${safeTitle}-${row.id}.txt`;
  const filePath = path.join(exportsDir, fileName);
  const content = `Title: ${row.title}\nMode: ${row.mode}\nRecord ID: ${row.id}\n\n${row.text_output}\n`;
  fs.writeFileSync(filePath, content, "utf8");

  return res.json({ export_uri: `/public/exports/${fileName}` });
});

export { app };
