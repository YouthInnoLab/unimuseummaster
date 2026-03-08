import type {
  AnalyzePhotoResponse,
  GenerateResponsePayload,
  GenerateResponseResult,
} from "@/types/api";

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

async function parseError(res: Response): Promise<never> {
  let payload: ApiErrorPayload = {};
  try {
    payload = (await res.json()) as ApiErrorPayload;
  } catch {
    payload = {};
  }
  throw new Error(payload.error?.message || `HTTP ${res.status}`);
}

export class ApiClient {
  constructor(private readonly baseUrl: string) {}

  async createSession(): Promise<{ session_id: string }> {
    const res = await fetch(`${this.baseUrl}/v1/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!res.ok) return parseError(res);
    return (await res.json()) as { session_id: string };
  }

  async analyzePhoto(params: {
    file: File;
    sessionId: string;
    language: string;
    museumCode?: string;
  }): Promise<AnalyzePhotoResponse> {
    const form = new FormData();
    form.append("file", params.file);
    form.append("session_id", params.sessionId);
    form.append("language", params.language);
    if (params.museumCode) {
      form.append("museum_code", params.museumCode);
    }
    const res = await fetch(`${this.baseUrl}/v1/photos/analyze`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) return parseError(res);
    return (await res.json()) as AnalyzePhotoResponse;
  }

  async generateResponse(payload: GenerateResponsePayload): Promise<GenerateResponseResult> {
    const res = await fetch(`${this.baseUrl}/v1/responses/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return parseError(res);
    return (await res.json()) as GenerateResponseResult;
  }

  async synthesizeAudio(payload: {
    recordId: string;
    voiceId: string;
    audioFormat: "mp3" | "wav";
  }): Promise<{ audio_uri: string }> {
    const res = await fetch(`${this.baseUrl}/v1/audio/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        record_id: payload.recordId,
        voice_id: payload.voiceId,
        audio_format: payload.audioFormat,
      }),
    });
    if (!res.ok) return parseError(res);
    return (await res.json()) as { audio_uri: string };
  }

  async listRecords(sessionId: string): Promise<{ items: Array<Record<string, unknown>> }> {
    const res = await fetch(`${this.baseUrl}/v1/records?session_id=${encodeURIComponent(sessionId)}`);
    if (!res.ok) return parseError(res);
    return (await res.json()) as { items: Array<Record<string, unknown>> };
  }

  async getRecord(recordId: string): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.baseUrl}/v1/records/${recordId}`);
    if (!res.ok) return parseError(res);
    return (await res.json()) as Record<string, unknown>;
  }

  async exportRecord(recordId: string): Promise<{ export_uri: string }> {
    const res = await fetch(`${this.baseUrl}/v1/records/${recordId}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "txt" }),
    });
    if (!res.ok) return parseError(res);
    return (await res.json()) as { export_uri: string };
  }
}
