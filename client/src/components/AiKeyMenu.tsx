import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { KEYS_URL, maskKey, useAiKeyForm } from "../lib/aiKey";
import { getSocket } from "../lib/socket";

/** Header control: add your own Anthropic API key so Claude explains each round's word links. */
export default function AiKeyMenu() {
  const [open, setOpen] = useState(false);
  const form = useAiKeyForm();
  const ref = useRef<HTMLDivElement>(null);
  const on = Boolean(form.saved);

  // Tell the game server about a changed key, so it applies to the current room right away.
  useEffect(() => {
    getSocket().emit("ai:key", form.saved || null);
  }, [form.saved]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="group flex items-center gap-2 rounded-full border border-line bg-panel/80 px-3 py-1.5 font-mono text-xs text-frost transition hover:border-ember/60"
      >
        <motion.span
          className="h-2 w-2 rounded-full"
          animate={on ? { backgroundColor: ["#5ee7ff", "#ff6b2c", "#ffd23f", "#5ee7ff"] } : { backgroundColor: "#3a4263" }}
          transition={on ? { duration: 3, repeat: Infinity } : { duration: 0.2 }}
        />
        {on ? "Claude notes on" : "Claude notes"}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-11 z-50 w-80 rounded-2xl bg-gradient-to-br from-ice/60 via-[#b9a7ff]/40 to-ember/60 p-px shadow-2xl"
          >
            <div className="rounded-2xl bg-panel p-5">
              <p className="text-lg font-extrabold leading-tight">
                Why were they <span className="heat-text">so close?</span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-frost/80">
                Add your own Anthropic API key and Claude explains how the closest guesses connect to the secret word after each round. The game itself
                never needs it.
              </p>

              {form.saved ? (
                <div className="mt-4 flex items-center justify-between rounded-xl border border-line bg-ink px-3 py-2">
                  <span className="font-mono text-xs text-ice">{maskKey(form.saved)}</span>
                  <button onClick={form.remove} className="font-mono text-xs text-ember hover:underline">
                    remove
                  </button>
                </div>
              ) : (
                <form
                  className="mt-4 space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    form.save();
                  }}
                >
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="sk-ant-..."
                    value={form.draft}
                    onChange={(e) => form.setDraft(e.target.value)}
                    className={`w-full rounded-xl border bg-ink px-3 py-2 font-mono text-sm text-frost outline-none transition focus:border-ice ${form.error ? "shake border-ember" : "border-line"}`}
                  />
                  {form.error && <p className="font-mono text-[11px] text-ember">{form.error}</p>}
                  <button
                    disabled={!form.draft.trim() || form.checking}
                    className="w-full rounded-xl bg-ember py-2 text-sm font-extrabold text-ink transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40"
                  >
                    {form.checking ? "Checking..." : "Check and save"}
                  </button>
                </form>
              )}

              <p className="mt-4 text-[11px] leading-relaxed text-frost/60">
                The key stays in this browser and is only sent to this game's server. It is never stored there, and usage is billed to your Anthropic
                account. In a room, the host's key is used first, then any player's.{" "}
                <a href={KEYS_URL} target="_blank" rel="noreferrer" className="text-ice hover:underline">
                  Get a key
                </a>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
