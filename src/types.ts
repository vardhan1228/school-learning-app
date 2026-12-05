// The shapes the API sends (worker/learn.ts, worker/teacher.ts, worker/auth.ts).

export type Role = "student" | "teacher" | "parent";

export type User = {
  id: string;
  role: Role;
  name: string;
  login: string;
  avatar: string;
  classId: string | null;
  className: string | null;
  // A teacher who also runs the school portal's admin pages.
  isAdmin?: boolean;
};

export type QuizQuestion = { emoji?: string; prompt?: string; say?: string; options: string[]; answer: number };
export type WordCard = { word: string; emoji: string; sentence: string };
export type Line = { speaker?: "A" | "B"; text: string };
export type SpeakPrompt = { emoji: string; answer: string; sentence: string };

export type ActivityData = {
  quiz: { questions: QuizQuestion[]; shuffle?: boolean };
  listen: { questions: QuizQuestion[]; shuffle?: boolean };
  words: { words: WordCard[] };
  repeat: { lines: Line[] };
  roleplay: { roles: { A: string; B: string }; lines: Line[] };
  speak: { frame: string; prompts: SpeakPrompt[] };
  present: { prompt: string; example: string; hints: string[]; targets: string[]; min: number; tutor: boolean };
  checklist: { items: { emoji: string; text: string }[] };
};

export type Kind = keyof ActivityData;

export type Activity<K extends Kind = Kind> = {
  id: number;
  periodId: number;
  position: number;
  kind: K;
  title: string;
  instructions: string;
  data: ActivityData[K];
};

export type PlanStep = { heading: string; points: string[] };

export type Period = {
  id: number;
  periodNo: number;
  sectionsCovered: string;
  lab: boolean;
  activities: Activity[];
  // Teachers only.
  pages?: string;
  sections?: string[];
  resources?: string[];
  plan?: PlanStep[];
  note?: string;
  homework?: string[];
};

export type Week = { id: number; weekNo: number; title: string; goal: string; periods: Period[] };

export type Unit = {
  id: number;
  level: string;
  unitNo: number;
  title: string;
  emoji: string;
  summary: string;
  covers: string;
  materials: string[];
  totalPeriods: number;
  weeks: Week[];
};

export type Course = { units: Unit[] };

export type ProgressRow = { activityId: number; bestScore: number; stars: number; attempts: number; updatedAt: string };

// How much AI Studio practice a student has done (typed = sentences typed with 90%+ accuracy,
// games = AI games won, a finished story counts).
export type StudioCounts = { talks: number; typed: number; drawings: number; games: number; maths: number };

// One round of a maths game, and the best a child has done in each grade, topic and game.
export type MathsRecord = { grade: string; topic: string; game: string; correct: number; total: number; seconds: number; won: boolean; at: string };
export type MathsBest = { grade: string; topic: string; game: string; plays: number; bestCorrect: number; bestSeconds: number | null };

export type Progress = { progress: ProgressRow[]; days: string[]; studio: StudioCounts };

export type Drawing = { id: string; prompt: string; guess: string; comment: string; matched: boolean; createdAt: string };

export type TypingRecord = { text: string; wpm: number; accuracy: number; at: string };

export type Studio = {
  typing: { count: number; bestWpm: number; avgAccuracy: number; recent: TypingRecord[] };
  drawings: Drawing[];
  talks: number;
};

export type ChatTurn = { role: "user" | "assistant"; content: string };

// riddle (Riddle Time) and story (Story Together) were replaced by puzzle and book; old games of
// theirs still show in lists.
export type GameKind = "puzzle" | "secret" | "book" | "polite" | "riddle" | "story";
// Who the child can pick to talk to in Talking with Parents.
export type Relative = "mother" | "father" | "grandmother" | "grandfather";
export type StoryLine = { by: "tara" | "child"; text: string };
// One answer in Talking with Parents: the moment, what the child said, Tara's verdict, and a good
// way and a not-good way to say it.
export type Talked = { who: string; emoji: string; situation: string; said: string; good: boolean; why: string; goodWay: string; badWay: string };

// A game in play: what Tara just said, and what the screen shows (the hint, the puzzle picture,
// the storybook's pages). The answer and the picture's name only come once the game is over.
export type GameState = {
  id: string;
  game: GameKind;
  say: string;
  done: boolean;
  won: boolean;
  turn: number;
  maxTurns: number;
  category: string;
  hint: string;
  answer: string;
  // Picture Puzzle: the picture's address, and its name once solved.
  image: string;
  caption: string;
  story: StoryLine[];
  // Storybook: the title and the 8 pages' words (each page's painting is at api.bookPageUrl).
  title: string;
  pages: { text: string }[];
  // Talking with Parents: the moment to answer now (with what the family member says to the child),
  // and the answers so far.
  moment: { who: Relative; name: string; emoji: string; text: string; line: string } | null;
  talked: Talked[];
  // Picture Puzzle only, when Tara couldn't paint: the browser draws this scene instead.
  scene?: { animal: string; doing: string; where: string };
};

