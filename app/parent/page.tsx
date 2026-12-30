"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { display } from "@/components/fonts";
import { useGame } from "@/components/game";
import { NorthPoleMap } from "@/components/map";
import { Frame, Room, Wordmark } from "@/components/room";
import { DEFAULT_POINTS, totalPoints, type Mission } from "@/lib/mission-loop";
import { clearPersisted } from "@/lib/persist";

const TEMPLATES = ["Tidy your toys", "Set the table", "Do something kind", "Read a book together"];
const field = "rounded border border-stone-400 bg-white px-2 py-2";
const button = "bg-landing-pine text-landing-cream rounded-lg px-3 py-2 font-semibold";
const quiet = "border-landing-gold rounded-lg border-2 bg-white px-3 py-2";
const heading = `${display.className} text-landing-pine mt-5 text-xl font-semibold`;

export default function ParentDashboard() {
  const { state, today, setToday, run, error, setUnlocked, clearError } = useGame();
  const [title, setTitle] = useState("");
  const [points, setPoints] = useState(DEFAULT_POINTS);
  const [childIds, setChildIds] = useState<string[]>([state.children[0].id]);
  const [editing, setEditing] = useState<Mission | null>(null);
  const pending = state.missions.filter((m) => m.status === "Pending Approval");
  const others = state.missions.filter((m) => m.status !== "Pending Approval");
  const nickname = (id: string | null) => state.children.find((c) => c.id === id)?.nickname ?? "Nobody yet";

  useEffect(() => clearError(), [clearError]);

  function create(event: React.FormEvent) {
    event.preventDefault();
    if (childIds.length === 0) return;
    // Each child gets their own copy, so completion and approval stay separate.
    const steps = childIds.flatMap((childId) => {
      const id = crypto.randomUUID();
      return [
        { type: "create", id, title, points },
        { type: "assign", id, childId },
      ] as const;
    });
    if (run(steps, "parent")) setTitle("");
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const before = state.missions.find((m) => m.id === editing!.id);
    if (before?.status === "Pending Approval" && before.points !== editing!.points) {
      if (!window.confirm(`Change points from ${before.points} to ${editing!.points}?`)) return;
    }
    if (run({ type: "edit", ...editing! }, "parent")) setEditing(null);
  }

  const row = (mission: Mission) => (
    <li key={mission.id} className="rounded-xl border border-stone-300 bg-white p-3">
      {editing?.id === mission.id ? (
        <form onSubmit={save} className="flex flex-wrap gap-2">
          <input aria-label="Edit name" className={field} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          <input aria-label="Edit points" type="number" className={`${field} w-24`} value={editing.points} onChange={(e) => setEditing({ ...editing, points: Number(e.target.value) })} />
          <button className={button}>Save</button>
          <button type="button" className={quiet} onClick={() => setEditing(null)}>Cancel</button>
        </form>
      ) : (
        <>
          <p>
            <strong>{mission.title}</strong> · {nickname(mission.childId)} · {mission.points} points · {mission.status}
            {mission.updatedByParent && " · Updated by parent"}
          </p>
          {mission.status !== "Approved" && (
            <div className="mt-2 flex gap-2">
              {mission.status === "Pending Approval" && (
                <>
                  <button className={button} onClick={() => run({ type: "approve", id: mission.id }, "parent")}>Approve</button>
                  <button className={quiet} onClick={() => run({ type: "redo", id: mission.id }, "parent")}>Request redo</button>
                </>
              )}
              <button className={quiet} onClick={() => setEditing(mission)}>Edit</button>
              <button className={quiet} onClick={() => window.confirm(`Delete "${mission.title}"?`) && run({ type: "delete", id: mission.id }, "parent")}>Delete</button>
            </div>
          )}
        </>
      )}
    </li>
  );

  return (
    <Room>
      <Wordmark />
      <Frame className="mt-3 max-w-3xl pb-4">
      <h1 className={`${display.className} text-landing-pine text-3xl font-semibold`}>Parent Dashboard</h1>
      <p>Prototype with fictional data. Progress survives reloads on this device only.</p>
      <button
        className={`${quiet} mt-2`}
        onClick={() => {
          if (window.confirm("Start over? This clears the saved prototype progress on this device.")) clearPersisted();
          window.location.reload();
        }}
      >
        Start over
      </button>{" "}
      <button className={`${quiet}`} onClick={() => setUnlocked(false)}>Lock</button>{" "}
      <Link className="underline" href="/kid">Kid Mode</Link>{" "}
      <Link className="underline" href="/faq">Help &amp; FAQ</Link>{" · "}<Link className="underline" href="/parent/recovery">Recover parent PIN</Link>

      <label className="mt-4 block">
        Test date{" "}
        <input type="date" className={field} value={today} onChange={(e) => e.target.value && setToday(e.target.value)} />
      </label>

      <form onSubmit={create} className="mt-4 flex flex-wrap gap-2">
        <input aria-label="Mission name" list="templates" placeholder="Mission name" className={`${field} grow`} value={title} onChange={(e) => setTitle(e.target.value)} />
        <datalist id="templates">{TEMPLATES.map((t) => <option key={t} value={t} />)}</datalist>
        <input aria-label="Points" type="number" className={`${field} w-24`} value={points} onChange={(e) => setPoints(Number(e.target.value))} />
        <fieldset className="flex w-full flex-wrap gap-4">
          <legend>Assign to</legend>
          {state.children.map((c) => (
            <label key={c.id} className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                checked={childIds.includes(c.id)}
                onChange={(e) => setChildIds(e.target.checked ? [...childIds, c.id] : childIds.filter((id) => id !== c.id))}
              />
              {c.nickname}
            </label>
          ))}
        </fieldset>
        {childIds.length === 0 && <p className="w-full">Choose at least one child.</p>}
        <button className={`${button} disabled:opacity-50`} disabled={childIds.length === 0}>Add mission</button>
      </form>
      <p role="alert" className="text-landing-cranberry mt-2">{error}</p>

      <h2 className={heading}>Waiting for you</h2>
      {pending.length === 0 && <p>Nothing to check right now.</p>}
      <ul className="space-y-2">{pending.map(row)}</ul>

      <h2 className={heading}>All missions</h2>
      {state.missions.length === 0 && <p>Add your first mission above.</p>}
      <ul className="space-y-2">{others.map(row)}</ul>

      <p className="mt-4">{state.children.map((c) => `${c.nickname}: ${totalPoints(state, c.id)}`).join(" · ")}</p>
      <NorthPoleMap />
      </Frame>
    </Room>
  );
}
