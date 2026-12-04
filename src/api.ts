// Talks to the Worker's /api. Errors carry the server's friendly message.
import type {
  AttendanceMonth,
  AttendanceStatus,
  ChatTurn,
  ClassDetail,
  ClassDrawing,
  ClassSummary,
  Course,
  Drawing,
  ExamDetail,
  ExamInput,
  ExamList,
  Feedback,
  GameKind,
  GameRecord,
  GameState,
  LeaveRequest,
  MarkEntry,
  MathsBest,
  MathsRecord,
  NewAccount,
  ParentView,
  Progress,
  ProgressRow,
  Relative,
  StudentDetail,
  Studio,
  User,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Called when the session has run out, so the app can show the sign-in screen.
let onSignedOut: () => void = () => {};
export const setSignedOutHandler = (fn: () => void) => {
  onSignedOut = fn;
};

// Called when a student turns out to have no class (their teacher removed them).
let onNoClass: () => void = () => {};
export const setNoClassHandler = (fn: () => void) => {
  onNoClass = fn;
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, { credentials: "same-origin", ...init });
  } catch {
    throw new ApiError(0, "No internet connection. Check it and try again.");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("auth/")) onSignedOut();
    if (body.code === "no_class") onNoClass();
    throw new ApiError(res.status, body.error ?? "Something went wrong. Please try again.");
  }
  return body as T;
}

const post = <T>(path: string, data: unknown) => call<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

