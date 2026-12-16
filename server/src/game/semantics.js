import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cosine, embedOne, loadOrBuildMatrix } from "../ai/embeddings.js";
import { SECRETS } from "../data/secrets.js";

const here = path.dirname(fileURLToPath(import.meta.url));

export function normaliseWord(raw) {
  return String(raw ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z]/g, "");
}

export function temperatureLabel(temp) {
  if (temp >= 100) return "found";
  if (temp >= 85) return "scorching";
  if (temp >= 65) return "hot";
  if (temp >= 40) return "warm";
  if (temp >= 15) return "cool";
  return "frozen";
}

/**
 * Pure scoring maths, kept separate from the model so it can be unit tested.
 * `ranked` is the vocabulary sorted by similarity to the secret (secret first).
 */
export function buildScale(rankedSims) {
  const top = rankedSims[1] ?? 1; // closest word that is not the secret itself
  const floor = rankedSims[Math.min(rankedSims.length - 1, 800)] ?? 0;
  return { top, floor };
}

export function temperatureFor(sim, scale) {
  if (sim >= 0.9999) return 100;
  const t = (sim - scale.floor) / Math.max(1e-6, scale.top - scale.floor);
  return Math.round(Math.max(0, Math.min(0.99, t)) * 99 * 10) / 10;
}

export class Semantics {
  constructor() {
    this.words = [];
    this.vectors = [];
    this.index = new Map();
    this.cache = new Map(); // embeddings for words outside the vocabulary
  }

  async init() {
    const raw = fs.readFileSync(path.join(here, "../data/vocabulary.txt"), "utf8");
    const set = new Set(raw.split(/\s+/).map(normaliseWord).filter(Boolean));
    SECRETS.forEach((w) => set.add(w));
    this.words = [...set].sort();
    this.words.forEach((w, i) => this.index.set(w, i));
    const cacheFile = path.resolve(".cache", `vocab-${this.words.length}.bin`);
    this.vectors = await loadOrBuildMatrix(this.words, cacheFile);
    console.log(`[game] vocabulary ready: ${this.words.length} words`);
    return this;
  }

  /** Precomputes everything a round needs for one secret word. */
  prepareRound(secret) {
    const sv = this.vectors[this.index.get(secret)];
    const scored = this.words.map((w, i) => ({ word: w, sim: cosine(sv, this.vectors[i]) }));
    scored.sort((a, b) => b.sim - a.sim);
    const rank = new Map(scored.map((s, i) => [s.word, i])); // secret has rank 0
    const scale = buildScale(scored.map((s) => s.sim));
    return { secret, secretVector: sv, scored, rank, scale };
  }

  async vectorFor(word) {
    const i = this.index.get(word);
    if (i !== undefined) return this.vectors[i];
    if (!this.cache.has(word)) {
      if (this.cache.size > 5000) this.cache.clear();
      this.cache.set(word, await embedOne(word));
    }
    return this.cache.get(word);
  }

  async score(round, rawGuess) {
    const word = normaliseWord(rawGuess);
    if (word.length < 2 || word.length > 24) return { ok: false, error: "Type a single real word." };
    const sim = cosine(round.secretVector, await this.vectorFor(word));
    const exact = word === round.secret;
    const temp = exact ? 100 : temperatureFor(sim, round.scale);
    const r = round.rank.get(word);
    return {
      ok: true,
      word,
      exact,
      similarity: Math.round(sim * 1000) / 1000,
      temperature: temp,
      label: temperatureLabel(temp),
      rank: exact ? 0 : r !== undefined && r <= 1000 ? r : null,
    };
  }

  /** A hint is a real word from the secret's neighbourhood, closer than the player's best guess. */
  hint(round, bestRank) {
    const target = bestRank && bestRank > 2 ? Math.max(1, Math.floor(bestRank / 2)) : 40;
    return round.scored[Math.min(target, round.scored.length - 1)].word;
  }

  randomSecret(exclude = []) {
    // FIXED_SECRET pins the word for end-to-end tests and screenshot runs.
    const fixed = normaliseWord(process.env.FIXED_SECRET);
    if (fixed && this.index.has(fixed)) return fixed;
    const pool = SECRETS.filter((s) => !exclude.includes(s));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  dailySecret(dateKey) {
    let h = 2166136261;
    for (const c of `nearword:${dateKey}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return SECRETS[h % SECRETS.length];
  }
}
