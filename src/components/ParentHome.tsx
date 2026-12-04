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
    return { ...sk, total: acts.length, done: rows.filter((r) => r!.stars > 0).length, score: average(rows.map((r) => r!.bestScore)) };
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

  const earned = s.badges.filter((b) => b.earned);
  const teacher = data?.child.teacherName;
  const holidays = upcomingHolidays(data?.holidays ?? [], today);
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
    summary: "At a glance",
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
            <button type="button" className="btn btn-ghost btn-sm no-print" onClick={() => window.print()}>
              Print report
            </button>
          </header>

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
                  No school on {holidays.length === 1 && holidays[0].from === holidays[0].to ? "this day" : "these days"}. Marked by {teacher ?? "the teacher"}.
                </p>
              </div>
            </section>
          )}

          <div {...pane("summary")}>
            <section className="card kids-cta no-print">
              <Tara size={92} className="kids-cta-tara" />
              <div>
                <h2>{first}'s turn to learn</h2>
                <p className="muted">
                  Lessons, Talk with Tara, stories and games, right here on your sign-in. Everything {first} does is saved to {first}'s stars and shows up on
                  this page.
                </p>
              </div>
              <Link to="/kids" className="btn btn-primary btn-lg">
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
            <SchoolAttendance records={data?.attendance ?? null} holidays={data?.holidays ?? []} first={first} teacher={teacher} />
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
              <p className="muted small">Average best score in each kind of activity.</p>
              <ul className="skill-list">
                {skills.map((sk) => (
                  <li key={sk.name}>
                    <div className="skill-top">
                      <strong>{sk.name}</strong>
                      <span className={sk.score === null ? "muted" : "skill-score"}>{sk.score === null ? "Not started" : pct(sk.score)}</span>
                    </div>
                    <Bar value={(sk.score ?? 0) / 100} label={`${sk.name}: ${sk.score === null ? "not started" : pct(sk.score)}`} />
                    <span className="small muted">
                      {sk.about} · {sk.done} of {sk.total} completed
                    </span>
                  </li>
                ))}
              </ul>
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

// The attendance the teacher marked in class, a month at a time, and the days away.
function SchoolAttendance({
  records,
  holidays,
  first,
  teacher,
}: {
  records: ParentView["attendance"] | null;
  holidays: ParentView["holidays"];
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
  const present = records.filter((r) => r.status === "present").length;
  const away = records.filter((r) => r.status === "absent");
  const earliest = records.at(-1)?.day.slice(0, 7) ?? month;
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
    const key = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { key, n: i + 1, status: offDays.has(key) ? ("holiday" as const) : byDay.get(key), future: key > today };
  });
  const monthPresent = days.filter((d) => d.status === "present").length;
  const monthAbsent = days.filter((d) => d.status === "absent").length;
  const monthHolidays = days.filter((d) => d.status === "holiday");
  const name = new Date(y, m - 1, 15).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const shift = (by: number) => {
    const d = new Date(y, m - 1 + by, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

  return (
    <section className="card">
      <h2>School attendance</h2>
      <p className="muted small">Marked in class{teacher ? ` by ${teacher}` : ""}.</p>
      {records.length === 0 ? (
        <p className="muted">No attendance has been marked for {first} yet.</p>
      ) : (
        <>
          <p className="att-counts">
            <span className="att-pill present">{present} present</span>
            <span className="att-pill absent">{away.length} absent</span>
            <span className="small muted">
              {Math.round((present / records.length) * 100)}% of {records.length} school days marked
            </span>
          </p>
          <div className="month-nav">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => shift(-1)} disabled={month <= earliest} aria-label="Previous month">
              ‹
            </button>
            <strong>{name}</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => shift(1)} disabled={month >= today.slice(0, 7)} aria-label="Next month">
              ›
            </button>
          </div>
          <div className="cal" role="img" aria-label={`${name}: ${monthPresent} days present, ${monthAbsent} absent`}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i} className="cal-head" aria-hidden>
                {d}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`blank${i}`} aria-hidden />
            ))}
            {days.map((d) => (
              <span
                key={d.key}
                className={`cal-day${d.status ? ` att-${d.status}` : ""}${d.key === today ? " today" : ""}${d.future ? " future" : ""}`}
                title={
                  d.status === "holiday"
                    ? `${longDate(d.key)}: holiday${offDays.get(d.key) ? ` (${offDays.get(d.key)})` : ""}`
                    : d.future
                      ? undefined
                      : `${longDate(d.key)}: ${d.status ?? "not marked"}`
                }
              >
                {d.n}
              </span>
            ))}
          </div>
          <div className="cal-legend small muted">
            <span>
              <i className="cal-swatch att-present" /> Present
            </span>
            <span>
              <i className="cal-swatch att-absent" /> Absent
            </span>
            <span>
              <i className="cal-swatch att-holiday" /> Holiday
            </span>
            <span>
              <i className="cal-swatch" /> Not marked
            </span>
          </div>
          <p className="small muted">
            {name}: {monthPresent} present, {monthAbsent} absent
            {monthHolidays.length > 0 &&
              `, ${monthHolidays.length} ${monthHolidays.length === 1 ? "holiday" : "holidays"} (${monthHolidays.map((h) => offDays.get(h.key) || `${h.n}th`).join(", ")})`}
            .
          </p>
          {away.length > 0 && (
            <>
              <h3 className="report-sub">Days absent</h3>
              <ul className="att-dates">
                {away.slice(0, 15).map((a) => (
                  <li key={a.day}>{shortDate(a.day)}</li>
                ))}
              </ul>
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
  const first = user.name.split(" ")[0];
  const ordered = [...exams].reverse();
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
  // The Indian school year starts in April.
  const now = new Date();
  const from = now.getFullYear() - (now.getMonth() < 3 ? 1 : 0);
  const year = `${from}–${String(from + 1).slice(2)}`;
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
          {exams.length === 0 ? (
            <p className="rc-empty muted">No exams yet. Marks show here as soon as the teacher enters them.</p>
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
