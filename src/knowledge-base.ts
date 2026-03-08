import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import type { RetrievalSource, VisionEntity, VisionLabel } from "./types.js";

interface KnowledgeDoc {
  title: string;
  sourceRef: string;
  museumCode: string | null;
  body: string;
}

const knowledgeDir = path.join(config.dataDir, "knowledge");

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function extractMuseumCode(fileName: string): string | null {
  const [prefix] = fileName.split("_");
  if (!prefix || prefix === "global") return null;
  return prefix;
}

export function loadKnowledge(): KnowledgeDoc[] {
  if (!fs.existsSync(knowledgeDir)) return [];
  const files = fs
    .readdirSync(knowledgeDir)
    .filter((f: string) => f.endsWith(".md") || f.endsWith(".txt"));
  const docs: KnowledgeDoc[] = [];
  for (const file of files) {
    const fullPath = path.join(knowledgeDir, file);
    const raw = fs.readFileSync(fullPath, "utf8");
    const lines = raw.split(/\r?\n/);
    const title = lines[0]?.replace(/^#\s*/, "").trim() || file;
    docs.push({
      title,
      sourceRef: `local:${file}`,
      museumCode: extractMuseumCode(file),
      body: raw,
    });
  }
  return docs;
}

function buildQuery(entities: VisionEntity[], labels: VisionLabel[], ocrText: string): string {
  return [
    ...entities.map((e) => e.name),
    ...labels.map((l) => l.name),
    ocrText,
  ]
    .filter(Boolean)
    .join(" ");
}

export function retrieveSources(args: {
  museumCode?: string | null;
  entities: VisionEntity[];
  labels: VisionLabel[];
  ocrText: string;
  limit?: number;
}): RetrievalSource[] {
  const docs = loadKnowledge();
  if (docs.length === 0) return [];
  const query = buildQuery(args.entities, args.labels, args.ocrText);
  const terms = new Set(tokenize(query));
  const museumCode = args.museumCode ?? null;
  const scored = docs
    .map((doc) => {
      if (museumCode && doc.museumCode && doc.museumCode !== museumCode) {
        return { doc, score: 0 };
      }
      const bodyTerms = tokenize(doc.body);
      let overlap = 0;
      for (const term of bodyTerms) {
        if (terms.has(term)) overlap += 1;
      }
      const museumBoost = museumCode && doc.museumCode === museumCode ? 20 : 0;
      return { doc, score: overlap + museumBoost };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, args.limit ?? 8);

  return scored.map((item) => ({
    title: item.doc.title,
    sourceRef: item.doc.sourceRef,
    snippet: item.doc.body.slice(0, 500),
    score: Math.min(0.99, item.score / 50),
  }));
}