export const api = {
  me: () => call<{ user: User | null }>("auth/me"),
  login: (login: string, password: string) => post<{ user: User }>("auth/login", { login, password }),
  parentLogin: (login: string, phone: string) => post<{ user: User }>("auth/parent", { login, phone }),
  parent: () => call<ParentView>("parent"),
  signup: (data: { role: "teacher"; name: string; login: string; password: string; teacherCode: string }) => post<{ user: User }>("auth/signup", data),
  logout: () => post<{ ok: true }>("auth/logout", {}),
  joinClass: (code: string) => post<{ user: User }>("me/class", { code }),
  studentPhoto: (id: string, photo: Blob) =>
    call<{ avatar: string }>(`students/${id}/photo`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: photo }),

  course: () => call<Course>("course"),
  progress: () => call<Progress>(`progress?tz=${new Date().getTimezoneOffset()}`),
  saveAttempt: (activityId: number, score: number, detail: string) =>
    post<{ score: number; stars: number; best: ProgressRow }>("attempts", { activityId, score, detail }),

  // What the child said; `other` when it wasn't English, with Tara's reply asking for English.
  // `hint`: what Tara just said, or the answer the screen expects (helps hear a child's words);
  // `auto`: the mic opened by itself.
  transcribe: async (
    audio: Blob,
    { hint = "", auto = false }: { hint?: string; auto?: boolean } = {},
  ): Promise<{ text: string; other?: { said: string; reply: string } }> => {
    const form = new FormData();
    form.append("audio", audio, "speech.wav");
    if (hint) form.append("hint", hint.slice(0, 300));
    if (auto) form.append("auto", "1");
    return call("transcribe", { method: "POST", body: form });
  },
  // `slow` for practising words, `story` for reading a storybook (a little slower than talking).
  speakUrl: (
    text: string,
    { once = false, slow = false, story = false, who = "tara" }: { once?: boolean; slow?: boolean; story?: boolean; who?: string } = {},
  ) =>
    `/api/speak?text=${encodeURIComponent(text)}${once ? "&once=1" : ""}${slow ? "&slow=1" : story ? "&pace=story" : ""}${who !== "tara" ? `&who=${who}` : ""}`,
  tutor: (activityId: number, said: string) => post<Feedback>("tutor", { activityId, said }),

  // `typed`: the child typed it (otherwise it was spoken, and is already English).
  talk: (message: string, history: ChatTurn[], typed = false) => post<{ reply: string }>("talk", { message, history, typed }),
  saveTyping: (result: { text: string; wpm: number; accuracy: number; seconds: number }) => post<{ ok: true }>("typing", result),
  studio: () => call<Studio>("studio"),
  saveDrawing: (prompt: string, image: string) => post<{ drawing: Drawing }>("drawings", { prompt, image }),
  drawingUrl: (id: string) => `/api/drawings/${encodeURIComponent(id)}`,
  deleteDrawing: (id: string) => post<{ ok: true }>(`drawings/${encodeURIComponent(id)}/delete`, {}),
  maths: () => call<{ best: MathsBest[]; recent: MathsRecord[] }>("maths"),
  saveMaths: (round: { grade: string; topic: string; game: string; correct: number; total: number; seconds: number; won: boolean }) =>
    post<{ ok: true }>("maths", round),
  games: () => call<{ games: GameRecord[]; played: number; won: number }>("games"),
  startGame: (game: GameKind, { theme, who }: { theme?: string; who?: Relative } = {}) => post<GameState>("games", { game, theme, who }),
  game: (id: string) => call<GameState>(`games/${encodeURIComponent(id)}`),
  playGame: (id: string, move: { message?: string; giveUp?: boolean; solved?: boolean; moves?: number; page?: number }) =>
    post<GameState>(`games/${encodeURIComponent(id)}/play`, move),
  bookPageUrl: (id: string, page: number) => `/api/games/${encodeURIComponent(id)}/page?n=${page}`,
  // The shrunk copy of a freshly painted puzzle picture or storybook page, to keep.
  keepPuzzlePicture: (id: string, image: string) => post<{ ok: true }>(`games/${encodeURIComponent(id)}/image`, { image }),
  keepBookPage: (id: string, page: number, image: string) => post<{ ok: true }>(`games/${encodeURIComponent(id)}/page?n=${page}`, { image }),

  // With the teacher's date and time zone, so "today" is their today.
  classes: () =>
    call<{ classes: ClassSummary[]; drawings: ClassDrawing[] }>(`classes?day=${new Date().toLocaleDateString("en-CA")}&tz=${new Date().getTimezoneOffset()}`),
  leave: (classId?: string) => call<{ requests: LeaveRequest[] }>(`leave${classId ? `?class=${encodeURIComponent(classId)}` : ""}`),
  askLeave: (from: string, to: string, reason: string) => post<{ requests: LeaveRequest[] }>("leave", { from, to, reason }),
  cancelLeave: (id: string) => post<{ requests: LeaveRequest[] }>(`leave/${encodeURIComponent(id)}/cancel`, {}),
  decideLeave: (id: string, status: "approved" | "rejected", note: string) =>
    post<{ requests: LeaveRequest[] }>(`leave/${encodeURIComponent(id)}/decide`, { status, note }),
  saveNote: (classId: string, day: string, text: string) => post<{ ok: true; text: string }>(`classes/${encodeURIComponent(classId)}/note`, { day, text }),
  createClass: (name: string, teacherName: string) => post<{ class: ClassSummary }>("classes", { name, teacherName }),
  updateClass: (id: string, name: string, teacherName: string) =>
    post<{ class: { id: string; name: string; code: string; teacherName: string | null } }>(`classes/${encodeURIComponent(id)}`, { name, teacherName }),
  classDetail: (id: string) => call<ClassDetail>(`classes/${encodeURIComponent(id)}?day=${new Date().toLocaleDateString("en-CA")}`),
  attendance: (classId: string, month: string) => call<AttendanceMonth>(`classes/${encodeURIComponent(classId)}/attendance?month=${month}`),
  setHoliday: (classId: string, day: string, name: string, holiday: boolean) =>
    post<{ ok: true }>(`classes/${encodeURIComponent(classId)}/holiday`, { day, name, holiday }),
  exams: (classId: string) => call<ExamList>(`classes/${encodeURIComponent(classId)}/exams`),
  createExam: (classId: string, exam: ExamInput) => post<{ id: string }>(`classes/${encodeURIComponent(classId)}/exams`, exam),
  exam: (id: string) => call<ExamDetail>(`exams/${encodeURIComponent(id)}`),
  updateExam: (id: string, exam: ExamInput) => post<{ ok: true }>(`exams/${encodeURIComponent(id)}`, exam),
  deleteExam: (id: string) => post<{ ok: true }>(`exams/${encodeURIComponent(id)}/delete`, {}),
  saveMarks: (id: string, marks: MarkEntry[]) => post<{ ok: true; saved: number }>(`exams/${encodeURIComponent(id)}/marks`, { marks }),
  saveAttendance: (classId: string, day: string, marks: { studentId: string; status: AttendanceStatus | null }[]) =>
    post<{ ok: true; saved: number }>(`classes/${encodeURIComponent(classId)}/attendance`, { day, marks }),
  addStudents: (classId: string, students: { name: string; parentPhone: string; photo: string }[]) =>
    post<{ created: NewAccount[]; failed: { name: string; error: string }[] }>(`classes/${encodeURIComponent(classId)}/students`, { students }),
  setParentPhone: (id: string, phone: string) => post<{ parentPhone: string }>(`students/${encodeURIComponent(id)}/parent`, { phone }),
  student: (id: string) => call<StudentDetail>(`students/${encodeURIComponent(id)}`),
  resetPassword: (id: string, password: string) => post<{ ok: true }>(`students/${encodeURIComponent(id)}/password`, { password }),
  removeStudent: (id: string) => post<{ ok: true }>(`students/${encodeURIComponent(id)}/remove`, {}),
  deleteStudent: (id: string) => post<{ ok: true }>(`students/${encodeURIComponent(id)}/delete`, {}),
};
