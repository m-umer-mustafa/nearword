import { useRef, useState, type FormEvent } from "react";

type Props = {
  onGuess: (word: string) => Promise<string | null>; // resolves with an error message, or null
  disabled?: boolean;
  onHint?: () => void;
  hint?: string | null;
};

export default function GuessInput({ onGuess, disabled, onHint, hint }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const word = value.trim();
    if (!word || busy) return;
    setBusy(true);
    const err = await onGuess(word);
    setBusy(false);
    if (err) {
      setError(err);
      setShakeKey((k) => k + 1);
    } else {
      setError(null);
      setValue("");
    }
    inputRef.current?.focus();
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div key={shakeKey} className={`flex gap-2 ${shakeKey ? "shake" : ""}`}>
        <input
          ref={inputRef}
          autoFocus
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Type a word"
          className="w-full min-w-0 flex-1 rounded-2xl border border-line bg-panel px-4 py-3.5 text-lg sm:px-5 sm:py-4 sm:text-xl font-semibold tracking-tight outline-none transition placeholder:text-frost/30 focus:border-ember/70 focus:shadow-[0_0_0_4px_rgb(255_107_44_/_0.15)] disabled:opacity-50"
          autoComplete="off"
          spellCheck={false}
          aria-label="Your guess"
        />
        <button
          type="submit"
          disabled={disabled || busy}
          className="shrink-0 rounded-2xl bg-ember px-4 text-lg font-bold sm:px-6 text-ink transition hover:brightness-110 active:scale-[0.97] disabled:opacity-40"
        >
          Guess
        </button>
      </div>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 text-sm">
        <span className="text-ember">{error}</span>
        {onHint && (
          <button type="button" onClick={onHint} disabled={disabled} className="text-frost/60 underline-offset-4 hover:text-sun hover:underline">
            {hint ? (
              <>
                Hint: try something near <b className="text-sun">{hint}</b>
              </>
            ) : (
              "Stuck? Take a hint (-50 pts)"
            )}
          </button>
        )}
      </div>
    </form>
  );
}
