import { AnimatePresence, motion } from "motion/react";
import { heatColor, LABEL_COPY, type Guess } from "../lib/heat";

function GuessRow({ g, highlight }: { g: Guess; highlight?: boolean }) {
  const color = heatColor(g.temperature);
  return (
    <div
      className={`grid grid-cols-[2.5rem_1fr_5.5rem_4.5rem] items-center gap-3 rounded-xl px-3 py-2 ${
        highlight ? "bg-white/[0.07] ring-1 ring-white/15" : "bg-panel/70"
      }`}
    >
      <span className="font-mono text-xs text-frost/50">{g.order}</span>
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-lg font-semibold tracking-tight">{g.word}</span>
          <span className="text-xs uppercase tracking-widest" style={{ color }}>
            {LABEL_COPY[g.label] ?? g.label}
          </span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full"
            style={{ background: `linear-gradient(90deg, #5ee7ff, ${color})` }}
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(3, g.temperature)}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
          />
        </div>
      </div>
      <span className="text-right font-mono text-sm" style={{ color }}>
        {g.temperature.toFixed(1)}°
      </span>
      <span className="text-right font-mono text-xs text-frost/60">
        {g.exact ? "secret" : g.rank !== null ? `#${g.rank}` : "far"}
      </span>
    </div>
  );
}

export default function GuessList({ guesses, last }: { guesses: Guess[]; last: Guess | null }) {
  const sorted = [...guesses].sort((a, b) => b.temperature - a.temperature);
  return (
    <div className="space-y-4">
      <AnimatePresence mode="popLayout">
        {last && (
          <motion.div
            key={`last-${last.word}`}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mb-1.5 text-xs uppercase tracking-[0.2em] text-frost/50">Last guess</p>
            <GuessRow g={last} highlight />
          </motion.div>
        )}
      </AnimatePresence>
      {sorted.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs uppercase tracking-[0.2em] text-frost/50">
            Closest first <span className="text-frost/30">({guesses.length} guesses)</span>
          </p>
          <ul className="space-y-1.5">
            <AnimatePresence initial={false}>
              {sorted.slice(0, 60).map((g) => (
                <motion.li
                  key={g.word}
                  layout
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                >
                  <GuessRow g={g} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}
    </div>
  );
}
