import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import AiKeyMenu from "./AiKeyMenu";

export function Logo() {
  return (
    <Link to="/" className="group flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-8 w-8 transition-transform group-hover:-rotate-6" aria-hidden>
        <defs>
          <linearGradient id="lg" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#5ee7ff" />
            <stop offset=".6" stopColor="#ff6b2c" />
            <stop offset="1" stopColor="#fff3c4" />
          </linearGradient>
        </defs>
        <rect x="26" y="8" width="12" height="36" rx="6" fill="url(#lg)" />
        <circle cx="32" cy="46" r="10" fill="#ff6b2c" />
      </svg>
      <span className="text-xl font-extrabold tracking-tight">nearword</span>
    </Link>
  );
}

export default function Shell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="heat-backdrop grain min-h-screen">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 sm:px-6 sm:py-5">
        <Logo />
        <div className="flex min-w-0 items-center gap-3 whitespace-nowrap text-sm text-frost/70 sm:gap-4">
          {right}
          <AiKeyMenu />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
