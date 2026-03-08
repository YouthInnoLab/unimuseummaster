import OpenAI from "openai";
import { z } from "zod";
import { config } from "./config.js";
import type {
  GeneratedNarration,
  ResponseMode,
  RetrievalSource,
  VisionAnalysisResult,
} from "./types.js";
import { extractJson } from "./utils.js";

const client = new OpenAI({ apiKey: config.openAiApiKey });

const visionOutputSchema = z.object({
  labels: z.array(z.object({ name: z.string(), score: z.number().min(0).max(1) })).default([]),
  ocrText: z.string().default(""),
  detectedEntities: z
    .array(z.object({ type: z.string(), name: z.string(), score: z.number().min(0).max(1) }))
    .default([]),
  confidence: z.number().min(0).max(1).default(0.5),
});

const narrationOutputSchema = z.object({
  title: z.string().default("Museum Object"),
  textOutput: z.string().min(1),
  confidence: z.number().min(0).max(1).default(0.5),
});

function modeInstruction(mode: ResponseMode): string {
  if (mode === "summary") {
    return "80-150 words, max 3 short paragraphs. Include what it is, why it matters, and one memorable fact.";
  }
  if (mode === "details") {
    return "250-500 words, 4-7 paragraphs. Include identification, historical context, technique/material, interpretation, and museum relevance.";
  }
  return "700-1200 words, 8-12 paragraphs. Include deep formal analysis, historical debates, provenance caveats, and comparisons.";
}

function responseText(resp: unknown): string {
  const typed = resp as { output_text?: string };
  if (typed.output_text && typed.output_text.trim()) return typed.output_text;
  const serialized = JSON.stringify(resp);
  if (!serialized) throw new Error("No text output from OpenAI response.");
  return serialized;
}

export async function analyzePhotoWithOpenAI(args: {
  imageBase64: string;
  mimeType: string;
  language: string;
}): Promise<VisionAnalysisResult> {
  const prompt = `Analyze this museum photo and return JSON only:
{
  "labels":[{"name":"string","score":0.0}],
  "ocrText":"string",
  "detectedEntities":[{"type":"artist|object|style|period|text","name":"string","score":0.0}],
  "confidence":0.0
}
Rules:
- Be factual and concise.
- If unsure, lower confidence.
- Output valid JSON only.
- Language of values: ${args.language}.`;

  const resp = await client.responses.create({
    model: config.modelVision,
    input: [
      {
        role: "user",
        content: [
          { type: "input_text", text: prompt },
          {
            type: "input_image",
            image_url: `data:${args.mimeType};base64,${args.imageBase64}`,
            detail: "auto",
          },
        ],
      },
    ],
  });

  const parsed = visionOutputSchema.parse(extractJson(responseText(resp)));
  return {
    labels: parsed.labels,
    ocrText: parsed.ocrText,
    detectedEntities: parsed.detectedEntities,
    confidence: parsed.confidence,
    raw: parsed,
  };
}

export async function generateNarrationWithOpenAI(args: {
  mode: ResponseMode;
  language: string;
  museumName?: string | null;
  vision: VisionAnalysisResult;
  sources: RetrievalSource[];
}): Promise<GeneratedNarration> {
  const system = `You are UniMuseum Assistant, a factual museum guide.
Prioritize retrieval sources, state uncertainty when needed, and avoid invented facts.
Output valid JSON only.`;

  const user = {
    mode: args.mode,
    instruction: modeInstruction(args.mode),
    language: args.language,
    museumName: args.museumName ?? null,
    vision: {
      labels: args.vision.labels,
      ocrText: args.vision.ocrText,
      detectedEntities: args.vision.detectedEntities,
      confidence: args.vision.confidence,
    },
    retrievalSources: args.sources,
    outputSchema: {
      title: "string",
      textOutput: "string",
      confidence: "number 0..1",
    },
  };

  const resp = await client.responses.create({
    model: config.modelText,
    temperature: 0.2,
    input: [
      { role: "system", content: [{ type: "input_text", text: system }] },
      { role: "user", content: [{ type: "input_text", text: JSON.stringify(user) }] },
    ],
  });

  const parsed = narrationOutputSchema.parse(extractJson(responseText(resp)));
  return {
    title: parsed.title,
    textOutput: parsed.textOutput,
    confidence: parsed.confidence,
    sources: args.sources,
  };
}

export async function synthesizeSpeechWithOpenAI(args: {
  text: string;
  voiceId: string;
  audioFormat: "mp3" | "wav";
}): Promise<Buffer> {
  const speech = await client.audio.speech.create({
    model: config.modelTts,
    voice: args.voiceId as "alloy",
    input: args.text,
    response_format: args.audioFormat,
  });
  const bytes = await speech.arrayBuffer();
  return Buffer.from(bytes);
}
