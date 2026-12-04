// Attendance for one class: pick a day and mark each student present or absent (each mark is
// saved straight away) or mark the day a holiday, then see the whole month as a register.
import { useCallback, useEffect, useRef, useState } from "react";

import { api } from "../../api";
import { Link } from "../../router";
import { localDay } from "../../stats";
import type { AttendanceMonth, AttendanceStatus } from "../../types";
import { Avatar } from "../Avatar";
import { BackLink, ErrorBox, Page, Spinner } from "../ui";
import { ClassHeader } from "./ClassHeader";

type Change = { studentId: string; status: AttendanceStatus | null };

const longDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const monthName = (month: string) => new Date(`${month}-15T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
function shiftDay(day: string, by: number): string {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + by);
  return localDay(d);
}

export function AttendancePage({ classId }: { classId: string }) {
  const today = localDay(new Date());
  const [day, setDay] = useState(today);
  const month = day.slice(0, 7);
  const [data, setData] = useState<AttendanceMonth | null>(null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(0);
  // The holiday form's name, or null while it's closed.
  const [holidayName, setHolidayName] = useState<string | null>(null);

  const load = useCallback(() => {
    setError("");
    api.attendance(classId, month).then(setData, (e: Error) => setError(e.message));
  }, [classId, month]);
  useEffect(load, [load]);

  // The register opens scrolled to the chosen day (on a phone it's wider than the screen).
  const register = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const wrap = register.current;
    const picked = wrap?.querySelector<HTMLElement>("th.picked");
    if (wrap && picked) wrap.scrollLeft = picked.offsetLeft - wrap.clientWidth / 2;
  }, [data, day]);

  if (error)
    return (
      <Page>
        <BackLink to={`/class/${classId}`} label="Class" />
        <ErrorBox message={error} onRetry={load} />
      </Page>
    );
  if (!data)
    return (
      <Page>
        <Spinner />
      </Page>
    );
  const ready = data.month === month;

  const marks = new Map(data.marks.map((m) => [`${m.studentId}:${m.day}`, m.status]));
  const statusOn = (studentId: string, d: string) => (ready ? marks.get(`${studentId}:${d}`) : undefined);
  const present = data.students.filter((s) => statusOn(s.id, day) === "present").length;
  const absent = data.students.filter((s) => statusOn(s.id, day) === "absent").length;
  const unmarked = data.students.filter((s) => !statusOn(s.id, day));
  const holidays = new Map(ready ? data.holidays.map((h) => [h.day, h.name]) : []);
  const holiday = holidays.get(day);
  const isHoliday = holiday !== undefined;

  const markHoliday = async (on: boolean) => {
    setSaveError("");
    try {
      await api.setHoliday(classId, day, holidayName ?? "", on);
      setHolidayName(null);
      load();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Couldn't save the holiday.");
    }
  };

  // Shows the change at once and saves it; if saving fails, the month is reloaded as it was.
  const save = async (changes: Change[]) => {
    if (!changes.length) return;
    const ids = new Set(changes.map((c) => c.studentId));
    setData(
      (d) =>
        d && {
          ...d,
          marks: [
            ...d.marks.filter((m) => !(m.day === day && ids.has(m.studentId))),
            ...changes.flatMap((c) => (c.status ? [{ studentId: c.studentId, day, status: c.status }] : [])),
          ],
        },
    );
    setSaveError("");
    setSaving((n) => n + 1);
    try {
      await api.saveAttendance(classId, day, changes);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Couldn't save. Please try again.");
      load();
    } finally {
      setSaving((n) => n - 1);
    }
  };

  // The register: every day of the month, with each student's marks and totals.
  const [y, mo] = month.split("-").map(Number);
  const monthDays = Array.from({ length: new Date(y, mo, 0).getDate() }, (_, i) => {
    const key = `${month}-${String(i + 1).padStart(2, "0")}`;
    const date = new Date(`${key}T12:00:00`);
    return { key, n: i + 1, weekday: date.toLocaleDateString(undefined, { weekday: "narrow" }), sunday: date.getDay() === 0, future: key > today };
  });
  const prevMonth = () => setDay(shiftDay(`${month}-01`, -1));
  const nextMonth = () => {
    const first = localDay(new Date(y, mo, 1, 12));
    setDay(first.slice(0, 7) === today.slice(0, 7) ? today : first);
  };

  return (
    <Page wide>
      <div className="no-print">
        <ClassHeader classId={classId} name={data.class.name} teacherName={data.class.teacherName ?? null} active="attendance">
          <div className="att-date" role="group" aria-label="Day">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDay(shiftDay(day, -1))} aria-label="Previous day">
              ‹
            </button>
            <input
              type="date"
              value={day}
              max={today}
              onChange={(e) => e.target.value && setDay(e.target.value > today ? today : e.target.value)}
              aria-label="Date"
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDay(shiftDay(day, 1))} disabled={day >= today} aria-label="Next day">
              ›
            </button>
            {day !== today && (
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setDay(today)}>
                Today
              </button>
            )}
          </div>
        </ClassHeader>

        <section className="card att-day">
          <div className="att-day-head">
            <div>
              <h2>{longDate(day)}</h2>
              {isHoliday ? (
                <p className="att-counts">
                  <span className="att-pill holiday">🎉 Holiday{holiday ? ` · ${holiday}` : ""}</span>
                </p>
              ) : (
                <p className="att-counts">
                  <span className="att-pill present">{present} present</span>
                  <span className="att-pill absent">{absent} absent</span>
                  <span className="att-pill">{ready ? unmarked.length : "…"} not marked</span>
                  <span className="small muted" aria-live="polite">
                    {saving ? "Saving…" : ready && present + absent > 0 ? "Saved" : ""}
                  </span>
                </p>
              )}
            </div>
            {ready &&
              (isHoliday ? (
                <button type="button" className="btn btn-ghost" onClick={() => void markHoliday(false)}>
                  Undo holiday
                </button>
              ) : (
                <div className="row-tools">
                  {holidayName === null && (
                    <button type="button" className="btn btn-ghost" onClick={() => setHolidayName("")}>
                      🎉 Holiday
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={unmarked.length === 0}
                    onClick={() => void save(unmarked.map((s) => ({ studentId: s.id, status: "present" })))}
                  >
                    {unmarked.length === data.students.length ? "Mark everyone present" : `Mark the other ${unmarked.length} present`}
                  </button>
                </div>
              ))}
          </div>
          {saveError && <p className="form-error">{saveError}</p>}

          {holidayName !== null && !isHoliday && (
            <form
              className="holiday-form"
              onSubmit={(e) => {
                e.preventDefault();
                void markHoliday(true);
              }}
            >
              <label className="field">
                <span>Make {longDate(day)} a holiday</span>
                <input
                  value={holidayName}
                  onChange={(e) => setHolidayName(e.target.value)}
                  placeholder="Name, like Diwali (optional)"
                  maxLength={60}
                  autoFocus
                />
              </label>
              {present + absent > 0 && (
                <p className="small muted">
                  This clears the {present + absent} {present + absent === 1 ? "mark" : "marks"} already made for this day.
                </p>
              )}
              <div className="row-tools">
                <button className="btn btn-primary">Mark as holiday</button>
                <button type="button" className="btn btn-ghost" onClick={() => setHolidayName(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}

          {isHoliday ? (
            <div className="holiday-banner">
              <span aria-hidden>🎉</span>
              <div>
                <strong>{holiday || "Holiday"}</strong>
                <p className="muted small">No attendance is taken on a holiday, and it doesn't count towards anyone's attendance.</p>
              </div>
            </div>
          ) : data.students.length === 0 ? (
            <p className="muted">
              No students in this class yet. <Link to={`/class/${classId}`}>Add students</Link> first.
            </p>
          ) : !ready ? (
            <Spinner />
          ) : (
            <ul className="att-list">
              {data.students.map((s) => {
                const status = statusOn(s.id, day);
                const pick = (want: AttendanceStatus) => void save([{ studentId: s.id, status: status === want ? null : want }]);
                return (
                  <li key={s.id} className={status ? `att-row ${status}` : "att-row"}>
                    <Link to={`/student/${s.id}`} className="student-cell">
                      <Avatar value={s.avatar} size="sm" />
                      <span>
                        {s.name}
                        <span className="small muted"> @{s.login}</span>
                      </span>
                    </Link>
                    <div className="att-toggle" role="group" aria-label={`${s.name} attendance`}>
                      <button
                        type="button"
                        className={status === "present" ? "att-btn present on" : "att-btn present"}
                        aria-pressed={status === "present"}
                        onClick={() => pick("present")}
                      >
                        ✓ Present
                      </button>
                      <button
                        type="button"
                        className={status === "absent" ? "att-btn absent on" : "att-btn absent"}
                        aria-pressed={status === "absent"}
                        onClick={() => pick("absent")}
                      >
                        ✕ Absent
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="card att-register">
        <div className="att-day-head">
          <div>
            <h2>Register · {monthName(month)}</h2>
            <p className="small muted">
              {data.class.name}. <strong className="att-p">P</strong> present, <strong className="att-a">A</strong> absent, <strong className="att-h">H</strong>{" "}
              holiday, blank not marked. Tap a date to mark that day.
            </p>
          </div>
          <div className="row-tools no-print">
            <button type="button" className="btn btn-ghost btn-sm" onClick={prevMonth} aria-label="Previous month">
              ‹ Month
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={nextMonth} disabled={month >= today.slice(0, 7)} aria-label="Next month">
              Month ›
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => window.print()}>
              Print register
            </button>
          </div>
        </div>
        {!ready ? (
          <Spinner />
        ) : (
          <div className="table-wrap" ref={register}>
            <table className="table register">
              <thead>
                <tr>
                  <th className="reg-name">Student</th>
                  {monthDays.map((d) => (
                    <th
                      key={d.key}
                      className={`reg-day${d.sunday ? " sun" : ""}${holidays.has(d.key) ? " hol" : ""}${d.key === day ? " picked" : ""}`}
                      title={holidays.get(d.key) || undefined}
                    >
                      {d.future ? (
                        <span className="reg-date">
                          {d.n}
                          <small>{d.weekday}</small>
                        </span>
                      ) : (
                        <button type="button" className="reg-date" onClick={() => setDay(d.key)} aria-label={longDate(d.key)}>
                          {d.n}
                          <small>{d.weekday}</small>
                        </button>
                      )}
                    </th>
                  ))}
                  <th className="reg-total">P</th>
                  <th className="reg-total">A</th>
                  <th className="reg-total">%</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => {
                  let p = 0;
                  let a = 0;
                  return (
                    <tr key={s.id}>
                      <th className="reg-name" scope="row">
                        {s.name}
                      </th>
                      {monthDays.map((d) => {
                        const st = statusOn(s.id, d.key);
                        if (st === "present") p++;
                        if (st === "absent") a++;
                        if (holidays.has(d.key))
                          return (
                            <td key={d.key} className={`reg-cell hol${d.key === day ? " picked" : ""}`}>
                              H
                            </td>
                          );
                        return (
                          <td key={d.key} className={`reg-cell${d.sunday ? " sun" : ""}${d.key === day ? " picked" : ""}${st ? ` ${st}` : ""}`}>
                            {st === "present" ? "P" : st === "absent" ? "A" : ""}
                          </td>
                        );
                      })}
                      <td className="reg-total">{p}</td>
                      <td className="reg-total">{a}</td>
                      <td className="reg-total">{p + a ? `${Math.round((p / (p + a)) * 100)}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th className="reg-name" scope="row">
                    Present
                  </th>
                  {monthDays.map((d) => {
                    const n = data.students.filter((s) => statusOn(s.id, d.key) === "present").length;
                    const any = data.students.some((s) => statusOn(s.id, d.key));
                    return (
                      <td key={d.key} className={`reg-cell${d.sunday ? " sun" : ""}${holidays.has(d.key) ? " hol" : ""}${d.key === day ? " picked" : ""}`}>
                        {holidays.has(d.key) ? "H" : any ? n : ""}
                      </td>
                    );
                  })}
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </Page>
  );
}
