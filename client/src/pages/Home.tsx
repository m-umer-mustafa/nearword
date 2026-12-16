import { useEffect, useState } from "react";
import { getAiKey } from "../lib/aiKey";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import Shell from "../components/Shell";
import { request } from "../lib/socket";
import { heatColor } from "../lib/heat";

const DEMO = [
  { word: "sand", t: 31 },
  { word: "boat", t: 58 },
  { word: "wave", t: 74 },
  { word: "sea", t: 92 },
  { word: "ocean", t: 100 },
];

function DemoMeter() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % (DEMO.length + 2)), 1100);
    return () => clearInterval(id);
  }, []);
  const shown = DEMO.slice(0, Math.min(step, DEMO.length));
  return (
    <div className="rounded-3xl border border-line bg-panel/80 p-6 shadow-2xl shadow-black/40 backdrop-blur">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.25em] text-frost/50">Secret word</span>
        <span className="font-mono text-sm tracking-[0.4em] text-frost/70">{step > DEMO.length - 1 ? "OCEAN" : "? ? ? ? ?"}</span>
      </div>
      <ul className="space-y-2">
        <AnimatePresence>
          {shown.map((d) => (
            <motion.li
              key={d.word}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-[5rem_1fr_3.5rem] items-center gap-3"
            >
              <span className="font-semibold">{d.word}</span>
              <div className="h-2 overflow-hidden rounded-full bg-white/5">
                <motion.div
                  className="h-full rounded-full"
                  style={{ background: `linear-gradient(90deg,#5ee7ff,${heatColor(d.t)})` }}
                  initial={{ width: 0 }}
                  animate={{ width: `${d.t}%` }}
                  transition={{ type: "spring", stiffness: 90, damping: 15 }}
                />
              </div>
              <span className="text-right font-mono text-sm" style={{ color: heatColor(d.t) }}>
                {d.t === 100 ? "found" : `${d.t}°`}
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <p className="mt-5 text-sm text-frost/50">Spelling does not matter. Meaning does.</p>
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState(() => localStorage.getItem("nw:name") ?? "");
  const [code, setCode] = useState("");
  const [rounds, setRounds] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [board, setBoard] = useState<{ name: string; guesses: number }[]>([]);

  useEffect(() => {
    fetch("/api/daily/leaderboard")
      .then((r) => r.json())
      .then(setBoard)
      .catch(() => {});
  }, []);

  const saveName = () => localStorage.setItem("nw:name", name.trim());

  async function create() {
    saveName();
    const res = await request<{ ok: boolean; code?: string; error?: string }>("room:create", { name, rounds, aiKey: getAiKey() || undefined });
    if (!res.ok) return setError(res.error ?? "Could not create a room.");
    navigate(`/room/${res.code}`);
  }

  async function join() {
    saveName();
    const res = await request<{ ok: boolean; code?: string; error?: string }>("room:join", { name, code, aiKey: getAiKey() || undefined });
    if (!res.ok) return setError(res.error ?? "Could not join.");
    navigate(`/room/${res.code}`);
  }

  return (
    <Shell right={<a href="https://github.com/m-umer-mustafa/nearword" className="hidden hover:text-white sm:inline">GitHub</a>}>
      <section className="grid items-center gap-12 pt-8 md:grid-cols-[1.15fr_1fr] md:pt-16">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="text-5xl font-extrabold leading-[1.02] tracking-tight md:text-7xl"
          >
            Guess the word.
            <br />
            <span className="heat-text">By meaning.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="mt-6 max-w-lg text-lg text-frost/70"
          >
            Every guess gets a temperature from a language model that understands how close two ideas are. Race your friends in real time, or take on today's puzzle.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="mt-8 space-y-3 rounded-3xl border border-line bg-panel/60 p-5"
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={16}
              placeholder="Your name"
              className="w-full rounded-xl border border-line bg-ink px-4 py-3 text-lg outline-none focus:border-ice/60"
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={create}
                disabled={!name.trim()}
                className="rounded-xl bg-ember px-5 py-3 font-bold text-ink transition hover:brightness-110 active:scale-[0.97] disabled:opacity-40"
              >
                Create a room
              </button>
              <select
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value))}
                className="rounded-xl border border-line bg-ink px-3 text-sm"
                aria-label="Rounds"
              >
                {[1, 3, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} round{n > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
              <div className="flex flex-1 gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 4))}
                  placeholder="CODE"
                  className="w-24 min-w-0 flex-1 rounded-xl border border-line bg-ink px-4 py-3 text-center font-mono tracking-[0.3em] outline-none focus:border-ice/60"
                />
                <button
                  onClick={join}
                  disabled={!name.trim() || code.length !== 4}
                  className="rounded-xl border border-ice/50 px-5 py-3 font-semibold text-ice transition hover:bg-ice/10 disabled:opacity-40"
                >
                  Join
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-ember">{error}</p>}
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, rotate: 2, y: 30 }} animate={{ opacity: 1, rotate: 0, y: 0 }} transition={{ delay: 0.25, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
          <DemoMeter />
        </motion.div>
      </section>

      <section className="mt-20 grid gap-5 md:grid-cols-3">
        <motion.button
          whileHover={{ y: -4 }}
          onClick={() => {
            saveName();
            navigate("/daily");
          }}
          className="rounded-3xl border border-sun/30 bg-gradient-to-br from-sun/15 to-transparent p-6 text-left"
        >
          <p className="text-xs uppercase tracking-[0.25em] text-sun">Solo</p>
          <h3 className="mt-2 text-2xl font-bold">Today's puzzle</h3>
          <p className="mt-2 text-frost/60">One secret word for everyone. Fewest guesses tops the board.</p>
        </motion.button>
        <div className="rounded-3xl border border-line bg-panel/60 p-6 md:col-span-2">
          <p className="text-xs uppercase tracking-[0.25em] text-frost/50">Today's leaderboard</p>
          {board.length === 0 ? (
            <p className="mt-4 text-frost/50">Nobody has solved today's word yet. Be the first.</p>
          ) : (
            <ol className="mt-3 grid gap-x-8 gap-y-1 sm:grid-cols-2">
              {board.slice(0, 8).map((r, i) => (
                <li key={i} className="flex justify-between border-b border-line/60 py-1.5">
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
      </section>

      <section className="mt-20">
        <h2 className="text-3xl font-bold tracking-tight">How the temperature works</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {[
            ["Embed", "Every word is turned into a 384-number vector by a MiniLM sentence-embedding model running on the server."],
            ["Compare", "Your guess is compared to the secret with cosine similarity and ranked against 1,500+ vocabulary words."],
            ["Race", "Socket.IO streams everyone's best temperature live, so you can feel the room getting warmer."],
          ].map(([t, d], i) => (
            <motion.div
              key={t}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="rounded-3xl border border-line bg-panel/50 p-6"
            >
              <span className="font-mono text-sm text-ember">0{i + 1}</span>
              <h3 className="mt-2 text-xl font-bold">{t}</h3>
              <p className="mt-2 text-frost/60">{d}</p>
            </motion.div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
