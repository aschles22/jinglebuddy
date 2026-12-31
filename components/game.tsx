"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apply, initialState, type Action, type State, type ZoneId } from "@/lib/mission-loop";
import { household } from "@/lib/mock-household";
import { clearPersisted } from "@/lib/persist";

type Game = {
  state: State;
  today: string;
  setToday: (date: string) => void;
  run: (action: Action | Action[], role: "parent" | "kid_mode") => boolean;
  error: string;
  celebrate: ZoneId[];
  clearError: () => void;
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
  const [celebrate, setCelebrate] = useState<ZoneId[]>([]);
  // The PIN gate always starts locked; leftover prototype persistence is discarded below.
  const [unlocked, setUnlocked] = useState(false);

  // The authenticated parent and Kid Mode loops are server-backed. Drop leftover
  // prototype localStorage instead of reading or rewriting it on every page.
  useEffect(() => {
    clearPersisted();
  }, []);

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
    const fresh = next.unlocked.filter((id) => !state.unlocked.includes(id));
    if (fresh.length) setCelebrate(fresh);
    setState(next);
    return true;
  }

  const clearError = useCallback(() => setError(""), []);

  const value = { state, today, setToday, run, error, celebrate, dismiss: () => setCelebrate([]), clearError, unlocked, setUnlocked };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
