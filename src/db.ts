import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { ensureDir, newId } from "./utils.js";
import type {
  ResponseMode,
  RetrievalSource,
  VisionAnalysisResult,
} from "./types.js";

export interface CreateSessionInput {
  userId?: string | null;
  museumId?: string | null;
  deviceId?: string | null;
}

export interface CreatePhotoInput {
  sessionId: string;
  storageUri: string;
  sha256: string;
  mimeType: string;
}

export interface CreateVisitRecordInput {
  sessionId: string;
  photoId: string;
  visionResultId: string;
  museumId?: string | null;
  language: string;
  mode: ResponseMode;
  title: string;
  textOutput: string;
  confidence: number;
  sources: RetrievalSource[];
  modelName: string;
  modelVersion: string;
}

export interface CreateAudioOutputInput {
  recordId: string;
  voiceId: string;
  audioFormat: string;
  durationMs?: number | null;
  storageUri: string;
}

interface SessionRow {
  id: string;
  user_id: string | null;
  museum_id: string | null;
  device_id: string | null;
  started_at: string;
}

interface PhotoRow {
  id: string;
  session_id: string;
  storage_uri: string;
  sha256: string;
  mime_type: string;
  created_at: string;
}

interface VisionResultRow {
  id: string;
  photo_id: string;
  model_name: string;
  model_version: string;
  labels_json: string;
  ocr_text: string;
  detected_entities_json: string;
  raw_output_json: string;
  confidence: number;
  created_at: string;
}

interface VisitRecordRow {
  id: string;
  session_id: string;
  photo_id: string;
  vision_result_id: string;
  museum_id: string | null;
  language: string;
  mode: ResponseMode;
  title: string;
  text_output: string;
  confidence: number;
  sources_json: string;
  model_name: string;
  model_version: string;
  created_at: string;
}

interface AudioOutputRow {
  id: string;
  record_id: string;
  voice_id: string;
  audio_format: string;
  duration_ms: number | null;
  storage_uri: string;
  created_at: string;
}

interface DbShape {
  sessions: SessionRow[];
  photos: PhotoRow[];
  vision_results: VisionResultRow[];
  visit_records: VisitRecordRow[];
  audio_outputs: AudioOutputRow[];
}

const dbDir = path.join(config.dataDir, "db");
const dbFile = path.join(dbDir, "unimuseum.json");

const state: DbShape = {
  sessions: [],
  photos: [],
  vision_results: [],
  visit_records: [],
  audio_outputs: [],
};

function saveDb(): void {
  fs.writeFileSync(dbFile, JSON.stringify(state, null, 2), "utf8");
}

export function initDb(): void {
  ensureDir(dbDir);
  if (!fs.existsSync(dbFile)) {
    saveDb();
    return;
  }
  const raw = fs.readFileSync(dbFile, "utf8");
  if (!raw.trim()) return;
  const parsed = JSON.parse(raw) as Partial<DbShape>;
  state.sessions = parsed.sessions ?? [];
  state.photos = parsed.photos ?? [];
  state.vision_results = parsed.vision_results ?? [];
  state.visit_records = parsed.visit_records ?? [];
  state.audio_outputs = parsed.audio_outputs ?? [];
}

export function createSession(input: CreateSessionInput): { id: string } {
  const id = newId();
  state.sessions.push({
    id,
    user_id: input.userId ?? null,
    museum_id: input.museumId ?? null,
    device_id: input.deviceId ?? null,
    started_at: new Date().toISOString(),
  });
  saveDb();
  return { id };
}

export function getSession(sessionId: string): { id: string } | undefined {
  const found = state.sessions.find((s) => s.id === sessionId);
  if (!found) return undefined;
  return { id: found.id };
}

export function createPhoto(input: CreatePhotoInput): { id: string } {
  const id = newId();
  state.photos.push({
    id,
    session_id: input.sessionId,
    storage_uri: input.storageUri,
    sha256: input.sha256,
    mime_type: input.mimeType,
    created_at: new Date().toISOString(),
  });
  saveDb();
  return { id };
}

export function createVisionResult(
  photoId: string,
  modelName: string,
  modelVersion: string,
  result: VisionAnalysisResult
): { id: string } {
  const id = newId();
  state.vision_results.push({
    id,
    photo_id: photoId,
    model_name: modelName,
    model_version: modelVersion,
    labels_json: JSON.stringify(result.labels),
    ocr_text: result.ocrText ?? "",
    detected_entities_json: JSON.stringify(result.detectedEntities),
    raw_output_json: JSON.stringify(result.raw),
    confidence: result.confidence,
    created_at: new Date().toISOString(),
  });
  saveDb();
  return { id };
}

export function getVisionResult(visionResultId: string): VisionAnalysisResult | null {
  const row = state.vision_results.find((r) => r.id === visionResultId);
  if (!row) return null;
  return {
    labels: JSON.parse(row.labels_json || "[]"),
    ocrText: row.ocr_text ?? "",
    detectedEntities: JSON.parse(row.detected_entities_json || "[]"),
    raw: JSON.parse(row.raw_output_json || "{}"),
    confidence: row.confidence ?? 0.5,
  };
}

export function createVisitRecord(input: CreateVisitRecordInput): { id: string } {
  const id = newId();
  state.visit_records.push({
    id,
    session_id: input.sessionId,
    photo_id: input.photoId,
    vision_result_id: input.visionResultId,
    museum_id: input.museumId ?? null,
    language: input.language,
    mode: input.mode,
    title: input.title,
    text_output: input.textOutput,
    confidence: input.confidence,
    sources_json: JSON.stringify(input.sources),
    model_name: input.modelName,
    model_version: input.modelVersion,
    created_at: new Date().toISOString(),
  });
  saveDb();
  return { id };
}

export function createAudioOutput(input: CreateAudioOutputInput): { id: string } {
  const id = newId();
  state.audio_outputs.push({
    id,
    record_id: input.recordId,
    voice_id: input.voiceId,
    audio_format: input.audioFormat,
    duration_ms: input.durationMs ?? null,
    storage_uri: input.storageUri,
    created_at: new Date().toISOString(),
  });
  saveDb();
  return { id };
}

export function listRecordsBySession(sessionId: string, limit = 20, offset = 0): unknown[] {
  return state.visit_records
    .filter((r) => r.session_id === sessionId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(offset, offset + limit)
    .map((r) => ({
      id: r.id,
      created_at: r.created_at,
      mode: r.mode,
      title: r.title,
      confidence: r.confidence,
    }));
}

export function getRecord(recordId: string): unknown {
  const vr = state.visit_records.find((r) => r.id === recordId);
  if (!vr) return undefined;
  const ao = state.audio_outputs
    .filter((a) => a.record_id === recordId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return {
    id: vr.id,
    session_id: vr.session_id,
    photo_id: vr.photo_id,
    mode: vr.mode,
    title: vr.title,
    text_output: vr.text_output,
    confidence: vr.confidence,
    sources_json: vr.sources_json,
    created_at: vr.created_at,
    audio_output_id: ao?.id ?? null,
    audio_uri: ao?.storage_uri ?? null,
    audio_format: ao?.audio_format ?? null,
  };
}
