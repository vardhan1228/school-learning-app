import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import { Link } from "../../router";
import type { AttendanceMonth } from "../../types";
import { Avatar } from "../Avatar";
import { Icon, Spinner } from "../ui";

// Today's attendance for one class as a row of faces, like a class photo. The arrow scrolls along
// when there are more faces than fit.
export function ClassRoll({ classId }: { classId: string }) {
  const [month, setMonth] = useState<AttendanceMonth | null>(null);
  const [more, setMore] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  const today = new Date().toLocaleDateString("en-CA");
  useEffect(() => {
    api.attendance(classId, today.slice(0, 7)).then(setMonth, () => setMonth(null));
  }, [classId, today]);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const resize = new ResizeObserver(check);
    resize.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      resize.disconnect();
    };
  }, [month]);
  const next = () => {
    const el = row.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollBy({ left: el.clientWidth * 0.8, behavior: still ? "auto" : "smooth" });
  };
  const status = new Map(month?.marks.filter((m) => m.day === today).map((m) => [m.studentId, m.status]));
  return (
    <section className="card class-roll">
      <header className="class-roll-head">
        <h2>
          <Icon name="classes" /> Class attendance
        </h2>
        <Link to={`/class/${classId}/attendance`} className="roll-link">
          View attendance <Icon name="arrow" />
        </Link>
      </header>
      {!month ? (
        <Spinner />
      ) : (
        <div className="roll-wrap">
          <ul className="roll" ref={row}>
            {month.students.map((st) => {
              const s = status.get(st.id);
              return (
                <li key={st.id}>
                  <Link to={`/student/${st.id}`}>
                    <Avatar value={st.avatar} size="lg" />
                    <strong>{st.name.split(" ")[0]}</strong>
                    <span className={s === "present" ? "tag good" : s === "absent" ? "tag bad" : "tag"}>{s === "present" ? "Present" : s === "absent" ? "Absent" : "Not marked"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {more && (
            <button type="button" className="roll-next" onClick={next} aria-label="More students">
              <Icon name="arrow" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
