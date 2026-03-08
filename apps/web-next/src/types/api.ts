export type ResponseMode = "summary" | "details" | "intensive";

export interface VisionLabel {
  name: string;
  score: number;
}

export interface VisionEntity {
  type: string;
  name: string;
  score: number;
}

export interface AnalyzePhotoResponse {
  session_id: string;
  photo_id: string;
  vision_result_id: string;
  vision_result: {
    labels: VisionLabel[];
    ocrText: string;
    detectedEntities: VisionEntity[];
    confidence: number;
  };
  detected_entities: VisionEntity[];
  retrieval_preview: Array<{
    title: string;
    sourceRef: string;
    snippet: string;
    score: number;
  }>;
  confidence: number;
}

export interface GenerateResponsePayload {
  session_id: string;
  photo_id: string;
  vision_result_id: string;
  mode: ResponseMode;
  language: string;
  museum_code?: string;
}

export interface GenerateResponseResult {
  record_id: string;
  title: string;
  mode: ResponseMode;
  text_output: string;
  confidence: number;
}