// A finished game.
export type GameRecord = {
  id: string;
  game: GameKind;
  answer: string;
  image: string;
  won: boolean;
  turns: number;
  title: string;
  story: StoryLine[];
  talked: Talked[];
  at: string;
};

// A student account a teacher just made. The password is only ever shown this once.
export type NewAccount = { id: string; name: string; login: string; password: string; avatar: string; parentPhone: string };

// A class's attendance today and over the last 30 days, and its latest exam's average so far.
export type ClassStats = {
  today: { present: number; marked: number };
  attendance30: { present: number; marked: number };
  latestExam: { id: string; name: string; heldOn: string | null; pct: number | null } | null;
};

export type ClassSummary = {
  id: string;
  name: string;
  code: string;
  // The class teacher's name as parents see it (not the account's name, which can be "admin").
  teacherName?: string | null;
  students: number;
  createdAt?: string;
  stats?: ClassStats;
  // Today's note to parents, and how many students used the app today (the dashboard only).
  note?: string;
  activeToday?: number;
  // Parents' leave requests waiting in the class (the dashboard only).
  leaveWaiting?: number;
};

// A student's drawing from AI Studio, on the teacher's dashboard.
export type ClassDrawing = { id: string; title: string; createdAt: string; studentId: string; studentName: string; classId: string };

export type StudentSummary = {
  id: string;
  name: string;
  login: string;
  avatar: string;
  parentPhone: string;
  joinedAt: string;
  stars: number;
  xp: number;
  done: number;
  lastActive: string | null;
  // Over the last 30 days.
  attendance: { present: number; marked: number };
};

export type AttendanceStatus = "present" | "absent";

export type AttendanceMonth = {
  class: { id: string; name: string; teacherName?: string | null };
  month: string;
  students: { id: string; name: string; login: string; avatar: string }[];
  marks: { studentId: string; day: string; status: AttendanceStatus }[];
  holidays: { day: string; name: string }[];
};

export type ExamSubject = { id: number; name: string; maxMarks: number };
// What the exam form sends: subjects without an id are new.
export type ExamInput = { name: string; heldOn: string | null; subjects: { id?: number; name: string; maxMarks: number }[] };
export type ExamSummary = { id: string; name: string; heldOn: string | null; subjects: ExamSubject[]; entered: number };
export type ExamList = { class: { id: string; name: string; teacherName?: string | null }; students: number; exams: ExamSummary[] };
export type MarkEntry = { subjectId: number; studentId: string; marks: number | null; absent: boolean };
export type ExamDetail = {
  exam: { id: string; name: string; heldOn: string | null; classId: string; className: string };
  subjects: ExamSubject[];
  students: { id: string; name: string; login: string; avatar: string }[];
  marks: MarkEntry[];
};
export type StudentExam = {
  id: string;
  name: string;
  heldOn: string | null;
  // When the child's marks in it were last entered.
  marksAt?: string | null;
  subjects: { name: string; maxMarks: number; marks: number | null; absent: boolean }[];
};

export type ClassDetail = {
  class: { id: string; name: string; code: string; teacherName?: string | null };
  stats: ClassStats;
  students: StudentSummary[];
  grid: { studentId: string; periodId: number; done: number; stars: number }[];
};

export type Attempt = { id: number; score: number; detail: string; at: string; activityId: number; title: string; kind: Kind; periodNo: number };

// Everything a student did, newest first: their teacher and their parent both see it.
export type StudentActivity = {
  // When the child last practised anything (worker/teacher.ts lastActiveSql).
  lastActive: string | null;
  attempts: Attempt[];
  talks: { id: number; said: string; reply: string; at: string }[];
  typing: (TypingRecord & { id: number })[];
  drawings: Drawing[];
  games: GameRecord[];
  maths: MathsRecord[];
};

export type StudentDetail = StudentActivity & {
  // The last 120 days, newest first.
  attendance: { day: string; status: AttendanceStatus }[];
  // Every exam of their class, newest first.
  marks: StudentExam[];
  summary: { stars: number; done: number; lastActive: string | null };
  student: { id: string; name: string; login: string; avatar: string; parentPhone: string; classId: string; className: string };
};

// A parent's request for their child to be away from school, and the teacher's answer. A teacher
// also gets the child it's for.
export type LeaveStatus = "pending" | "approved" | "rejected";
export type LeaveRequest = {
  id: string;
  from: string;
  to: string;
  reason: string;
  status: LeaveStatus;
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
  student?: { id: string; name: string; avatar: string; className: string };
};

export type ParentView = StudentActivity & {
  // School attendance marked by the teacher, the last year, newest first.
  attendance: { day: string; status: AttendanceStatus }[];
  holidays: { day: string; name: string }[];
  // The class teacher's latest notes to parents, newest first.
  notes: { day: string; text: string }[];
  // The progress card: every exam of their class, newest first.
  marks: StudentExam[];
  child: { name: string; login: string; avatar: string; className: string | null; teacherName: string | null };
};

export type Feedback = { score: number; praise: string; tip: string; trySaying: string };

// What an activity hands back when the student finishes it.
export type Finish = (score: number, detail: string) => void;
