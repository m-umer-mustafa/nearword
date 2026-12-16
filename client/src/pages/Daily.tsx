import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import Shell from "../components/Shell";
import GuessInput from "../components/GuessInput";
import GuessList from "../components/GuessList";
import Thermometer from "../components/Thermometer";
import Confetti from "../components/Confetti";
import type { Guess } from "../lib/heat";

type Saved = { guesses: Guess[]; startedAt: number; hints: number; solved: boolean; submitted: boolean; durationMs?: number };

export default function Daily() {
  const [meta, setMeta] = useState<{ date: string; number: number } | null>(null);
  const [state, setState] = useState<Saved>({ guesses: [], startedAt: Date.now(), hints: 0, solved: false, submitted: false });
  const [last, setLast] = useState<Guess | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [board, setBoard] = useState<{ name: string; guesses: number; hints: number }[]>([]);
  const [confetti, setConfetti] = useState(0);
  const name = localStorage.getItem("nw:name") || "Guest";

  const loadBoard = () =>
    fetch("/api/daily/leaderboard")
      .then((r) => r.json())
      .then(setBoard)
      .catch(() => {});

  useEffect(() => {
    fetch("/api/daily")
      .then((r) => r.json())
      .then((m) => {
        setMeta(m);
        const saved = localStorage.getItem(`nw:daily:${m.date}`);
        if (saved) setState(JSON.parse(saved));
      });
    loadBoard();
  }, []);

  useEffect(() => {
    if (meta) localStorage.setItem(`nw:daily:${meta.date}`, JSON.stringify(state));
  }, [state, meta]);

  const best = useMemo(() => state.guesses.reduce((m, g) => Math.max(m, g.temperature), 0), [state.guesses]);
  const bestRank = useMemo(
    () => state.guesses.reduce<number | null>((m, g) => (g.rank !== null && (m === null || g.rank < m) ? g.rank : m), null),
    [state.guesses],
  );

  async function guess(word: string): Promise<string | null> {
    if (state.guesses.some((g) => g.word === word.toLowerCase().trim())) return `You already tried "${word}".`;
    const res = await fetch("/api/daily/guess", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ word }),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Could not score that word.";
    if (state.guesses.some((g) => g.word === data.word)) return `You already tried "${data.word}".`;
    const g: Guess = { ...data, order: state.guesses.length + 1 };
    setLast(g);
    const next: Saved = { ...state, guesses: [...state.guesses, g] };
    if (g.exact) {
      next.solved = true;
      next.durationMs = Date.now() - state.startedAt;
      setConfetti((c) => c + 1);
      const r = await fetch("/api/daily/result", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, word: g.word, guesses: next.guesses.length, hints: state.hints, durationMs: next.durationMs }),
      });
      next.submitted = r.ok;
      loadBoard();
    }
    setState(next);
    return null;
  }

  async function takeHint() {
    const r = await fetch("/api/daily/hint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bestRank }),
    });
    const { word } = await r.json();
    setHint(word);
    setState((s) => ({ ...s, hints: s.hints + 1 }));
  }

  return (
    <Shell right={meta && <span className="font-mono">Puzzle #{meta.number}</span>}>
      <Confetti fire={confetti} />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {state.solved ? (
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="rounded-3xl border border-sun/40 bg-gradient-to-br from-sun/20 to-ember/10 p-6"
            >
              <p className="text-sm uppercase tracking-[0.25em] text-sun">Solved</p>
              <h2 className="mt-1 text-3xl font-extrabold">
                {state.guesses.length} guesses{state.hints ? `, ${state.hints} hint${state.hints > 1 ? "s" : ""}` : ""}
              </h2>
              <p className="mt-1 text-frost/70">Come back tomorrow for a new word.</p>
            </motion.div>
          ) : (
            <GuessInput onGuess={guess} onHint={takeHint} hint={hint} />
          )}
          <GuessList guesses={state.guesses} last={last} />
        </div>
        <aside className="space-y-6">
          <div className="flex justify-center rounded-2xl border border-line bg-panel/40 py-6">
            <Thermometer value={best} />
          </div>
          <div className="rounded-2xl border border-line bg-panel/40 p-5">
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-frost/50">Today's top solvers</p>
            {board.length === 0 ? (
              <p className="text-sm text-frost/50">No solves yet.</p>
            ) : (
              <ol className="space-y-1.5 text-sm">
                {board.slice(0, 10).map((r, i) => (
                  <li key={i} className="flex justify-between">
                    <span>
                      <span className="mr-2 font-mono text-frost/40">{i + 1}</span>
                      {r.name}
                    </span>
                    <span className="font-mono text-sun">{r.guesses}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </Shell>
  );
}
