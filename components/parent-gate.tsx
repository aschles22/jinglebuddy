"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { display } from "./fonts";
import { useGame } from "./game";
import { Frame, Room } from "./room";

// Screen gate for the prototype only. The PIN is visible on purpose and protects nothing.
const PIN = "1234";

export function ParentGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { unlocked, setUnlocked } = useGame();
  const [entry, setEntry] = useState("");
  const [tries, setTries] = useState(0);
  const [wait, setWait] = useState(false);

  // Recovery is an authentication/recovery entry point, not a dashboard route.
  // Do not let the prototype-only client PIN gate intercept its navigation.
  if (pathname === "/parent/recovery" || unlocked) return children;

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
    <Room>
      <Frame className="mt-[8vh] max-w-lg text-center">
        <p className={`${display.className} text-landing-pine text-4xl font-semibold`}>JingleBuddy</p>
        <hr className="border-landing-gold mx-auto my-4 w-32" />
        <h1 className={`${display.className} text-landing-pine text-3xl font-semibold`}>Grown-ups only</h1>
        <p className="mt-1 text-lg">Enter parent PIN to access the dashboard</p>
        <form onSubmit={submit} className="mt-5 flex flex-col items-center gap-3">
          {/* One real input sits invisibly over the four boxes. */}
          <div className="group relative flex gap-2">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} aria-hidden="true" className={`border-landing-ink flex h-14 w-12 items-center justify-center rounded-xl border-2 text-3xl ${i === Math.min(entry.length, 3) ? "group-focus-within:outline-landing-gold group-focus-within:outline-4" : ""}`}>
                {entry[i] ? "•" : ""}
              </span>
            ))}
            <input aria-label="Parent PIN" type="password" inputMode="numeric" autoComplete="off" maxLength={4} autoFocus className="absolute inset-0 w-full cursor-pointer opacity-0" value={entry} onChange={(e) => setEntry(e.target.value.replace(/\D/g, ""))} />
          </div>
          <p className="text-sm italic">Prototype PIN: 1234 (not real security)</p>
          <button className="bg-landing-pine border-landing-gold text-landing-cream w-56 rounded-xl border-4 py-3 text-xl font-bold">Unlock</button>
        </form>
        <p role="alert" className="text-landing-cranberry mt-2">{wait ? "Too many tries. Wait 30 seconds." : tries > 0 ? "That PIN did not match." : ""}</p>
        <Link className="underline" href="/">← Back to Home</Link>
        <span aria-hidden="true"> · </span>
        <Link className="underline" href="/faq">Help &amp; FAQ</Link>{" · "}<Link className="underline" href="/parent/recovery">Forgot parent PIN?</Link>
      </Frame>
      <p className="bg-landing-cream/95 mx-auto mt-6 w-fit rounded-xl px-4 py-2 text-center text-sm">
        Early prototype with sample data. No real sign-in. Progress is saved on this device only.
      </p>
    </Room>
  );
}
