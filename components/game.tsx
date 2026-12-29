"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apply, initialState, type Action, type State, type ZoneId } from "@/lib/mission-loop";
import { household } from "@/lib/mock-household";
import { loadPersisted, savePersisted } from "@/lib/persist";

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
  const [loaded, setLoaded] = useState(false);
  // Test date: the map is closed after December 23, so the prototype lets you choose "today".
  const [today, setToday] = useState("2027-12-01");
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState<ZoneId[]>([]);
  // The PIN gate always starts locked; unlockedGate is persisted for the dashboard-only convenience state.
  const [unlocked, setUnlocked] = useState(false);

  // ENG-004: saved progress is read after the first render, so it matches the server's HTML.
  useEffect(() => {
    const saved = loadPersisted();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only storage
    if (saved) setState((fresh) => ({ ...fresh, missions: saved.missions as State["missions"], ledger: saved.ledger as State["ledger"], unlocked: saved.unlocked as State["unlocked"] }));
    setLoaded(true);
  }, []);

  // Never save before loading, or the empty start state would overwrite saved progress.
  useEffect(() => {
    if (!loaded) return;
    savePersisted({ missions: state.missions, ledger: state.ledger, unlocked: state.unlocked, unlockedGate: unlocked, savedAt: new Date().toISOString() });
  }, [loaded, state.missions, state.ledger, state.unlocked, unlocked]);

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
