import { pipeline, env } from "@huggingface/transformers";
import fs from "node:fs";
import path from "node:path";

// Models are downloaded once from the Hugging Face hub and cached on disk.
env.cacheDir = process.env.MODEL_CACHE_DIR || path.resolve(".cache/models");

const MODEL = "Xenova/all-MiniLM-L6-v2";
let extractorPromise = null;

function getExtractor() {
  extractorPromise ??= pipeline("feature-extraction", MODEL, { dtype: "q8" });
  return extractorPromise;
}

/** Embeds a list of strings into L2-normalised 384-d Float32Arrays. */
export async function embed(texts, batchSize = 64) {
  const extractor = await getExtractor();
  const vectors = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const output = await extractor(batch, { pooling: "mean", normalize: true });
    const [rows, dims] = output.dims;
    for (let r = 0; r < rows; r++) {
      vectors.push(output.data.slice(r * dims, (r + 1) * dims));
    }
  }
  return vectors;
}

export async function embedOne(text) {
  const [v] = await embed([text]);
  return v;
}

/** Cosine similarity of two normalised vectors (a plain dot product). */
export function cosine(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/**
 * Embeds a word list once and caches the matrix as a binary file, so later
 * server starts load in milliseconds instead of re-running the model.
 */
export async function loadOrBuildMatrix(words, cacheFile) {
  const dims = 384;
  if (fs.existsSync(cacheFile)) {
    const buf = fs.readFileSync(cacheFile);
    const all = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
    if (all.length === words.length * dims) {
      return words.map((_, i) => all.subarray(i * dims, (i + 1) * dims));
    }
  }
  console.log(`[ai] embedding ${words.length} vocabulary words (first run only)...`);
  const vectors = await embed(words);
  const flat = new Float32Array(words.length * dims);
  vectors.forEach((v, i) => flat.set(v, i * dims));
  fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
  fs.writeFileSync(cacheFile, Buffer.from(flat.buffer));
  return vectors;
}
