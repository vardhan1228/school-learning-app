// The parent's page, laid out as a progress report: a menu attached to the left edge of the screen,
// from the top bar to the bottom (summary with the way in for the child and the headline figures,
// the progress card, school attendance, leave requests to the teacher, app practice, skills,
// achievements, course units and recent practice), and on the right the child's details and the section picked. On a phone the menu is a
// row of buttons under the top bar.
import { Fragment, useEffect, useState } from "react";

import { api } from "../api";
import { fmt, GRADE_SCALE, PASS_PERCENT, resultFor } from "../marks";
import { Link } from "../router";
import { useApp } from "../state";
import { allActivities, localDay, studentStats } from "../stats";
import { downloadProgressCard } from "../progressCard";
import type { Kind, LeaveRequest, ParentView, StudentExam, User } from "../types";
import { Avatar, hasPhoto, photoUrl } from "./Avatar";
import { BadgeGrid } from "./Badges";
import { leaveNote, ParentLeave } from "./Leave";
import { StudentActivityView } from "./StudentActivity";
import { Tara } from "./Tara";
import { activeAt, Bar, ErrorBox, Icon, type IconName, Page, Spinner } from "./ui";

// Activity kinds grouped the way a parent thinks about English.
const SKILLS: { name: string; about: string; kinds: Kind[] }[] = [
  { name: "Speaking", about: "Speaking, repeating, role-play and presenting", kinds: ["speak", "repeat", "roleplay", "present"] },
  { name: "Listening", about: "Listening games", kinds: ["listen"] },
  { name: "Vocabulary", about: "New words", kinds: ["words"] },
  { name: "Understanding", about: "Quizzes and skills checks", kinds: ["quiz", "checklist"] },
];
const CALENDAR_WEEKS = 4;
type Section = "summary" | "card" | "attendance" | "leave" | "practice" | "skills" | "badges" | "units" | "recent";
const SECTIONS: { id: Section; name: string; icon: IconName }[] = [
  { id: "summary", name: "Summary", icon: "home" },
  { id: "card", name: "Progress card", icon: "clipboard" },
  { id: "attendance", name: "School attendance", icon: "userCheck" },
  { id: "leave", name: "Leave requests", icon: "calendar" },
  { id: "practice", name: "App practice", icon: "activity" },
  { id: "skills", name: "Skills", icon: "chart" },
  { id: "badges", name: "Achievements", icon: "award" },
  { id: "units", name: "Course units", icon: "book" },
  { id: "recent", name: "Recent practice", icon: "clock" },
];
// School holidays in the next month, for the notice at the top of the Overview (the user asked on
// 2026-12-04). Days in a row with the same name are one holiday.
const HOLIDAY_DAYS_AHEAD = 30;
type Holiday = { name: string; from: string; to: string };
function upcomingHolidays(days: { day: string; name: string }[], today: string): Holiday[] {
  const last = localDay(new Date(Date.now() + HOLIDAY_DAYS_AHEAD * 86_400_000));
  const next = (day: string) => localDay(new Date(new Date(`${day}T12:00:00`).getTime() + 86_400_000));
  const out: Holiday[] = [];
  for (const h of [...days].filter((d) => d.day >= today && d.day <= last).sort((a, b) => a.day.localeCompare(b.day))) {
    const name = h.name.trim() || "School holiday";
    const prev = out.at(-1);
    if (prev && prev.name === name && next(prev.to) === h.day) prev.to = h.day;
    else out.push({ name, from: h.day, to: h.day });
  }
  return out;
}
const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
function holidayWhen(h: Holiday, today: string): string {
  if (h.from <= today) return "Today";
  const days = Math.round((new Date(`${h.from}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86_400_000);
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

// Exam results entered in the last two weeks, for the notice at the top of the Summary (the user
// asked, 2026-12-04): each with its total, %, grade, pass or not and the lowest subject.
const RESULT_DAYS = 14;
function newResults(exams: StudentExam[]) {
  const since = new Date(Date.now() - RESULT_DAYS * 86_400_000).toISOString();
  return exams
    .filter((e) => e.marksAt && e.marksAt >= since)
    .sort((a, b) => b.marksAt!.localeCompare(a.marksAt!))
    .slice(0, 3)
    .map((exam) => {
      const result = resultFor(
        exam.subjects.map((x, i) => ({ id: i, name: x.name, maxMarks: x.maxMarks })),
        (i) => exam.subjects[i],
      );
      const scored = exam.subjects
        .filter((x) => x.marks !== null || x.absent)
        .map((x) => ({ name: x.name, pct: x.absent ? 0 : (x.marks! / x.maxMarks) * 100 }));
      const lowest = scored.length > 1 ? scored.reduce((a, b) => (b.pct < a.pct ? b : a)) : null;
      const below = scored.filter((x) => x.pct < PASS_PERCENT).map((x) => x.name);
      return { exam, result, lowest, below };
    });
}
function enteredWhen(iso: string, today: string): string {
  const days = Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${localDay(new Date(iso))}T12:00:00`).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

const nextDay = (day: string) => localDay(new Date(new Date(`${day}T12:00:00`).getTime() + 86_400_000));
const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
// The days of every leave the teacher approved.
function leaveDays(leave: LeaveRequest[] | null): Set<string> {
  const out = new Set<string>();
  for (const l of leave ?? []) if (l.status === "approved") for (let d = l.from; d <= l.to; d = nextDay(d)) out.add(d);
  return out;
}

// Each subject's average over the exams with its marks, its latest mark and the change since the
// one before (AB counts as 0), best first.
type SubjectStat = { name: string; avg: number; latest: number; change: number | null; exams: number };
function subjectStats(exams: StudentExam[]): SubjectStat[] {
  const ordered = [...exams].reverse();
  const names = [...new Set(ordered.flatMap((e) => e.subjects.map((x) => x.name)))];
  return names
    .map((name) => {
      const got = ordered.flatMap((e) =>
        e.subjects.filter((x) => x.name === name && (x.absent || x.marks !== null)).map((x) => (x.absent ? 0 : (x.marks! / x.maxMarks) * 100)),
      );
      return got.length
        ? { name, avg: average(got)!, latest: got.at(-1)!, change: got.length > 1 ? got.at(-1)! - got.at(-2)! : null, exams: got.length }
        : null;
    })
    .filter((x): x is SubjectStat => x !== null)
    .sort((a, b) => b.avg - a.avg);
}
const changeText = (n: number) => `${n > 0 ? "▲" : n < 0 ? "▼" : "="} ${n === 0 ? "same" : `${fmt(Math.abs(Math.round(n * 10) / 10))} points`}`;
// A word for how a score is going.
const level = (score: number) => (score >= 90 ? "Excellent" : score >= 70 ? "Good" : score >= 40 ? "Growing" : "Just started");

// The Indian school year starts in April: "2026–27".
const schoolYear = (d: Date) => {
  const y = d.getFullYear() - (d.getMonth() < 3 ? 1 : 0);
  return `${y}–${String(y + 1).slice(2)}`;
};
const examYear = (e: StudentExam) => schoolYear(e.heldOn ? new Date(`${e.heldOn}T12:00:00`) : new Date());

const sectionFromHash = (): Section => SECTIONS.find((x) => `#${x.id}` === location.hash)?.id ?? "summary";

const pct = (n: number) => `${Math.round(n)}%`;
const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const dateLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

export function ParentHome() {
  const { user, course, progress, days, studio } = useApp();
  const [data, setData] = useState<ParentView | null>(null);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    api.parent().then(setData, (e: Error) => setError(e.message));
  };
  useEffect(load, []);
  const [leave, setLeave] = useState<LeaveRequest[] | null>(null);
  useEffect(() => {
    api.leave().then(
      (r) => setLeave(r.requests),
      () => setLeave([]),
    );
  }, []);
  const [tab, setTab] = useState<Section>(sectionFromHash);
  useEffect(() => {
    const back = () => setTab(sectionFromHash());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  // On a phone the menu scrolls sideways: keep the open section's button in view.
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>(".ov-nav");
    const on = nav?.querySelector<HTMLElement>(".ov-link.on");
    if (!nav || !on || nav.scrollWidth <= nav.clientWidth) return;
    const left = nav.scrollLeft + on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
    nav.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [tab]);
  const open = (id: Section) => {
    if (id === tab) return;
    setTab(id);
    history.pushState(history.state, "", id === "summary" ? location.pathname : `#${id}`);
    // Bring the section into view if its start is hidden under the bars or far down (on a phone
    // the menu is a row above the child's details).
    requestAnimationFrame(() => {
      const el = document.getElementById(`ov-${id}`);
      const nav = document.querySelector(".ov-nav");
      if (!el || !nav) return;
      const row = matchMedia("(max-width: 900px)").matches;
      const under = row ? nav.getBoundingClientRect().bottom : (document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0);
      const top = el.getBoundingClientRect().top;
      if (top < under || top > innerHeight * 0.6) window.scrollBy({ top: top - under - 12 });
    });
  };

  const s = studentStats(course, progress, days, studio);
  const first = user.name.split(" ")[0];
  const list = allActivities(course);
  const practised = new Set(days);
  const today = localDay(new Date());
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return localDay(d);
  }).filter((d) => practised.has(d)).length;

  // When the child last practised anything (the worker looks at every kind of practice).
  const lastActive = data?.lastActive ?? null;

  const skills = SKILLS.map((sk) => {
    const acts = list.filter((l) => sk.kinds.includes(l.activity.kind));
    const rows = acts.map((l) => progress.get(l.activity.id)).filter((r) => r && r.attempts > 0);
    return {
      ...sk,
      total: acts.length,
      done: rows.filter((r) => r!.stars > 0).length,
      tries: rows.reduce((n, r) => n + r!.attempts, 0),
      score: average(rows.map((r) => r!.bestScore)),
    };
  }).filter((sk) => sk.total > 0);

  // Four whole weeks, Monday to Sunday, ending with this one.
  const monday = new Date();
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 7 * (CALENDAR_WEEKS - 1));
  const calendar = Array.from({ length: CALENDAR_WEEKS * 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = localDay(d);
    return { key, date: d, on: practised.has(key), today: key === today, future: key > today };
  });
  const calendarDays = calendar.filter((c) => c.on).length;

  const strongSkill = skills.filter((sk) => sk.score !== null).sort((a, b) => b.score! - a.score!)[0];
  // The rest of the app, from the counts and the latest tries (the user asked for more in Skills, 2026-12-04).
  const typing = data?.typing ?? [];
  const maths = data?.maths ?? [];
  const drawings = data?.drawings ?? [];
  const games = data?.games ?? [];
  const mathsRight = maths.reduce((n, m) => n + m.correct, 0);
  const mathsAsked = maths.reduce((n, m) => n + m.total, 0);
  const appSkills: { name: string; icon: IconName; tone: string; value: string; sub: string }[] = [
    {
      name: "Typing",
      icon: "keyboard",
      tone: "teal",
      value: typing.length ? `${Math.max(...typing.map((t) => t.wpm))} words a minute` : "Not tried yet",
      sub: typing.length ? `Best speed · ${pct(average(typing.map((t) => t.accuracy))!)} right on average` : "Typing practice in AI Studio",
    },
    {
      name: "Maths",
      icon: "maths",
      tone: "green",
      value: maths.length ? `${pct((mathsRight / Math.max(1, mathsAsked)) * 100)} right` : "Not tried yet",
      sub: maths.length
        ? `${studio.maths} ${studio.maths === 1 ? "round" : "rounds"} played · ${maths.filter((m) => m.won).length} of the last ${maths.length} won`
        : "Maths games",
    },
    {
      name: "Drawing",
      icon: "pencil",
      tone: "purple",
      value: drawings.length ? `${studio.drawings} ${studio.drawings === 1 ? "drawing" : "drawings"}` : "Not tried yet",
      sub: drawings.length ? `Tara guessed ${drawings.filter((d) => d.matched).length} of the last ${drawings.length}` : "Draw and Tara guesses",
    },
    {
      name: "Talking with Tara",
      icon: "chat",
      tone: "blue",
      value: studio.talks ? `${studio.talks} ${studio.talks === 1 ? "chat" : "chats"}` : "Not tried yet",
      sub: data?.talks[0] ? `Last one ${activeAt(data.talks[0].at)}` : "Chat in English",
    },
    {
      name: "Stories and games",
      icon: "book",
      tone: "pink",
      value: games.length ? `${studio.games} won` : "Not tried yet",
      sub: games.length ? `${games.filter((g) => g.won).length} of the last ${games.length} finished` : "Stories, puzzles and word games",
    },
    {
      name: "Practice habit",
      icon: "activity",
      tone: "orange",
      value: `${s.streak} ${s.streak === 1 ? "day" : "days"} in a row`,
      sub: `${calendarDays} of the last ${CALENDAR_WEEKS * 7} days practised`,
    },
  ];
  const earned = s.badges.filter((b) => b.earned);
  const teacher = data?.child.teacherName;
  const holidays = upcomingHolidays(data?.holidays ?? [], today);
  const results = newResults(data?.marks ?? []);
  const onLeave = leaveDays(leave);
  const subjects = subjectStats(data?.marks ?? []);
  const weakest = subjects.length > 1 ? subjects.at(-1)! : subjects[0]?.avg < PASS_PERCENT ? subjects[0] : undefined;
  const weakSkill = skills.filter((sk) => sk.score !== null).sort((a, b) => a.score! - b.score!)[0];
  // The notice about attendance at the top of the summary (the user asked, 2026-12-04): today's mark,
  // or, if today isn't marked yet, the last one from the past two weeks.
  const lastMark = data?.attendance[0];
  const monthMarks = data?.attendance.filter((a) => a.day.startsWith(today.slice(0, 7))) ?? [];
  const attNotice =
    !lastMark || data?.holidays.some((h) => h.day === today) || lastMark.day < localDay(new Date(Date.now() - 13 * 86_400_000))
      ? null
      : lastMark.day !== today
        ? { kind: "none", title: "Today's attendance isn't marked yet", text: `Last marked ${dayName(lastMark.day)}: ${lastMark.status}.` }
        : lastMark.status === "present"
          ? { kind: "present", title: `${first} is at school today`, text: `Marked present${teacher ? ` by ${teacher}` : ""}.` }
          : {
              kind: "absent",
              title: `${first} was marked absent today`,
              text: onLeave.has(today)
                ? `This is on the leave ${teacher ?? "the teacher"} approved.`
                : `If this isn't right, please speak to ${teacher ?? "the teacher"}, or send a leave request.`,
            };
  // The teacher's latest note to parents, if it's from the last week.
  const note = data?.notes.find((n) => n.day >= localDay(new Date(Date.now() - 6 * 86_400_000)));
  const presentDays = data?.attendance.filter((a) => a.status === "present").length ?? 0;
  const latestExam = data?.marks.find((e) => e.subjects.some((x) => x.marks !== null || x.absent));
  const latestResult =
    latestExam &&
    resultFor(
      latestExam.subjects.map((x, i) => ({ id: i, name: x.name, maxMarks: x.maxMarks })),
      (i) => latestExam.subjects[i],
    );

  // The report's sections, in a menu down the left (the user asked on 2026-12-04 for every option on
  // the left side, each opening on this page). The one open is kept in the address (#attendance),
  // so going back and reloading keep it; printing prints them all.
  const notes: Record<Section, string> = {
    summary: results.length ? "New test results" : holidays.length ? "Holiday coming up" : "At a glance",
    card: !data ? " " : data.marks.length ? `${data.marks.length} ${data.marks.length === 1 ? "exam" : "tests and exams"}` : "No exams yet",
    attendance: !data ? " " : data.attendance.length ? `${pct((presentDays / data.attendance.length) * 100)} present` : "Not marked yet",
    leave: leaveNote(leave),
    practice: `${last7} of 7 days this week`,
    skills: `${skills.filter((sk) => sk.score !== null).length} of ${skills.length} started`,
    badges: `${earned.length} of ${s.badges.length} badges`,
    units: `${s.done} of ${s.total} activities`,
    recent: "The last 24 hours",
  };
  const pane = (id: Section) => ({ id: `ov-${id}`, className: "ov-pane", hidden: tab !== id });

  return (
    <Page full>
      <div className="ov">
        <nav className="ov-nav no-print" aria-label="Report">
          {SECTIONS.map((x) => (
            <button
              key={x.id}
              type="button"
              className={tab === x.id ? "ov-link on" : "ov-link"}
              aria-current={tab === x.id ? "true" : undefined}
              aria-controls={`ov-${x.id}`}
              onClick={() => open(x.id)}
            >
              <span className="ov-ico">
                <Icon name={x.icon} />
              </span>
              <span>
                <strong>{x.name}</strong>
                <small>{notes[x.id]}</small>
              </span>
            </button>
          ))}
        </nav>

        <div className="ov-main">
          <header className="card report-head">
            <div className="report-avatar">
              <Avatar value={user.avatar} size="lg" />
            </div>
            <div className="report-title">
              <p className="eyebrow">Progress report</p>
              <h1>{user.name}</h1>
              <dl className="report-meta">
                <div>
                  <dt>Class</dt>
                  <dd>{user.className ?? "Not in a class"}</dd>
                </div>
                <div>
                  <dt>Teacher</dt>
                  <dd>{teacher ?? "—"}</dd>
                </div>
                <div>
                  <dt>Username</dt>
                  <dd>{user.login}</dd>
                </div>
                <div>
                  <dt>Last active</dt>
                  <dd>{activeAt(lastActive)}</dd>
                </div>
              </dl>
            </div>
            <button type="button" className="btn btn-ghost btn-sm no-print no-app" onClick={() => window.print()}>
              Print report
            </button>
          </header>

          <div {...pane("summary")}>
            {holidays.length > 0 && (
              <section className="ov-notice no-print" role="status" aria-labelledby="holiday-title">
                <span className="ov-notice-ico" aria-hidden>
                  <Icon name="bell" />
                </span>
                <div>
                  <h2 id="holiday-title">{holidays.length === 1 ? "Holiday coming up" : `${holidays.length} holidays coming up`}</h2>
                  <ul>
                    {holidays.map((h) => (
                      <li key={h.from}>
                        <span className="ov-notice-when">{holidayWhen(h, today)}</span>
                        <strong>{h.name}</strong>
                        <span className="muted">
                          {shortDate(h.from)}
                          {h.to !== h.from && ` – ${shortDate(h.to)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="small muted">
                    No school on {holidays.length === 1 && holidays[0].from === holidays[0].to ? "this day" : "these days"}. Marked by{" "}
                    {teacher ?? "the teacher"}.
                  </p>
                </div>
              </section>
            )}
            {results.length > 0 && (
              <section className="ov-notice result-notice no-print" role="status" aria-labelledby="result-title">
                <span className="ov-notice-ico" aria-hidden>
                  <Icon name="award" />
                </span>
                <div>
                  <h2 id="result-title">{results.length === 1 ? `${results[0].exam.name} results are out` : `${results.length} new test results`}</h2>
                  <ul>
                    {results.map(({ exam, result, lowest, below }) => (
                      <li key={exam.id}>
                        <span className="ov-notice-when">{enteredWhen(exam.marksAt!, today)}</span>
                        <strong>{exam.name}</strong>
                        {result.pct !== null && (
                          <span className="result-score">
                            {fmt(Math.round(result.pct * 10) / 10)}% <span className={`grade g-${result.grade![0]}`}>{result.grade}</span>
                          </span>
                        )}
                        <span className="muted">
                          {fmt(result.total)} of {result.max} marks
                          {below.length > 0
                            ? ` · below the pass mark in ${below.join(", ")}`
                            : result.complete
                              ? ` · passed every subject${lowest && lowest.pct < PASS_PERCENT + 25 ? `, lowest in ${lowest.name}` : ""}`
                              : ""}
                          {!result.complete && " · more subjects still to come"}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="small muted">Entered by {teacher ?? "the class teacher"}. The full marks are on the progress card.</p>
                </div>
                <button type="button" className="btn btn-soft btn-sm no-print" onClick={() => open("card")}>
                  See progress card
                </button>
              </section>
            )}
            {attNotice && (
              <section className={`ov-notice att-notice is-${attNotice.kind}`} role="status" aria-labelledby="att-title">
                <span className="ov-notice-ico" aria-hidden>
                  <Icon name={attNotice.kind === "present" ? "check" : "userCheck"} />
                </span>
                <div>
                  <h2 id="att-title">{attNotice.title}</h2>
                  <p className="small">{attNotice.text}</p>
                  <p className="small muted">
                    This month: {monthMarks.filter((a) => a.status === "present").length} present, {monthMarks.filter((a) => a.status === "absent").length}{" "}
                    absent.
                  </p>
                </div>
                <button type="button" className="btn btn-soft btn-sm no-print" onClick={() => open("attendance")}>
                  See attendance
                </button>
              </section>
            )}
            <section className="card kids-cta no-print">
              <Tara size={92} className="kids-cta-tara" />
              <div>
                <h2>{first}'s turn to learn</h2>
                <p className="muted">
                  Lessons, Talk with Tara, stories and games, right here on your sign-in. Everything {first} does is saved to {first}'s stars and shows up on
                  this page.
                </p>
              </div>
              <Link to="/studio" className="btn btn-primary btn-lg">
                Start learning <Icon name="arrow" />
              </Link>
            </section>
            {note && (
              <section className="card teacher-note">
                <span className="teacher-note-icon" aria-hidden>
                  <Icon name="pencil" />
                </span>
                <div>
                  <h2>Note from {teacher ?? "the teacher"}</h2>
                  <p className="small muted">{dateLabel(new Date(`${note.day}T12:00:00`))}</p>
                  <p className="teacher-note-text">{note.text}</p>
                </div>
              </section>
            )}
            <section className="kpi-row" aria-label="Summary">
              <div className="card kpi">
                <span className="kpi-label">School attendance</span>
                <strong className="kpi-value">{!data ? "…" : data.attendance.length ? pct((presentDays / data.attendance.length) * 100) : "—"}</strong>
                <span className="kpi-sub">
                  {!data ? " " : data.attendance.length ? `${presentDays} present · ${data.attendance.length - presentDays} absent` : "Not marked yet"}
                </span>
              </div>
              <div className="card kpi">
                <span className="kpi-label">App lessons completed</span>
                <strong className="kpi-value">{pct(s.total ? (s.done / s.total) * 100 : 0)}</strong>
                <Bar value={s.total ? s.done / s.total : 0} label={`${s.done} of ${s.total} activities completed`} />
                <span className="kpi-sub">
                  {s.done} of {s.total} activities
                </span>
              </div>
              <div className="card kpi">
                <span className="kpi-label">{latestExam ? latestExam.name : "Latest exam"}</span>
                <strong className="kpi-value">
                  {latestResult?.pct != null ? (
                    <>
                      {fmt(Math.round(latestResult.pct * 10) / 10)}% <span className={`grade g-${latestResult.grade![0]}`}>{latestResult.grade}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </strong>
                <span className="kpi-sub">{latestResult ? `${fmt(latestResult.total)} of ${latestResult.max} marks` : !data ? " " : "No exam marks yet"}</span>
              </div>
              <div className="card kpi">
                <span className="kpi-label">App practice, last 7 days</span>
                <strong className="kpi-value">
                  {last7} <small>of 7 days</small>
                </strong>
                <span className="kpi-sub">
                  Current streak: {s.streak} {s.streak === 1 ? "day" : "days"}
                </span>
              </div>
            </section>
            {subjects.length > 0 && (
              <section className="card sum-subjects">
                <div className="sum-head">
                  <h2>Subjects</h2>
                  <button type="button" className="btn btn-soft btn-sm no-print" onClick={() => open("card")}>
                    Progress card
                  </button>
                </div>
                <p className="muted small">
                  Average in each subject over {first}'s tests and exams.
                  {weakest && ` ${first} needs the most help in ${weakest.name}.`}
                  {weakSkill && weakSkill.score! < 70 && ` In the app, ${weakSkill.name.toLowerCase()} needs the most practice.`}
                </p>
                <ul className="subj-list">
                  {subjects.map((x) => (
                    <li key={x.name} className={x === weakest ? "is-weak" : x === subjects[0] && subjects.length > 1 ? "is-best" : ""}>
                      <div className="subj-top">
                        <strong>{x.name}</strong>
                        {x === weakest && <span className="subj-tag weak">{x.avg < PASS_PERCENT ? "Needs support" : "Weakest"}</span>}
                        {x === subjects[0] && subjects.length > 1 && <span className="subj-tag best">Strongest</span>}
                        <span className="subj-avg">{pct(x.avg)}</span>
                      </div>
                      <Bar value={x.avg / 100} label={`${x.name}: ${pct(x.avg)} average`} />
                      <span className="small muted">
                        Latest {pct(x.latest)}
                        {x.change !== null && (
                          <>
                            {" · "}
                            <span className={x.change > 0 ? "chg up" : x.change < 0 ? "chg down" : "chg"}>{changeText(x.change)}</span>
                          </>
                        )}
                        {` · ${x.exams} ${x.exams === 1 ? "exam" : "exams"}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <div {...pane("card")}>
            {data ? (
              <ProgressCard
                alwaysOpen
                exams={data.marks}
                user={user}
                teacher={teacher}
                attendance={
                  data.attendance.length
                    ? `${presentDays} of ${data.attendance.length} days (${pct((presentDays / data.attendance.length) * 100)})`
                    : "Not marked yet"
                }
                learning={[
                  ["Lessons done", `${s.done} of ${s.total}`],
                  ["Stars", String(s.stars)],
                  ["Level", String(s.level)],
                  ["Day streak", String(s.streak)],
                  ["Badges", String(earned.length)],
                ]}
              />
            ) : (
              <Spinner />
            )}
          </div>
          <div {...pane("attendance")}>
            <SchoolAttendance records={data?.attendance ?? null} holidays={data?.holidays ?? []} leave={leave} first={first} teacher={teacher} />
          </div>
          <div {...pane("leave")}>
            <ParentLeave requests={leave} onChange={setLeave} first={first} teacher={teacher} />
          </div>
          <div {...pane("practice")}>
            <section className="card">
              <h2>App practice</h2>
              <div className="ov-two">
                <div>
                  <p className="muted small">
                    {calendarDays} {calendarDays === 1 ? "day" : "days"} of practice in the last {CALENDAR_WEEKS} weeks.
                  </p>
                  <div className="cal" role="img" aria-label={`Practised on ${calendarDays} of the last ${CALENDAR_WEEKS * 7} days`}>
                    {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                      <span key={i} className="cal-head" aria-hidden>
                        {d}
                      </span>
                    ))}
                    {calendar.map((c) => (
                      <span
                        key={c.key}
                        className={`cal-day${c.on ? " on" : ""}${c.today ? " today" : ""}${c.future ? " future" : ""}`}
                        title={c.future ? undefined : `${dateLabel(c.date)}: ${c.on ? "practised" : "no practice"}`}
                      >
                        {c.date.getDate()}
                      </span>
                    ))}
                  </div>
                  <div className="cal-legend small muted">
                    <span>
                      <i className="cal-swatch on" /> Practised
                    </span>
                    <span>
                      <i className="cal-swatch" /> No practice
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="report-sub">AI Studio</h3>
                  <dl className="studio-counts">
                    <div>
                      <dt>Chats with Tara</dt>
                      <dd>{studio.talks}</dd>
                    </div>
                    <div>
                      <dt>Sentences typed</dt>
                      <dd>{studio.typed}</dd>
                    </div>
                    <div>
                      <dt>Drawings</dt>
                      <dd>{studio.drawings}</dd>
                    </div>
                    <div>
                      <dt>Games won</dt>
                      <dd>{studio.games}</dd>
                    </div>
                    <div>
                      <dt>Maths & typing games</dt>
                      <dd>{studio.maths ?? 0}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </section>
          </div>
          <div {...pane("skills")}>
            <section className="card">
              <h2>Skills</h2>
              <p className="muted small">
                How {first} is doing in each kind of English activity, and in the rest of the app.
                {strongSkill && ` Strongest: ${strongSkill.name.toLowerCase()} (${pct(strongSkill.score!)}).`}
                {weakSkill && weakSkill !== strongSkill && ` Practise more: ${weakSkill.name.toLowerCase()} (${pct(weakSkill.score!)}).`}
              </p>
              <h3 className="report-sub">English</h3>
              <ul className="skill-list">
                {skills.map((sk) => (
                  <li key={sk.name}>
                    <div className="skill-top">
                      <strong>{sk.name}</strong>
                      {sk.score !== null && <span className={`skill-level lv-${level(sk.score).split(" ")[0].toLowerCase()}`}>{level(sk.score)}</span>}
                      <span className={sk.score === null ? "muted" : "skill-score"}>{sk.score === null ? "Not started" : pct(sk.score)}</span>
                    </div>
                    <Bar value={(sk.score ?? 0) / 100} label={`${sk.name}: ${sk.score === null ? "not started" : pct(sk.score)}`} />
                    <span className="small muted">
                      {sk.about} · {sk.done} of {sk.total} completed{sk.tries > 0 && ` · ${sk.tries} ${sk.tries === 1 ? "try" : "tries"}`}
                    </span>
                  </li>
                ))}
              </ul>
              <h3 className="report-sub">In the app</h3>
              <div className="skill-tiles">
                {appSkills.map((t) => (
                  <div key={t.name} className={`skill-tile tone-${t.tone}`}>
                    <span className="skill-tile-ico" aria-hidden>
                      <Icon name={t.icon} />
                    </span>
                    <div>
                      <strong>{t.name}</strong>
                      <span className="skill-tile-value">{t.value}</span>
                      <span className="small muted">{t.sub}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div {...pane("badges")}>
            <section className="card">
              <h2>Achievements</h2>
              <p className="muted small">
                {earned.length} of {s.badges.length} badges earned, and how to win each of the rest.
              </p>
              <BadgeGrid badges={s.badges} how />
            </section>
          </div>
          <div {...pane("units")}>
            <section className="card">
              <h2>Course units</h2>
              <div className="table-wrap">
                <table className="table unit-table">
                  <thead>
                    <tr>
                      <th>Unit</th>
                      <th>Completed</th>
                      <th className="unit-bar-col">Progress</th>
                      <th>Stars</th>
                    </tr>
                  </thead>
                  <tbody>
                    {course.units.map((unit) => {
                      const acts = unit.weeks.flatMap((w) => w.periods.flatMap((p) => p.activities));
                      const finished = acts.filter((a) => (progress.get(a.id)?.stars ?? 0) > 0).length;
                      const stars = acts.reduce((n, a) => n + (progress.get(a.id)?.stars ?? 0), 0);
                      return (
                        <tr key={unit.id}>
                          <td>
                            <strong className="unit-name">{unit.title}</strong>
                            <span className="small muted">Unit {unit.unitNo}</span>
                          </td>
                          <td className="nowrap num">
                            {finished} / {acts.length}
                          </td>
                          <td className="unit-bar-col">
                            <Bar value={acts.length ? finished / acts.length : 0} label={`${unit.title}: ${finished} of ${acts.length} completed`} />
                          </td>
                          <td className="nowrap num">
                            {stars} / {acts.length * 3}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <div {...pane("recent")}>
            {error ? <ErrorBox message={error} onRetry={load} /> : data ? <StudentActivityView activity={data} name={user.name} words={false} /> : <Spinner />}
          </div>

          <footer className="report-foot small muted">
            This report is view-only. {first} does the lessons with their own username and password
            {teacher ? `. For questions about ${first}'s learning, please speak to ${teacher}.` : "."}
          </footer>
        </div>
      </div>
    </Page>
  );
}

// School attendance as the teacher marked it in class (the user asked for this page to be made
// properly, 2026-12-04): today's mark, the year's figures, a month calendar, month by month, and the
// days away, with any leave the teacher approved.
function SchoolAttendance({
  records,
  holidays,
  leave,
  first,
  teacher,
}: {
  records: ParentView["attendance"] | null;
  holidays: ParentView["holidays"];
  leave: LeaveRequest[] | null;
  first: string;
  teacher: string | null | undefined;
}) {
  const today = localDay(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  if (!records)
    return (
      <section className="card">
        <h2>School attendance</h2>
        <Spinner />
      </section>
    );

  const byDay = new Map(records.map((r) => [r.day, r.status]));
  const offDays = new Map(holidays.map((h) => [h.day, h.name]));
  const onLeave = leaveDays(leave);
  const present = records.filter((r) => r.status === "present").length;
  const away = records.filter((r) => r.status === "absent");
  const awayOnLeave = away.filter((a) => onLeave.has(a.day)).length;
  const rate = records.length ? (present / records.length) * 100 : 0;
  const pastHolidays = holidays.filter((h) => h.day <= today).length;
  const todayMark = offDays.has(today)
    ? { kind: "holiday", text: `Today is a holiday${offDays.get(today) ? `: ${offDays.get(today)}` : ""}` }
    : byDay.get(today) === "present"
      ? { kind: "present", text: `Today: ${first} is at school` }
      : byDay.get(today) === "absent"
        ? { kind: "absent", text: onLeave.has(today) ? "Today: absent, on approved leave" : "Today: marked absent" }
        : { kind: "none", text: "Today isn't marked yet" };

  const earliest = records.at(-1)?.day.slice(0, 7) ?? month;
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  type DayKind = "present" | "absent" | "leave" | "holiday" | "none";
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
    const key = `${month}-${String(i + 1).padStart(2, "0")}`;
    const st = byDay.get(key);
    const kind: DayKind = offDays.has(key) ? "holiday" : st === "absent" && onLeave.has(key) ? "leave" : (st ?? "none");
    return { key, n: i + 1, kind, future: key > today };
  });
  const count = (k: DayKind) => days.filter((d) => d.kind === k).length;
  const monthHolidays = days.filter((d) => d.kind === "holiday");
  const name = new Date(y, m - 1, 15).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const shift = (by: number) => {
    const d = new Date(y, m - 1 + by, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const LABEL: Record<DayKind, string> = { present: "Present", absent: "Absent", leave: "On leave", holiday: "Holiday", none: "Not marked" };
  const months = [...new Set(records.map((r) => r.day.slice(0, 7)))]
    .sort()
    .reverse()
    .map((key) => {
      const rs = records.filter((r) => r.day.startsWith(key));
      const p = rs.filter((r) => r.status === "present").length;
      return {
        key,
        name: new Date(`${key}-15T12:00:00`).toLocaleDateString(undefined, { month: "short", year: "numeric" }),
        present: p,
        absent: rs.length - p,
        holidays: holidays.filter((h) => h.day.startsWith(key) && h.day <= today).length,
        rate: (p / rs.length) * 100,
      };
    });

  return (
    <section className="card att-page">
      <div className="att-top">
        <div>
          <h2>School attendance</h2>
          <p className="muted small">Marked in class{teacher ? ` by ${teacher}` : ""}, over the last 12 months.</p>
        </div>
        <span className={`att-today is-${todayMark.kind}`}>
          <i aria-hidden /> {todayMark.text}
        </span>
      </div>
      {records.length === 0 ? (
        <p className="muted">No attendance has been marked for {first} yet.</p>
      ) : (
        <>
          <div className="att-stats">
            <div className="att-stat is-rate">
              <span>Attendance</span>
              <strong>{pct(rate)}</strong>
              <Bar value={rate / 100} label={`${pct(rate)} attendance`} />
              <small>
                {records.length} school {records.length === 1 ? "day" : "days"} marked
              </small>
            </div>
            <div className="att-stat is-present">
              <span>Present</span>
              <strong>{present}</strong>
              <small>{present === 1 ? "day" : "days"}</small>
            </div>
            <div className="att-stat is-absent">
              <span>Absent</span>
              <strong>{away.length}</strong>
              <small>{awayOnLeave ? `${awayOnLeave} on approved leave` : away.length === 1 ? "day" : "days"}</small>
            </div>
            <div className="att-stat is-holiday">
              <span>Holidays</span>
              <strong>{pastHolidays}</strong>
              <small>so far this year</small>
            </div>
          </div>

          <div className="att-cal-card">
            <div className="att-month">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => shift(-1)} disabled={month <= earliest} aria-label="Previous month">
                ‹
              </button>
              <strong>{name}</strong>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => shift(1)} disabled={month >= today.slice(0, 7)} aria-label="Next month">
                ›
              </button>
            </div>
            <div className="att-cal" role="img" aria-label={`${name}: ${count("present")} days present, ${count("absent") + count("leave")} absent`}>
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <span key={d} className="att-cal-head" aria-hidden>
                  {d}
                </span>
              ))}
              {Array.from({ length: lead }, (_, i) => (
                <span key={`blank${i}`} aria-hidden />
              ))}
              {days.map((d) => (
                <span
                  key={d.key}
                  className={`att-cal-day is-${d.kind}${d.key === today ? " today" : ""}${d.future ? " future" : ""}`}
                  title={
                    d.future && d.kind !== "holiday" ? undefined : `${longDate(d.key)}: ${LABEL[d.kind]}${offDays.get(d.key) ? ` (${offDays.get(d.key)})` : ""}`
                  }
                >
                  <b>{d.n}</b>
                  {!d.future && d.kind !== "none" && <small>{LABEL[d.kind]}</small>}
                  {d.future && d.kind === "holiday" && <small>{LABEL.holiday}</small>}
                </span>
              ))}
            </div>
            <div className="att-legend small">
              {(["present", "absent", "leave", "holiday", "none"] as DayKind[]).map((k) => (
                <span key={k}>
                  <i className={`is-${k}`} /> {LABEL[k]}
                </span>
              ))}
            </div>
            <p className="small muted">
              {name}: {count("present")} present, {count("absent") + count("leave")} absent
              {count("leave") > 0 && ` (${count("leave")} on approved leave)`}
              {monthHolidays.length > 0 &&
                `, ${monthHolidays.length} ${monthHolidays.length === 1 ? "holiday" : "holidays"}${
                  monthHolidays.some((h) => offDays.get(h.key))
                    ? ` (${[...new Set(monthHolidays.map((h) => offDays.get(h.key)).filter(Boolean))].join(", ")})`
                    : ""
                }`}
              .
            </p>
          </div>

          <h3 className="report-sub">Month by month</h3>
          <div className="table-wrap">
            <table className="table att-months">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Holidays</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {months.map((x) => (
                  <tr key={x.key} className={x.key === month ? "on" : ""}>
                    <th scope="row">
                      <button type="button" className="link-btn" onClick={() => setMonth(x.key)}>
                        {x.name}
                      </button>
                    </th>
                    <td>{x.present}</td>
                    <td>{x.absent}</td>
                    <td>{x.holidays}</td>
                    <td>
                      <span className="att-rate">
                        <Bar value={x.rate / 100} label={`${x.name}: ${pct(x.rate)}`} />
                        {pct(x.rate)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {away.length > 0 && (
            <>
              <h3 className="report-sub">Days absent</h3>
              <ul className="att-away">
                {away.slice(0, 30).map((a) => (
                  <li key={a.day}>
                    {dayName(a.day)}
                    {onLeave.has(a.day) && <em>Approved leave</em>}
                  </li>
                ))}
              </ul>
              {away.length > 30 && <p className="small muted">And {away.length - 30} more.</p>}
            </>
          )}
        </>
      )}
    </section>
  );
}

// The progress card, laid out like a school report (the user asked for lines and columns, the
// child's photo and a download button, 2026-12-04): the child's photo and details, subjects down
// the side and each exam across (oldest first) with every exam's total, percentage, grade and
// result plus each subject's average, then their learning in the app and signature lines.
// Download saves it as a picture (progressCard.ts). It stays closed, a tab the parent taps to open
// (the user asked for it not to show by itself, 2026-12-04).
function ProgressCard({
  exams,
  user,
  teacher,
  attendance,
  learning,
  alwaysOpen = false,
}: {
  alwaysOpen?: boolean;
  exams: StudentExam[];
  user: User;
  teacher: string | null | undefined;
  attendance: string;
  learning: [string, string][];
}) {
  const [open, setOpen] = useState(alwaysOpen);
  const [saving, setSaving] = useState("");
  // The card for one school year, or the history of every exam (the user asked for a history, 2026-12-04).
  const [view, setView] = useState<"card" | "history">("card");
  const thisYear = schoolYear(new Date());
  const [year, setYear] = useState(thisYear);
  const years = [...new Set([thisYear, ...exams.map(examYear)])].sort().reverse();
  const first = user.name.split(" ")[0];
  const ordered = exams.filter((e) => examYear(e) === year).reverse();
  const subjects = [...new Set(ordered.flatMap((e) => e.subjects.map((x) => x.name)))];
  const results = ordered.map((e) =>
    resultFor(
      e.subjects.map((x, i) => ({ id: i, name: x.name, maxMarks: x.maxMarks })),
      (i) => e.subjects[i],
    ),
  );
  const averages = Object.fromEntries(
    subjects.map((name) => {
      const got = ordered.flatMap((e) =>
        e.subjects.filter((x) => x.name === name && (x.absent || x.marks !== null)).map((x) => (x.absent ? 0 : (x.marks! / x.maxMarks) * 100)),
      );
      return [name, got.length ? got.reduce((a, b) => a + b, 0) / got.length : null];
    }),
  );
  const date = (day: string | null) => (day ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");
  const details: [string, string][] = [
    ["Name", user.name],
    ["Class", user.className ?? "—"],
    ["Username", user.login],
    ["Class teacher", teacher ?? "—"],
    ["Attendance", attendance],
    ["Academic year", year],
  ];

  const download = async () => {
    setSaving("Making the picture…");
    try {
      await downloadProgressCard({
        name: user.name,
        login: user.login,
        className: user.className ?? "—",
        teacher: teacher ?? "—",
        photo: hasPhoto(user.avatar) ? photoUrl(user.avatar) : null,
        attendance,
        year,
        exams: ordered,
        results,
        averages,
        learning,
      });
      setSaving("");
    } catch (e) {
      setSaving(e instanceof Error ? e.message : "Couldn't download it. Try again.");
    }
  };

  return (
    <section className={open ? "card progress-card open" : "card progress-card"}>
      <button
        type="button"
        className="progress-card-tab"
        onClick={() => !alwaysOpen && setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="progress-card-body"
        disabled={alwaysOpen}
      >
        <span className="progress-card-icon" aria-hidden>
          📋
        </span>
        <span className="progress-card-title">
          <h2>Progress card</h2>
          <span className="muted small">
            {first}'s marks · {exams.length ? `${exams.length} ${exams.length === 1 ? "exam" : "tests and exams"}` : "no exams yet"} · from{" "}
            {teacher ?? "the teacher"}
          </span>
        </span>
        {!alwaysOpen && <span className="progress-card-open">{open ? "Close ▴" : "Open ▾"}</span>}
      </button>
      {open && (
        <div className="rc-toolbar no-print">
          <div className="seg" role="group" aria-label="Show">
            <button type="button" className={view === "card" ? "on" : ""} aria-pressed={view === "card"} onClick={() => setView("card")}>
              Progress card
            </button>
            <button type="button" className={view === "history" ? "on" : ""} aria-pressed={view === "history"} onClick={() => setView("history")}>
              History
            </button>
          </div>
          {view === "card" && years.length > 1 && (
            <label className="rc-year">
              <span>Academic year</span>
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {open && view === "history" && <ExamHistory exams={exams} first={first} />}
      {open && view === "card" && (
        <div id="progress-card-body" className="rc-sheet">
          <div className="rc-top">
            <div>
              <p className="rc-kicker">Vins Spark · Havins Technologies</p>
              <h3 className="rc-title">Progress Card</h3>
              <p className="muted small">Academic year {year}</p>
            </div>
            <span className="rc-photo">
              <Avatar value={user.avatar} size="xl" />
            </span>
          </div>

          <table className="rc-info">
            <tbody>
              {[0, 2, 4].map((i) => (
                <tr key={i}>
                  {details.slice(i, i + 2).map(([label, value]) => (
                    <Fragment key={label}>
                      <th scope="row">{label}</th>
                      <td>{value}</td>
                    </Fragment>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <h4 className="rc-sub">Marks</h4>
          {ordered.length === 0 ? (
            <p className="rc-empty muted">{exams.length ? `No exams in ${year}.` : "No exams yet."} Marks show here as soon as the teacher enters them.</p>
          ) : (
            <div className="table-wrap">
              <table className="report-card rc-grid">
                <thead>
                  <tr>
                    <th className="rc-subject">Subject</th>
                    {ordered.map((e) => (
                      <th key={e.id}>
                        {e.name}
                        {e.heldOn && <small>{date(e.heldOn)}</small>}
                      </th>
                    ))}
                    <th>Average</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((name) => (
                    <tr key={name}>
                      <th className="rc-subject" scope="row">
                        {name}
                      </th>
                      {ordered.map((e) => {
                        const x = e.subjects.find((y) => y.name === name);
                        if (!x)
                          return (
                            <td key={e.id} className="muted">
                              —
                            </td>
                          );
                        const low = x.absent || (x.marks !== null && (x.marks / x.maxMarks) * 100 < PASS_PERCENT);
                        return (
                          <td key={e.id} className={low ? "rc-low" : ""}>
                            {x.absent ? "AB" : x.marks === null ? <span className="muted">—</span> : fmt(x.marks)}
                            <span className="rc-max">/{x.maxMarks}</span>
                          </td>
                        );
                      })}
                      <td className={averages[name] !== null && averages[name]! < PASS_PERCENT ? "rc-avg rc-low" : "rc-avg"}>
                        {averages[name] === null ? "—" : `${fmt(Math.round(averages[name]!))}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th className="rc-subject" scope="row">
                      Total
                    </th>
                    {ordered.map((e, i) => (
                      <td key={e.id}>
                        {results[i].filled ? fmt(results[i].total) : "—"}
                        <span className="rc-max">/{e.subjects.reduce((n, x) => n + x.maxMarks, 0)}</span>
                      </td>
                    ))}
                    <td />
                  </tr>
                  <tr>
                    <th className="rc-subject" scope="row">
                      Percentage
                    </th>
                    {ordered.map((e, i) => (
                      <td key={e.id}>{results[i].pct === null ? "—" : `${fmt(Math.round(results[i].pct! * 10) / 10)}%`}</td>
                    ))}
                    <td />
                  </tr>
                  <tr>
                    <th className="rc-subject" scope="row">
                      Grade
                    </th>
                    {ordered.map((e, i) => (
                      <td key={e.id}>{results[i].grade ? <span className={`grade g-${results[i].grade![0]}`}>{results[i].grade}</span> : "—"}</td>
                    ))}
                    <td />
                  </tr>
                  <tr>
                    <th className="rc-subject" scope="row">
                      Result
                    </th>
                    {ordered.map((e, i) => (
                      <td key={e.id}>
                        {results[i].pass === null ? (
                          <span className="muted small">{results[i].filled ? "Marks coming" : "—"}</span>
                        ) : results[i].pass ? (
                          <span className="result pass">Pass</span>
                        ) : (
                          <span className="result fail">Needs support</span>
                        )}
                      </td>
                    ))}
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <p className="small muted">
            AB means absent for that paper. Pass mark: {PASS_PERCENT}% in each subject. Grades: {GRADE_SCALE}.
          </p>

          <h4 className="rc-sub">Learning in Vins Spark</h4>
          <div className="table-wrap">
            <table className="rc-learn">
              <thead>
                <tr>
                  {learning.map(([label]) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {learning.map(([label, value]) => (
                    <td key={label}>{value}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rc-sign" aria-hidden>
            <span>Class teacher's signature</span>
            <span>Parent's signature</span>
          </div>

          <div className="rc-actions no-print">
            <button type="button" className="btn btn-primary" onClick={() => void download()} disabled={saving === "Making the picture…"}>
              ⬇️ Download progress card
            </button>
            {saving && <span className="small muted">{saving}</span>}
          </div>
        </div>
      )}
    </section>
  );
}

// Every test and exam, newest first, with how it went and the change from the one before, then each
// subject exam by exam.
function ExamHistory({ exams, first }: { exams: StudentExam[]; first: string }) {
  if (exams.length === 0) return <p className="rc-empty muted">No exams yet. {first}'s history shows here once the teacher enters marks.</p>;
  const ordered = [...exams].reverse();
  const rows = ordered.map((e) => ({
    exam: e,
    result: resultFor(
      e.subjects.map((x, i) => ({ id: i, name: x.name, maxMarks: x.maxMarks })),
      (i) => e.subjects[i],
    ),
  }));
  const withPct = rows.filter((r) => r.result.pct !== null);
  const subjects = [...new Set(ordered.flatMap((e) => e.subjects.map((x) => x.name)))];
  const when = (e: StudentExam) =>
    e.heldOn ? new Date(`${e.heldOn}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "No date";
  return (
    <div className="rc-history">
      <p className="muted small">
        Every test and exam {first} has had
        {withPct.length > 1 && `, from ${pct(withPct[0].result.pct!)} in the first to ${pct(withPct.at(-1)!.result.pct!)} in the latest`}.
      </p>
      <ol className="rch-list">
        {[...rows].reverse().map(({ exam, result }) => {
          const i = withPct.findIndex((r) => r.exam === exam);
          const change = i > 0 ? result.pct! - withPct[i - 1].result.pct! : null;
          return (
            <li key={exam.id}>
              <div className="rch-head">
                <strong>{exam.name}</strong>
                <span className="small muted">
                  {when(exam)} · {examYear(exam)}
                </span>
              </div>
              <div className="rch-row">
                <Bar value={(result.pct ?? 0) / 100} label={`${exam.name}: ${result.pct === null ? "no marks yet" : pct(result.pct)}`} />
                <span className="rch-pct">{result.pct === null ? "—" : `${fmt(Math.round(result.pct * 10) / 10)}%`}</span>
                {result.grade && <span className={`grade g-${result.grade[0]}`}>{result.grade}</span>}
                {result.pass === null ? (
                  <span className="muted small">{result.filled ? "Marks coming" : "No marks yet"}</span>
                ) : result.pass ? (
                  <span className="result pass">Pass</span>
                ) : (
                  <span className="result fail">Needs support</span>
                )}
                {change !== null && <span className={change > 0 ? "chg up" : change < 0 ? "chg down" : "chg"}>{changeText(change)}</span>}
              </div>
              <ul className="rch-subjects">
                {exam.subjects.map((x) => (
                  <li key={x.name} className={x.absent || (x.marks !== null && (x.marks / x.maxMarks) * 100 < PASS_PERCENT) ? "low" : ""}>
                    {x.name} <b>{x.absent ? "AB" : x.marks === null ? "—" : fmt(x.marks)}</b>/{x.maxMarks}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      {ordered.length > 1 && (
        <>
          <h4 className="rc-sub">Each subject, exam by exam</h4>
          <div className="table-wrap">
            <table className="report-card rc-grid">
              <thead>
                <tr>
                  <th className="rc-subject">Subject</th>
                  {ordered.map((e) => (
                    <th key={e.id}>{e.name}</th>
                  ))}
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((name) => {
                  const marks = ordered.map((e) => {
                    const x = e.subjects.find((y) => y.name === name);
                    return !x || (!x.absent && x.marks === null) ? null : x.absent ? 0 : (x.marks! / x.maxMarks) * 100;
                  });
                  const got = marks.filter((v): v is number => v !== null);
                  const change = got.length > 1 ? got.at(-1)! - got[0] : null;
                  return (
                    <tr key={name}>
                      <th className="rc-subject" scope="row">
                        {name}
                      </th>
                      {marks.map((v, i) => (
                        <td key={ordered[i].id} className={v !== null && v < PASS_PERCENT ? "rc-low" : ""}>
                          {v === null ? <span className="muted">—</span> : pct(v)}
                        </td>
                      ))}
                      <td>{change === null ? "—" : <span className={change > 0 ? "chg up" : change < 0 ? "chg down" : "chg"}>{changeText(change)}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="small muted">Percent of the marks in each paper. The change is from the first exam to the latest.</p>
        </>
      )}
    </div>
  );
}
