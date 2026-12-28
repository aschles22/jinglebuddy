"use client";

import { useEffect } from "react";
import { countingPoints, threshold, totalPoints, ZONES } from "@/lib/mission-loop";
import { useGame } from "./game";

export function NorthPoleMap() {
  const { state, today } = useGame();
  const next = ZONES.find((z) => !state.unlocked.includes(z.id));
  const have = next ? countingPoints(state, next.id, today) : 0;
  const need = next ? threshold(state, next.id) : 0;
  const percent = next ? Math.min(100, Math.round((have / need) * 100)) : 100;

  return (
    <section aria-label="North Pole map" className="mt-8">
      <h2 className="text-pine text-xl font-bold">North Pole</h2>
      <p aria-live="polite">Family points: {totalPoints(state)}</p>
      {next ? (
        <>
          <p>
            Next: {next.name}, {Math.max(0, need - have)} points to go
          </p>
          <progress className="w-full" max={100} value={percent} aria-label={`Progress to ${next.name}`} />
        </>
      ) : (
        <p>The whole North Pole is open!</p>
      )}
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {ZONES.map((zone) => {
          const open = state.unlocked.includes(zone.id);
          return (
            <li key={zone.id} className={`rounded-xl border-2 p-4 ${open ? "border-pine bg-white" : "border-dashed border-stone-500 bg-stone-100"}`}>
              <strong>{zone.name}</strong>
              <p>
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
