"use client";

import Image from "next/image";
import { useEffect } from "react";
import { countingPoints, threshold, totalPoints, ZONES } from "@/lib/mission-loop";
import { display } from "./fonts";
import { useGame } from "./game";

export function NorthPoleMap() {
  const { state, today } = useGame();
  const next = ZONES.find((z) => !state.unlocked.includes(z.id));
  const have = next ? countingPoints(state, next.id, today) : 0;
  const need = next ? threshold(state, next.id) : 0;
  const percent = next ? Math.min(100, Math.round((have / need) * 100)) : 100;

  return (
    <section aria-label="North Pole map" className="mt-8 text-center">
      <div className="border-landing-ink/70 rounded-xl border-2 bg-white/70 px-3 pb-2">
        <div className="border-landing-ink relative -top-3 mx-auto w-fit rounded-lg border-2 bg-[#d9a760] px-5 py-1">
          <h2 className={`${display.className} text-lg font-semibold uppercase`}>North Pole Adventure</h2>
          <p aria-live="polite" className="font-semibold">⭐ Family Points: {totalPoints(state)}</p>
        </div>
        <Trail percent={percent} />
        {next ? (
          <>
            <p>
              Next: {next.name} — {Math.max(0, need - have)} points to go
            </p>
            <progress className="sr-only" max={100} value={percent} aria-label={`Progress to ${next.name}`} />
          </>
        ) : (
          <p>The whole North Pole is open!</p>
        )}
      </div>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {ZONES.map((zone) => {
          const open = state.unlocked.includes(zone.id);
          return (
            <li key={zone.id} className="border-landing-gold rounded-xl border-2 bg-white/70 p-2">
              <Image src={`/art/zone-${zone.id}.jpg`} alt="" width={198} height={118} className={`aspect-[5/3] w-full rounded-lg object-cover ${open ? "" : "grayscale-[20%]"}`} />
              <strong className={`${display.className} text-landing-pine mt-1 block text-lg`}>{zone.name}</strong>
              <p className="text-sm">
                {open
                  ? "Unlocked ✨"
                  : `🔒 ${threshold(state, zone.id)} points, ${Math.max(0, threshold(state, zone.id) - countingPoints(state, zone.id, today))} to go`}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Snowy path with the sleigh placed by progress toward the next stop. */
function Trail({ percent }: { percent: number }) {
  const y = (x: number) => 30 + 12 * Math.sin(x / 55);
  const path = Array.from({ length: 59 }, (_, i) => `${i ? "L" : "M"}${10 + i * 10} ${y(10 + i * 10).toFixed(1)}`).join("");
  const x = 30 + (percent / 100) * 540;
  return (
    <svg aria-hidden="true" viewBox="0 0 600 60" className="w-full">
      <path d={path} fill="none" stroke="#b9d3e3" strokeWidth="14" strokeLinecap="round" />
      <path d={path} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      {[150, 300, 450].map((cane) => (
        <path key={cane} d={`M${cane} ${y(cane)}v-20q0-7 7-6`} fill="none" stroke="#a62c2b" strokeWidth="4" strokeDasharray="5 3" />
      ))}
      <g transform={`translate(${x} ${y(x) - 8})`}>
        <path d="M-16-10Q-14 4 0 4H12Q20 2 18-8Q14-2 6-2H-4Q-6-12-16-10Z" fill="#a62c2b" />
        <path d="M-16 9H14Q22 9 21 2" fill="none" stroke="#c8a24a" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function Celebration() {
  const { celebrate, dismiss } = useGame();

  useEffect(() => {
    if (!celebrate.length) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && dismiss();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [celebrate, dismiss]);

  if (!celebrate.length) return null;
  return (
    <div role="status" className="border-cranberry celebrate fixed inset-x-4 bottom-4 mx-auto max-w-md rounded-2xl border-4 bg-white p-6 text-center shadow-xl">
      <p className="text-2xl font-bold">🎉 {ZONES.filter((z) => celebrate.includes(z.id)).map((z) => z.name).join(" and ")} unlocked!</p>
      <p>Everyone&apos;s approved missions power the next station together.</p>
      <button className="bg-pine mt-3 rounded-lg px-4 py-2 text-white" onClick={dismiss}>
        Hooray!
      </button>
    </div>
  );
}
