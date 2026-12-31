"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { display } from "@/components/fonts";
import { useGame } from "@/components/game";
import { KidPairing } from "@/components/kid-pairing";
import { NorthPoleMap } from "@/components/map";
import { Frame, Room, Wordmark } from "@/components/room";

export default function KidMode() {
  const { state, run, error, clearError, setUnlocked } = useGame();
  const heading = useRef<HTMLHeadingElement>(null);
  const [childId, setChildId] = useState("");
  useEffect(() => clearError(), [clearError]);
  // Entering Kid Mode always locks the grown-up screens.
  useEffect(() => setUnlocked(false), [setUnlocked]);
  const child = state.children.find((c) => c.id === childId);
  const missions = state.missions.filter((m) => m.childId === childId && m.status !== "Approved");

  return (
    <Room>
      <Wordmark />
      <h1 className={`${display.className} bg-landing-cranberry text-landing-cream border-landing-gold relative z-10 mx-auto -mb-4 mt-2 w-fit rounded-lg border-2 px-10 py-1 text-2xl font-semibold uppercase tracking-wide shadow-lg`}>
        ★ Kid Mode ★
      </h1>
      <Frame className="max-w-3xl text-center">
      <KidPairing />
      <p role="alert" className="text-landing-cranberry">{error}</p>
      <div role="group" aria-label="Who is playing?">
        <p className="text-lg font-semibold">Who is playing?</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {state.children.map((c) => {
            const mine = state.missions.filter((m) => m.childId === c.id && m.status !== "Approved");
            const waiting = mine.filter((m) => m.status === "Pending Approval").length;
            const todo = mine.length - waiting;
            const summary = [todo && `${todo} to do`, waiting && `${waiting} waiting for a grown-up`].filter(Boolean).join(" · ");
            return (
              <button
                key={c.id}
                aria-pressed={c.id === childId}
                className={`flex items-center gap-4 rounded-xl border-2 p-3 text-left ${c.id === childId ? "border-landing-pine ring-landing-pine bg-white ring-4" : "border-landing-gold bg-white/60"}`}
                onClick={() => {
                  clearError();
                  setChildId(c.id);
                }}
              >
                <Image src={`/art/avatar-${c.avatar}.jpg`} alt="" width={95} height={95} className="border-landing-gold h-20 w-20 rounded-full border-2 object-cover" />
                <span>
                  <span className={`${display.className} text-landing-pine block text-2xl font-semibold`}>{c.nickname}</span>
                  <span className="italic">{summary || "No missions right now"}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {child && (
        <section className="mt-6" aria-label={`${child.nickname}'s missions`}>
          <h2 ref={heading} tabIndex={-1} className={`${display.className} text-landing-pine text-2xl font-semibold`}>{child.nickname}'s missions</h2>
          {missions.length === 0 && <p>No missions right now.</p>}
          <ul className="space-y-3">
            {missions.map((mission) => (
              <li key={mission.id} className="border-landing-pine rounded-2xl border-2 bg-white p-4 text-xl">
                <p>
                  {mission.title} · {mission.points} points
                </p>
                {mission.status === "Pending Approval" ? (
                  <p>🧝 Sent to Elf Inspection. Waiting for Grown-Up Check.</p>
                ) : (
                  <>
                    {mission.status === "Redo Requested" && <p>Give it one more try. You can do it!</p>}
                    <button className="bg-landing-cranberry mt-2 rounded-xl px-8 py-4 text-white" onClick={() => run({ type: "submit", id: mission.id, childId: child.id }, "kid_mode") && heading.current?.focus()}>
                      Done!
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <NorthPoleMap />
      </Frame>
      <div className="text-center">
        <Link className="border-landing-ink text-landing-ink relative z-10 -mt-2 inline-block rounded-lg border-2 bg-[#d9a760] px-8 py-3 text-lg font-bold shadow-lg" href="/parent">
          <span aria-hidden="true">🔑 </span>Grown-ups
        </Link>
      </div>
    </Room>
  );
}
