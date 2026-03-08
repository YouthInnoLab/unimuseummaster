export type ResponseMode = "summary" | "details" | "intensive";

export interface VisionEntity {
  type: string;
  name: string;
  score: number;
}

export interface VisionLabel {
  name: string;
  score: number;
}

export interface VisionAnalysisResult {
  labels: VisionLabel[];
  ocrText: string;
  detectedEntities: VisionEntity[];
  confidence: number;
  raw: unknown;
}

export interface RetrievalSource {
  title: string;
  sourceRef: string;
  snippet: string;
  score: number;
}

export interface GeneratedNarration {
  title: string;
  textOutput: string;
  confidence: number;
  sources: RetrievalSource[];
}
