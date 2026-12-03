// The student's home: Tara says hello, big tiles for everything to do, what's next, progress
// rings, units and badges.
import { useEffect, useState, type CSSProperties } from "react";

import { Link } from "../router";
import { speak, stopSpeaking } from "../speech";
import { SET_SIZE } from "../lessons";
import { useApp } from "../state";
import { KINDS, localDay, studentStats, unitProgress, XP_PER_LEVEL } from "../stats";
import { Avatar } from "./Avatar";
import { Tara } from "./Tara";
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

  const first = user.name.split(" ")[0];
  const hello = `${greeting()}, ${first}! What do you want to do today?`;
  const [talking, setTalking] = useState(false);
  useEffect(() => stopSpeaking, []);
  const sayHello = () => {
    setTalking(true);
    void speak(hello).finally(() => setTalking(false));
  };
  // Lessons plays the next 8 activities not done yet (lessons.ts), never finished ones again.
  const left = s.total - s.done;
  const setSize = Math.min(SET_SIZE, left);
  const tiles = [
    { to: "/lessons", name: "Lessons", emoji: "📖", tone: "orange" },
    { to: "/studio/talk", name: "Talk to Tara", emoji: "💬", tone: "blue" },
    { to: "/maths", name: "Maths games", emoji: "🎈", tone: "green" },
    { to: "/studio/draw", name: "Drawing", emoji: "🖍️", tone: "purple" },
    { to: "/studio/games/book", name: "Stories", emoji: "📚", tone: "pink" },
    { to: "/studio/games/puzzle", name: "Puzzles", emoji: "🧩", tone: "yellow" },
    { to: "/studio/typing", name: "Typing", emoji: "⌨️", tone: "teal" },
    { to: "/studio/games", name: "Word games", emoji: "🎲", tone: "red" },
  ];

  return (
    <Page>
      <section className="kid-hero">
        <button type="button" className={talking ? "tara-talk talking" : "tara-talk"} onClick={sayHello} aria-label="Hear Tara say hello">
          <Tara size={168} full />
          <span className="tara-talk-mic" aria-hidden>
            🔊
          </span>
        </button>
        <div className="kid-hero-text">
          <p className="bubble">{hello}</p>
          <p className="tap-hint">Tap Tara to hear her!</p>
          <div className="hero-chips">
            <span className="hero-chip sun">
              ⭐ <CountUp value={s.stars} /> stars
            </span>
            <span className="hero-chip red">
              🔥 <CountUp value={s.streak} /> day streak
            </span>
            <span className="hero-chip purple">🚀 Level {s.level}</span>
          </div>
        </div>
        <span className="kid-hero-me">
          <Avatar value={user.avatar} size="lg" />
          <span className="small">{user.className}</span>
        </span>
      </section>

      <h2 className="kid-title">What do you want to do?</h2>
      <section className="play-grid">
        {tiles.map((t) => (
          <Link key={t.name} to={t.to} className={`play-tile tone-${t.tone}`}>
            <strong>{t.name}</strong>
            <span className="play-emoji" aria-hidden>
              {t.emoji}
            </span>
          </Link>
        ))}
      </section>

      {next && left > 0 && (
        <section className="up-next card">
          <div>
            <p className="eyebrow">
              {s.done === 0 ? "Start here" : "Up next"} · {setSize} {setSize === 1 ? "lesson" : "lessons"} ready
            </p>
            <h2>
              <span aria-hidden>{KINDS[next.activity.kind].emoji}</span> {next.activity.title}
            </h2>
            <p className="muted">
              Unit {next.unit.unitNo} · Week {next.week.weekNo} · Period {next.period.periodNo}
              {next.period.lab && " · 🎧 Lab day"}
            </p>
          </div>
          <Link to="/lessons" className="btn btn-primary btn-lg">
            Start {setSize} {setSize === 1 ? "lesson" : "lessons"} →
          </Link>
        </section>
      )}

      <h2 className="kid-title">My progress</h2>
      <section className="card my-progress">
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
        <div className="progress-side">
          <p className="label">This week</p>
          <div className="week-dots" aria-label="Days you practised this week">
            {week.map((d) => (
              <span key={d.key} className={`day ${practised.has(d.key) ? "on" : ""} ${d.today ? "today" : ""}`} title={d.key}>
                {d.label}
              </span>
            ))}
          </div>
          <p className="label">Level {s.level}</p>
          <Bar value={s.levelProgress} tone="sun" label={`${Math.round(s.levelProgress * XP_PER_LEVEL)} of ${XP_PER_LEVEL} points to the next level`} />
        </div>
      </section>

      <h2 className="kid-title">My lessons</h2>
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

      <h2 className="kid-title">My badges</h2>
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
