"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useGame } from "@/components/game";
import { NorthPoleMap } from "@/components/map";

export default function KidMode() {
  const { state, run, error, setUnlocked, clearError } = useGame();
  useEffect(() => {
    setUnlocked(false);
    clearError();
  }, [setUnlocked, clearError]);

  return (
    <main className="mx-auto max-w-2xl p-6 pb-48 text-center">
      <h1 className="text-cranberry text-3xl font-bold">Kid Mode</h1>
      <p role="alert" className="text-cranberry">{error}</p>
      {state.children.map((child) => {
        const missions = state.missions.filter((m) => m.childId === child.id && m.status !== "Approved");
        return (
          <section key={child.id} className="mt-6">
            <h2 className="text-pine text-2xl font-bold">{child.nickname}</h2>
            {missions.length === 0 && <p>No missions right now.</p>}
            <ul className="space-y-3">
              {missions.map((mission) => (
                <li key={mission.id} className="border-pine rounded-2xl border-2 bg-white p-4 text-xl">
                  <p>
                    {mission.title} · {mission.points} points
                  </p>
                  {mission.status === "Pending Approval" ? (
                    <p>🧝 Sent to Elf Inspection. Waiting for Grown-Up Check.</p>
                  ) : (
                    <>
                      {mission.status === "Redo Requested" && <p>Give it one more try. You can do it!</p>}
                      <button className="bg-cranberry mt-2 rounded-xl px-8 py-4 text-white" onClick={() => run({ type: "submit", id: mission.id }, "kid_mode")}>
                        Done!
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <NorthPoleMap />
      <Link className="mt-8 inline-block underline" href="/parent">Grown-ups</Link>
    </main>
  );
}
