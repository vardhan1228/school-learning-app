// Signs the user in, loads the course and progress from D1, and picks the screen for the path.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { api, setNoClassHandler, setSignedOutHandler } from "./api";
import { ActivityPage } from "./components/ActivityPage";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { JoinClass } from "./components/JoinClass";
import { MathsGame } from "./components/maths/MathsGame";
import { MathsHome } from "./components/maths/MathsHome";
import { ListenGame } from "./components/maths/ListenGame";
import { WordRain } from "./components/maths/WordRain";
import { Profile } from "./components/Profile";
import { DrawScreen } from "./components/studio/DrawScreen";
import { GAMES, GameScreen, GamesHome } from "./components/studio/Games";
import { PhonicsGame, PhonicsHome } from "./components/studio/Phonics";
import { StoryBook } from "./components/studio/StoryBook";
import { StudioHome } from "./components/studio/StudioHome";
import { TalkScreen } from "./components/studio/TalkScreen";
import { TypingScreen } from "./components/studio/TypingScreen";
import { ErrorBox, portalPage, Spinner, TopBar } from "./components/ui";
import { LessonsStart } from "./components/LessonsStart";
import { UnitPage } from "./components/UnitPage";
import { LISTEN_GAMES, type ListenGameId } from "./listening";
import { MATHS_GAMES, type MathsGame as MathsGameId } from "./maths";
import { PHONICS_GAMES, type PhonicsGameId } from "./phonics";
import { match, navigate, usePath } from "./router";
import { AppContext, useApp, type AppState } from "./state";
import type { Course, GameKind, ProgressRow, StudioCounts, User } from "./types";

// Signing in and out happens on the school portal's sign-in page (public/login.html).
export function toSignIn(): void {
  location.replace(`/login.html?next=${encodeURIComponent(location.pathname + location.search)}`);
}

export function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    if (user === null) toSignIn();
  }, [user]);

  useEffect(() => {
    setSignedOutHandler(() => setUser(null));
    // Removed from their class mid-session: reload the account so the join screen shows.
    setNoClassHandler(
      () =>
        void api.me().then(
          (r) => setUser(r.user),
          () => {},
        ),
    );
    api.me().then(
      (r) => setUser(r.user),
      () => setUser(null),
    );
  }, []);

  let screen: ReactNode;
  if (user === undefined) screen = <Spinner label="Getting ready…" />;
  else if (!user) screen = <Spinner label="Opening the sign-in page…" />;
  else if (user.role === "student" && !user.classId)
    screen = (
      <JoinClass
        user={user}
        onJoined={(u) => {
          navigate("/", { replace: true });
          setUser(u);
        }}
        onSignOut={() => void api.logout().finally(() => setUser(null))}
      />
    );
  else screen = <SignedIn key={user.id} user={user} setUser={setUser} />;
  // Every page has the school portal's plain light background (the user asked for the main
  // dashboard's colour on Tara's pages, 2026-12-05), so there's no classroom picture behind it.
  return screen;
}

