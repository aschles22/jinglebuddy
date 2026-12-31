"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { display } from "@/components/fonts";
import type { KidHouseholdState } from "@/lib/kid-mode/types";

const AVATARS = new Set(["elf", "reindeer"]);

function avatarSrc(avatarKey: string) {
  return AVATARS.has(avatarKey) ? `/art/avatar-${avatarKey}.jpg` : "/art/avatar-elf.jpg";
}

export function KidDashboard({ initialState }: { initialState: KidHouseholdState }) {
  const [state, setState] = useState(initialState);
  const [childId, setChildId] = useState(initialState.children[0]?.id ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const child = state.children.find((item) => item.id === childId);
  const missions = state.missions.filter((mission) => mission.childId === childId && mission.status !== "approved");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/kid/missions", { method: "POST", cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) {
      setError(typeof data.error === "string" ? data.error : "Missions could not be refreshed.");
      return;
    }
    setError("");
    setState(data as KidHouseholdState);
    setChildId((current) => data.children?.some((item: { id: string }) => item.id === current) ? current : data.children?.[0]?.id ?? "");
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), 5000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  async function submit(missionId: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/kid/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ missionId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Could not send that mission.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send that mission.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="mt-4 text-lg font-semibold">Family points: {state.householdPoints}</p>
      <p role="alert" className="text-landing-cranberry">{error}</p>
      <div role="group" aria-label="Who is playing?">
        <p className="text-lg font-semibold">Who is playing?</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {state.children.map((item) => {
            const mine = state.missions.filter((mission) => mission.childId === item.id && mission.status !== "approved");
            const waiting = mine.filter((mission) => mission.status === "pending_approval").length;
            const todo = mine.length - waiting;
            const summary = [todo && `${todo} to do`, waiting && `${waiting} waiting for a grown-up`].filter(Boolean).join(" · ");
            return (
              <button
                key={item.id}
                aria-pressed={item.id === childId}
                className={`flex items-center gap-4 rounded-xl border-2 p-3 text-left ${item.id === childId ? "border-landing-pine ring-landing-pine bg-white ring-4" : "border-landing-gold bg-white/60"}`}
                onClick={() => setChildId(item.id)}
              >
                <Image src={avatarSrc(item.avatarKey)} alt="" width={95} height={95} className="border-landing-gold h-20 w-20 rounded-full border-2 object-cover" />
                <span>
                  <span className={`${display.className} text-landing-pine block text-2xl font-semibold`}>{item.nickname}</span>
                  <span className="italic">{summary || "No missions right now"} · {item.points} points</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {child && (
        <section className="mt-6" aria-label={`${child.nickname}'s missions`}>
          <h2 className={`${display.className} text-landing-pine text-2xl font-semibold`}>{child.nickname}&apos;s missions</h2>
          {missions.length === 0 && <p>No missions right now.</p>}
          <ul className="space-y-3">
            {missions.map((mission) => (
              <li key={mission.id} className="border-landing-pine rounded-2xl border-2 bg-white p-4 text-xl">
                <p>{mission.title} · {mission.points} points</p>
                {mission.status === "pending_approval" ? (
                  <p>Sent to a grown-up. Waiting for Grown-Up Check.</p>
                ) : (
                  <>
                    {mission.status === "redo_requested" && <p>Give it one more try. You can do it!</p>}
                    <button className="bg-landing-cranberry mt-2 rounded-xl px-8 py-4 text-white disabled:opacity-50" disabled={busy} onClick={() => void submit(mission.id)}>
                      Done!
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
