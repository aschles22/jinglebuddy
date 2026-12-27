"use client";

import { createContext, useContext, useState } from "react";
import { apply, initialState, type Action, type State, type ZoneId, ZONES } from "@/lib/mission-loop";
import { household } from "@/lib/mock-household";

type Game = {
  state: State;
  today: string;
  setToday: (date: string) => void;
  run: (action: Action | Action[], role: "parent" | "kid_mode") => boolean;
  error: string;
  celebrate: ZoneId | null;
  dismiss: () => void;
  unlocked: boolean;
  setUnlocked: (value: boolean) => void;
};

const Context = createContext<Game | null>(null);
export const useGame = () => useContext(Context)!;

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState(() => initialState(household.id, household.children));
  // Test date: the map is closed after December 23, so the prototype lets you choose "today".
  const [today, setToday] = useState("2027-12-01");
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState<ZoneId | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  function run(action: Action | Action[], role: "parent" | "kid_mode") {
    let next = state;
    for (const step of [action].flat()) {
      const result = apply(next, step, { role, householdId: household.id }, today);
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      next = result.state;
    }
    setError("");
    const fresh = ZONES.find((z) => next.unlocked.includes(z.id) && !state.unlocked.includes(z.id));
    if (fresh) setCelebrate(fresh.id);
    setState(next);
    return true;
  }

  const value = { state, today, setToday, run, error, celebrate, dismiss: () => setCelebrate(null), unlocked, setUnlocked };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
