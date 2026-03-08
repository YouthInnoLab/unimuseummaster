import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 3000),
  openAiApiKey: process.env.OPENAI_API_KEY ?? "",
  modelVision: process.env.OPENAI_MODEL_VISION ?? "gpt-4.1-mini",
  modelText: process.env.OPENAI_MODEL_TEXT ?? "gpt-4.1",
  modelTts: process.env.OPENAI_MODEL_TTS ?? "gpt-4o-mini-tts",
  defaultLanguage: process.env.DEFAULT_LANGUAGE ?? "en",
  dataDir: path.resolve(process.cwd(), "data"),
};

if (!config.openAiApiKey) {
  throw new Error("Missing OPENAI_API_KEY in environment.");
}
