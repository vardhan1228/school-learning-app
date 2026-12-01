// The student's home: hello with activity rings, stars and streak, what's next, units and badges.
import type { CSSProperties } from "react";

import { Link } from "../router";
import { useApp } from "../state";
import { KINDS, localDay, studentStats, unitProgress, XP_PER_LEVEL } from "../stats";
import { Bar, CountUp, Page, Rings } from "./ui";

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function StudentHome() {
  const { user, course, progress, days, studio } = useApp();
  const s = studentStats(course, progress, days, studio);
  const practised = new Set(days);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { key: localDay(d), label: d.toLocaleDateString(undefined, { weekday: "narrow" }), today: i === 6 };
  });
  const next = s.next;
  const daysThisWeek = week.filter((d) => practised.has(d.key)).length;
  const maxStars = s.total * 3;

  return (
    <Page>
      <section className="hello card">
        <span className="avatar avatar-lg" aria-hidden>
          {user.avatar}
        </span>
        <div className="hello-text">
          <h1>
            {greeting()}, {user.name.split(" ")[0]}!
          </h1>
          <p className="muted">
            You're in <strong>{user.className}</strong>
          </p>
          <div className="week-dots" aria-label="Days you practised this week">
            {week.map((d) => (
              <span key={d.key} className={`day ${practised.has(d.key) ? "on" : ""} ${d.today ? "today" : ""}`} title={d.key}>
                {d.label}
              </span>
            ))}
          </div>
        </div>
        <div className="ring-box">
          <Rings
            rings={[
              { value: s.total ? s.done / s.total : 0, color: "var(--primary)", label: `${s.done} of ${s.total} activities done` },
              { value: maxStars ? s.stars / maxStars : 0, color: "var(--sun)", label: `${s.stars} of ${maxStars} stars` },
              { value: daysThisWeek / 7, color: "var(--accent)", label: `${daysThisWeek} of 7 days practised this week` },
            ]}
          />
          <ul className="ring-legend">
            <li style={{ "--ring": "var(--primary)" } as CSSProperties}>
              <strong>
                {s.done}/{s.total}
              </strong>{" "}
              activities
            </li>
            <li style={{ "--ring": "var(--sun)" } as CSSProperties}>
              <strong>
                {s.stars}/{maxStars}
              </strong>{" "}
              stars
            </li>
            <li style={{ "--ring": "var(--accent)" } as CSSProperties}>
              <strong>{daysThisWeek}/7</strong> days this week
            </li>
          </ul>
        </div>
      </section>

      <section className="stat-row">
        <div className="stat card">
          <span className="stat-emoji" aria-hidden>
            ⭐
          </span>
          <strong>
            <CountUp value={s.stars} />
          </strong>
          <span className="muted">stars</span>
        </div>
        <div className="stat card">
          <span className="stat-emoji" aria-hidden>
            🔥
          </span>
          <strong>
            <CountUp value={s.streak} />
          </strong>
          <span className="muted">day streak</span>
        </div>
        <div className="stat card">
          <span className="stat-emoji" aria-hidden>
            🚀
          </span>
          <strong>Level {s.level}</strong>
          <Bar value={s.levelProgress} tone="sun" label={`${Math.round(s.levelProgress * XP_PER_LEVEL)} of ${XP_PER_LEVEL} points to the next level`} />
        </div>
        <div className="stat card">
          <span className="stat-emoji" aria-hidden>
            ✅
          </span>
          <strong>
            <CountUp value={s.done} />/{s.total}
          </strong>
          <span className="muted">activities</span>
        </div>
      </section>

      {next && (
        <section className="up-next card">
          <div>
            <p className="eyebrow">{s.done === 0 ? "Start here" : s.done === s.total ? "Go for 3 stars" : "Up next"}</p>
            <h2>
              <span aria-hidden>{KINDS[next.activity.kind].emoji}</span> {next.activity.title}
            </h2>
            <p className="muted">
              Unit {next.unit.unitNo} · Week {next.week.weekNo} · Period {next.period.periodNo}
              {next.period.lab && " · 🎧 Lab day"}
            </p>
          </div>
          <Link to={`/activity/${next.activity.id}`} className="btn btn-primary btn-lg">
            Let's go! →
          </Link>
        </section>
      )}

      <h2 className="section-title">✨ AI Studio</h2>
      <section className="studio-strip">
        <Link to="/studio/talk" className="studio-tile card tool-talk">
          <span aria-hidden>💬</span>
          <strong>Talk with Tara</strong>
        </Link>
        <Link to="/studio/typing" className="studio-tile card tool-typing">
          <span aria-hidden>⌨️</span>
          <strong>Sentence Typing</strong>
        </Link>
        <Link to="/studio/draw" className="studio-tile card tool-draw">
          <span aria-hidden>🎨</span>
          <strong>Draw & Guess</strong>
        </Link>
        <Link to="/studio/games" className="studio-tile card tool-games">
          <span aria-hidden>🎲</span>
          <strong>AI Games</strong>
        </Link>
      </section>

      <Link to="/maths" className="card maths-banner">
        <span className="maths-banner-emoji" aria-hidden>
          🔢
        </span>
        <span className="maths-banner-text">
          <span className="ai-tag">✨ AI games</span>
          <strong>Maths & Typing Games</strong>
          <span className="muted small">Balloon Pop, Beat the Clock, Maths Race and Word Rain</span>
        </span>
        <span className="maths-banner-icons" aria-hidden>
          🎈⏱️🏎️🌧️
        </span>
      </Link>

      <h2 className="section-title">My lessons</h2>
      <section className="unit-grid">
        {course.units.map((unit) => {
          const up = unitProgress(unit, progress);
          return (
            <Link key={unit.id} to={`/unit/${unit.id}`} className="unit-card card">
              <span className="unit-emoji" aria-hidden>
                {unit.emoji}
              </span>
              <p className="eyebrow">
                Unit {unit.unitNo} · {unit.covers}
              </p>
              <h3>{unit.title}</h3>
              <p className="muted">{unit.summary}</p>
              <Bar value={up.fraction} label={`${up.finished} of ${up.total} activities done`} />
              <p className="small muted">
                {up.finished} of {up.total} activities done
              </p>
            </Link>
          );
        })}
      </section>

      <h2 className="section-title">My badges</h2>
      <section className="badge-grid">
        {s.badges.map((b) => (
          <div key={b.id} className={b.earned ? "badge earned" : "badge"} title={b.how}>
            <span className="badge-emoji" aria-hidden>
              {b.earned ? b.emoji : "🔒"}
            </span>
            <strong>{b.name}</strong>
            <span className="small muted">{b.how}</span>
          </div>
        ))}
      </section>
    </Page>
  );
}
