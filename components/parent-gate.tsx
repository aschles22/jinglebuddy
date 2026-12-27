"use client";

import Link from "next/link";
import { useState } from "react";
import { useGame } from "./game";

// Screen gate for the prototype only. The PIN is visible on purpose and protects nothing.
const PIN = "1234";

export function ParentGate({ children }: { children: React.ReactNode }) {
  const { unlocked, setUnlocked } = useGame();
  const [entry, setEntry] = useState("");
  const [tries, setTries] = useState(0);
  const [wait, setWait] = useState(false);

  if (unlocked) return children;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (wait) return;
    setEntry("");
    if (entry === PIN) {
      setTries(0);
      setUnlocked(true);
      return;
    }
    if (tries + 1 >= 5) {
      setTries(0);
      setWait(true);
      setTimeout(() => setWait(false), 30_000);
    } else setTries(tries + 1);
  }

  return (
    <main className="mx-auto max-w-sm p-8 text-center">
      <h1 className="text-pine text-2xl font-bold">Grown-ups only</h1>
      <p>Prototype PIN: 1234 (not real security)</p>
      <form onSubmit={submit} className="mt-4 flex justify-center gap-2">
        <input aria-label="Parent PIN" type="password" inputMode="numeric" maxLength={4} className="w-28 rounded border bg-white p-2" value={entry} onChange={(e) => setEntry(e.target.value)} />
        <button className="bg-pine rounded-lg px-4 text-white">Unlock</button>
      </form>
      <Link className="underline" href="/">Home</Link>
      <p role="alert">{wait ? "Too many tries. Wait 30 seconds." : tries > 0 ? "That PIN did not match." : ""}</p>
    </main>
  );
}
