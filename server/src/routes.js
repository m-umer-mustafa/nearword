import express from "express";
import { z } from "zod";
import { DailyResult, Match } from "./models/index.js";
import { normaliseWord } from "./game/semantics.js";
import { addKeyRoutes, claudeAvailable, serverHasKey, userKey } from "./ai/userKey.js";

const todayKey = () => new Date().toISOString().slice(0, 10);
const EPOCH = Date.UTC(2026, 0, 1);

export function apiRouter(semantics) {
  const router = express.Router();
  const dailyRounds = new Map(); // dateKey -> prepared round (secret never leaves the server)

  const dailyRound = (date) => {
    if (!dailyRounds.has(date)) {
      dailyRounds.clear();
      dailyRounds.set(date, semantics.prepareRound(semantics.dailySecret(date)));
    }
    return dailyRounds.get(date);
  };

  router.use(userKey);
  addKeyRoutes(router);

  router.get("/health", (req, res) => res.json({ ok: true, words: semantics.words.length, claude: claudeAvailable(req.anthropicKey), serverKey: serverHasKey }));

  router.get("/daily", (_req, res) => {
    const date = todayKey();
    res.json({ date, number: Math.floor((Date.parse(date) - EPOCH) / 86400000) + 1 });
  });

  router.post("/daily/guess", async (req, res) => {
    const result = await semantics.score(dailyRound(todayKey()), req.body?.word);
    res.status(result.ok ? 200 : 400).json(result);
  });

  router.post("/daily/hint", (req, res) => {
    const bestRank = Number(req.body?.bestRank) || null;
    res.json({ word: semantics.hint(dailyRound(todayKey()), bestRank) });
  });

  const resultSchema = z.object({
    name: z.string().trim().min(1).max(20),
    word: z.string(),
    guesses: z.number().int().min(1).max(5000),
    hints: z.number().int().min(0).max(50).default(0),
    durationMs: z.number().int().min(0).max(86400000),
  });

  router.post("/daily/result", async (req, res) => {
    const parsed = resultSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid result." });
    const date = todayKey();
    // The client must prove it found the word; the server checks it against today's secret.
    if (normaliseWord(parsed.data.word) !== dailyRound(date).secret) {
      return res.status(400).json({ error: "That is not today's word." });
    }
    const { name, guesses, hints, durationMs } = parsed.data;
    await DailyResult.create({ date, name, guesses, hints, durationMs });
    const better = await DailyResult.countDocuments({ date, guesses: { $lt: guesses } });
    res.status(201).json({ position: better + 1 });
  });

  router.get("/daily/leaderboard", async (_req, res) => {
    const rows = await DailyResult.find({ date: todayKey() })
      .sort({ guesses: 1, hints: 1, durationMs: 1 })
      .limit(20)
      .select("name guesses hints durationMs -_id")
      .lean();
    res.json(rows);
  });

  router.get("/stats", async (_req, res) => {
    const [matches, solvesToday, agg] = await Promise.all([
      Match.countDocuments(),
      DailyResult.countDocuments({ date: todayKey() }),
      Match.aggregate([
        { $unwind: "$rounds" },
        { $match: { "rounds.winnerGuesses": { $ne: null } } },
        { $group: { _id: null, avg: { $avg: "$rounds.winnerGuesses" } } },
      ]),
    ]);
    res.json({ matches, solvesToday, avgWinningGuesses: agg[0]?.avg ? Math.round(agg[0].avg) : null });
  });

  return router;
}
