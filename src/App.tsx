// Signs the user in, loads the course and progress from D1, and picks the screen for the path.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { api, setNoClassHandler, setSignedOutHandler } from "./api";
import { ActivityPage } from "./components/ActivityPage";
import { AuthScreen } from "./components/AuthScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { hasPhoto } from "./components/Avatar";
import { JoinClass } from "./components/JoinClass";
import { PhotoGate } from "./components/Photo";
import { MathsGame } from "./components/maths/MathsGame";
import { MathsHome } from "./components/maths/MathsHome";
import { ListenGame } from "./components/maths/ListenGame";
import { WordRain } from "./components/maths/WordRain";
import { ParentHome } from "./components/ParentHome";
import { Profile } from "./components/Profile";
import { StudentHome } from "./components/StudentHome";
import { DrawScreen } from "./components/studio/DrawScreen";
import { GAMES, GameScreen, GamesHome } from "./components/studio/Games";
import { PhonicsGame, PhonicsHome } from "./components/studio/Phonics";
import { StoryBook } from "./components/studio/StoryBook";
import { StudioHome } from "./components/studio/StudioHome";
import { TalkScreen } from "./components/studio/TalkScreen";
import { TypingScreen } from "./components/studio/TypingScreen";
import { AttendancePage } from "./components/teacher/AttendancePage";
import { ClassPage } from "./components/teacher/ClassPage";
import { ExamPage } from "./components/teacher/ExamPage";
import { LessonPlans } from "./components/teacher/LessonPlans";
import { MarksPage } from "./components/teacher/MarksPage";
import { OpenClass } from "./components/teacher/OpenClass";
import { StudentPage } from "./components/teacher/StudentPage";
import { TeacherHome } from "./components/teacher/TeacherHome";
import { ErrorBox, Spinner, TopBar } from "./components/ui";
import { LessonsStart } from "./components/LessonsStart";
import { UnitPage } from "./components/UnitPage";
import { LISTEN_GAMES, type ListenGameId } from "./listening";
import { MATHS_GAMES, type MathsGame as MathsGameId } from "./maths";
import { PHONICS_GAMES, type PhonicsGameId } from "./phonics";
import { match, navigate, usePath } from "./router";
import { AppContext, type AppState } from "./state";
import type { Course, GameKind, ProgressRow, StudioCounts, User } from "./types";

export function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    setSignedOutHandler(() => setUser(null));
    // Removed from their class mid-session: reload the account so the join screen shows.
    setNoClassHandler(() => void api.me().then((r) => setUser(r.user), () => {}));
    api.me().then(
      (r) => setUser(r.user),
      () => setUser(null),
    );
  }, []);

  let screen: ReactNode;
  if (user === undefined) screen = <Spinner label="Getting ready…" />;
  else if (!user)
    screen = (
      <AuthScreen
        onSignedIn={(u) => {
          navigate("/", { replace: true });
          setUser(u);
        }}
      />
    );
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
  // Every child has a photo (compulsory since 2026-12-04): the child or parent adds it first.
  else if (user.role !== "teacher" && !hasPhoto(user.avatar))
    screen = <PhotoGate user={user} save={async (photo) => setUser((await api.setPhoto(photo)).user)} onSignOut={() => void api.logout().finally(() => setUser(null))} />;
  else screen = <SignedIn key={user.id} user={user} setUser={setUser} />;
  // The classroom behind the sign-in page and every page children and parents see (it replaced
  // the cartoon forest on 2026-12-04, when the user asked for no trees anywhere); teachers get a
  // plain white page. Not drawn until we know who it is, so a teacher never sees it flash.
  return (
    <>
      {user !== undefined && user?.role !== "teacher" && <div className="classroom-scene" aria-hidden />}
      {screen}
    </>
  );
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
    Promise.all([api.course(), user.role !== "teacher" ? api.progress() : Promise.resolve({ progress: [], days: [], studio: { talks: 0, typed: 0, drawings: 0, games: 0, maths: 0 } })]).then(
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
          void api.logout().finally(() => {
            navigate("/", { replace: true });
            setUser(null);
          });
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

function Screen({ path, role }: { path: string; role: User["role"] }) {
  let m: Record<string, string> | null;
  // A parent's home is their overview; their child learns at /kids, on the parent's sign-in.
  if (role === "parent") {
    if (match("/", path)) return <ParentHome />;
    if (match("/kids", path)) return <StudentHome />;
  }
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
  if (role === "teacher") {
    if (match("/plans", path)) return <LessonPlans />;
    if (match("/my-class", path)) return <OpenClass page="" />;
    if (match("/attendance", path)) return <OpenClass page="/attendance" />;
    if (match("/marks", path)) return <OpenClass page="/marks" />;
    if ((m = match("/class/:id", path))) return <ClassPage classId={m.id} />;
    if ((m = match("/class/:id/attendance", path))) return <AttendancePage classId={m.id} />;
    if ((m = match("/class/:id/marks", path))) return <MarksPage classId={m.id} />;
    if ((m = match("/exam/:id", path))) return <ExamPage examId={m.id} />;
    if ((m = match("/student/:id", path))) return <StudentPage studentId={m.id} />;
    return <TeacherHome />;
  }
  if (role === "parent") return <ParentHome />;
  if (match("/me", path)) return <Profile />;
  return <StudentHome />;
}
