import { motion } from "motion/react";
import type { Player } from "../lib/socket";

/** Live lanes showing how close each player is, without revealing their words. */
export default function RaceTrack({ players, me }: { players: Player[]; me: string | null }) {
  const sorted = [...players].sort((a, b) => Number(b.solved) - Number(a.solved) || b.best - a.best);
  return (
    <div className="space-y-2.5">
      {sorted.map((p) => (
        <motion.div key={p.id} layout transition={{ type: "spring", stiffness: 260, damping: 28 }} className="space-y-1">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
              {p.name}
              {p.id === me && <span className="text-xs font-normal text-frost/40">(you)</span>}
            </span>
            <span className="font-mono text-xs text-frost/60">
              {p.solved ? "solved" : `${p.best.toFixed(0)}° · ${p.guesses} tries`}
            </span>
          </div>
          <div className="relative h-3 overflow-hidden rounded-full bg-white/[0.05]">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ background: `linear-gradient(90deg, transparent, ${p.color})` }}
              animate={{ width: `${p.solved ? 100 : Math.max(4, p.best)}%` }}
              transition={{ type: "spring", stiffness: 90, damping: 16 }}
            />
            {p.solved && (
              <motion.span
                className="absolute inset-0"
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ repeat: Infinity, duration: 1.6, ease: "linear" }}
                style={{ background: "linear-gradient(90deg, transparent, rgb(255 255 255 / 0.5), transparent)" }}
              />
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
