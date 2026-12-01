// What every screen of a signed-in session shares: the account, the course and the progress.
import { createContext, useContext } from "react";

import type { Course, ProgressRow, StudioCounts, User } from "./types";

export const APP_NAME = "BrightClass";

export type AppState = {
  user: User;
  setUser: (user: User) => void;
  course: Course;
  progress: Map<number, ProgressRow>;
  days: string[];
  // Called after a saved attempt, with the activity's new best.
  saveBest: (row: ProgressRow) => void;
  studio: StudioCounts;
  // Called after a chat turn, a well-typed sentence or a saved drawing.
  bumpStudio: (what: keyof StudioCounts) => void;
  signOut: () => void;
};

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error("useApp outside the signed-in app");
  return state;
}