function SignedIn({ user, setUser }: { user: User; setUser: (u: User | null) => void }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [progress, setProgress] = useState(new Map<number, ProgressRow>());
  const [days, setDays] = useState<string[]>([]);
  const [studio, setStudio] = useState<StudioCounts>({ talks: 0, typed: 0, drawings: 0, games: 0, maths: 0 });
  const [error, setError] = useState("");
  const path = usePath();

  const load = useCallback(() => {
    setError("");
    // Parents see their child's progress, the same as the child does.
    Promise.all([
      api.course(),
      user.role !== "teacher" ? api.progress() : Promise.resolve({ progress: [], days: [], studio: { talks: 0, typed: 0, drawings: 0, games: 0, maths: 0 } }),
    ]).then(
      ([c, p]) => {
        setCourse(c);
        setProgress(new Map(p.progress.map((r) => [r.activityId, r])));
        setDays(p.days);
        setStudio(p.studio);
      },
      (e: Error) => setError(e.message),
    );
  }, [user.role]);
  useEffect(load, [load]);

  const markToday = () => {
    const today = new Date().toLocaleDateString("en-CA");
    setDays((d) => (d.includes(today) ? d : [today, ...d]));
  };

  const state = useMemo<AppState | null>(
    () =>
      course && {
        user,
        setUser: (u) => setUser(u),
        course,
        progress,
        days,
        saveBest: (row) => {
          setProgress((m) => new Map(m).set(row.activityId, row));
          markToday();
        },
        studio,
        bumpStudio: (what) => {
          setStudio((s) => ({ ...s, [what]: s[what] + 1 }));
          markToday();
        },
        signOut: () => {
          void api.logout().finally(() => location.assign("/login.html"));
        },
      },
    [user, setUser, course, progress, days, studio],
  );

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!state) return <Spinner label="Opening your lessons…" />;

  return (
    <AppContext.Provider value={state}>
      <TopBar />
      {/* Keyed by path so each page mounts fresh and plays its entrance, and a crash on one
          page doesn't follow the child to the next. */}
      <ErrorBoundary key={path}>
        <Screen path={path} role={user.role} />
      </ErrorBoundary>
    </AppContext.Provider>
  );
}

// Tara's pages are for learning only (the user asked, 2026-12-05). Class management (attendance,
// marks, leave, notes, lesson plans, the parent's report) is on the school portal, so its old
// paths here go back there.
const PORTAL_PATHS = [/^\/plans$/, /^\/my-class$/, /^\/attendance$/, /^\/marks$/, /^\/class\//, /^\/exam\//, /^\/student\//];

function Screen({ path, role }: { path: string; role: User["role"] }) {
  const { course, user } = useApp();
  let m: Record<string, string> | null;
  if (role !== "student" && PORTAL_PATHS.some((p) => p.test(path))) {
    location.replace(portalPage(user));
    return <Spinner label="Opening the school portal…" />;
  }
  // A parent's home is their child's Learn page, on the parent's sign-in.
  // AI Studio is Tara's home (the Learn page was folded into it, 2026-12-05); /kids still opens it.
  if (role !== "teacher" && (match("/", path) || match("/kids", path))) return <StudioHome />;
  if (match("/studio", path)) return <StudioHome />;
  if (match("/studio/talk", path)) return <TalkScreen />;
  if (match("/studio/typing", path)) return <TypingScreen />;
  if (match("/studio/draw", path)) return <DrawScreen />;
  if (match("/studio/phonics", path)) return <PhonicsHome />;
  if ((m = match("/studio/phonics/:game", path)) && PHONICS_GAMES.some((g) => g.id === m!.game)) return <PhonicsGame game={m.game as PhonicsGameId} />;
  if (match("/studio/games", path)) return <GamesHome />;
  if ((m = match("/studio/games/:game", path)) && GAMES.some((g) => g.id === m!.game)) return <GameScreen game={m.game as GameKind} />;
  if ((m = match("/studio/books/:id", path))) return <StoryBook gameId={m.id} />;
  if (match("/maths", path)) return <MathsHome />;
  if (match("/maths/rain", path)) return <WordRain />;
  if ((m = match("/listen/:game", path)) && LISTEN_GAMES.some((g) => g.id === m!.game)) return <ListenGame game={m.game as ListenGameId} />;
  if ((m = match("/maths/:game", path)) && MATHS_GAMES.some((g) => g.id === m!.game)) return <MathsGame game={m.game as MathsGameId} />;
  if (match("/lessons", path) && role !== "teacher") return <LessonsStart />;
  if ((m = match("/unit/:id", path))) return <UnitPage unitId={Number(m.id)} />;
  if ((m = match("/activity/:id", path))) return <ActivityPage activityId={Number(m.id)} />;
  // A teacher's home here is the lessons as a student sees them (the first unit's path).
  if (role === "teacher") return course.units[0] ? <UnitPage unitId={course.units[0].id} /> : <StudioHome />;
  if (role === "parent") return <StudioHome />;
  if (match("/me", path)) return <Profile />;
  return <StudioHome />;
}
