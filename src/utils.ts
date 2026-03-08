import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export function newId(): string {
  return crypto.randomUUID();
}

export function sha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function ensureDir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function ensureDataDirs(baseDir: string): {
  uploadsDir: string;
  audioDir: string;
  exportsDir: string;
} {
  const uploadsDir = path.join(baseDir, "uploads");
  const audioDir = path.join(baseDir, "audio");
  const exportsDir = path.join(baseDir, "exports");
  ensureDir(baseDir);
  ensureDir(uploadsDir);
  ensureDir(audioDir);
  ensureDir(exportsDir);
  return { uploadsDir, audioDir, exportsDir };
}

export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0 || end <= start) {
    throw new Error("No JSON object found in model output.");
  }
  return JSON.parse(text.slice(start, end + 1));
}
