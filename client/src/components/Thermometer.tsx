import { motion } from "motion/react";
import { heatColor } from "../lib/heat";

/** A vertical thermometer that fills to the player's best temperature. */
export default function Thermometer({ value }: { value: number }) {
  const color = heatColor(value);
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative h-64 w-10 rounded-full border border-line bg-panel p-1.5">
        <motion.div
          className="absolute bottom-1.5 left-1.5 right-1.5 rounded-full"
          style={{ background: `linear-gradient(0deg, #5ee7ff, ${color})`, boxShadow: `0 0 24px ${color}` }}
          initial={{ height: "6%" }}
          animate={{ height: `${Math.max(6, value * 0.97)}%` }}
          transition={{ type: "spring", stiffness: 80, damping: 14 }}
        />
        {[25, 50, 75].map((t) => (
          <span key={t} className="absolute -right-7 font-mono text-[10px] text-frost/40" style={{ bottom: `${t}%` }}>
            {t}
          </span>
        ))}
      </div>
      <motion.div
        className="h-12 w-12 rounded-full"
        animate={{ backgroundColor: color, boxShadow: `0 0 ${10 + value / 3}px ${color}` }}
        transition={{ duration: 0.6 }}
      />
      <div className="text-center">
        <div className="font-mono text-2xl font-semibold" style={{ color }}>
          {value.toFixed(1)}°
        </div>
        <div className="text-xs uppercase tracking-[0.2em] text-frost/50">Best so far</div>
      </div>
    </div>
  );
}
