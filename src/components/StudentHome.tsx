// The student's home, the Learn tab: Tara says hello, today's lessons, big tiles for everything to
// do, progress, units and badges. Motion is in styles.css ("Learn page"): the cards settle in one
// after another, numbers count up and bars fill as the page opens, and a badge won since the last
// visit gets a party.
import { useEffect, useState } from "react";

import { SET_SIZE, unfinished } from "../lessons";
import { Link } from "../router";
import { speak, stopSpeaking } from "../speech";
import { useApp } from "../state";
import { KIND_TONE, KINDS, localDay, studentStats, unitProgress, XP_PER_LEVEL, type Badge } from "../stats";
import { Avatar } from "./Avatar";
import { Tara } from "./Tara";
import { CountUp, Page, PartyPop, Ring } from "./ui";

// Locked badges shown before "See all badges": the next few to win.
const AIMS = 4;
// Each unit card's colour, in turn.
const UNIT_TONES = ["blue", "pink", "green", "orange"];

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// The badges this child has already seen won, kept per browser; null the very first time (the
// badges won before then get no party).
const seenKey = (userId: string) => `vinspark-badges-seen:${userId}`;
function readSeen(userId: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(seenKey(userId));
    return raw === null ? null : new Set(JSON.parse(raw) as string[]);
  } catch {
    return null;
  }
}
function writeSeen(userId: string, ids: string[]): void {
  try {
    localStorage.setItem(seenKey(userId), JSON.stringify(ids));
  } catch {
    // Private mode: no party next time, nothing worse.
  }
}

// A bar that fills from empty as the page opens (styles.css: .learn-fill).
function Fill({ value, label, shimmer }: { value: number; label: string; shimmer?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <span className={shimmer ? "learn-fill shimmer" : "learn-fill"} role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span style={{ width: `${v * 100}%` }} />
    </span>
  );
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
  const maxStars = s.total * 3;
  // Today's lessons: the next ones not done yet, as the Lessons tile will play them (lessons.ts).
  const set = unfinished(course, progress).slice(0, SET_SIZE);
  const now = set[0];

  const first = user.name.split(" ")[0];
  const hello = `${greeting()}, ${first}! What do you want to do today?`;
  const [talking, setTalking] = useState(false);
  const [allBadges, setAllBadges] = useState(false);
  const [party, setParty] = useState<Badge | null>(null);
  // A badge won since this child last opened the page gets a party.
  useEffect(() => {
    const won = s.badges.filter((b) => b.earned);
    const seen = readSeen(user.id);
    writeSeen(
      user.id,
      won.map((b) => b.id),
    );
    const fresh = seen && won.find((b) => !seen.has(b.id));
    if (fresh) setParty(fresh);
    // Only when the page opens.
  }, []);
  const sayHello = () => {
    setTalking(true);
    void speak(hello).finally(() => setTalking(false));
  };
  // Tara says hello by herself as soon as the page opens (the user asked on 2026-12-04: a child
  // won't always tap her). Browsers only let a page make sound after a tap: coming from the Learn
  // tab that has happened, but on a page opened straight from a link she waits for the first tap.
  useEffect(() => {
    const events = ["pointerdown", "keydown"];
    const first = () => {
      off();
      sayHello();
    };
    const off = () => events.forEach((type) => document.removeEventListener(type, first, true));
    if (navigator.userActivation?.hasBeenActive ?? true) sayHello();
    else events.forEach((type) => document.addEventListener(type, first, true));
    return () => {
      off();
      stopSpeaking();
    };
    // Only when the page opens.
  }, []);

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
  const won = s.badges.filter((b) => b.earned);
  const locked = s.badges.filter((b) => !b.earned);
  const points = Math.round(s.levelProgress * XP_PER_LEVEL);

  return (
    <Page>
      {party && <PartyPop emoji={party.emoji} title="New badge!" message={`${party.name}: ${party.how}.`} onDone={() => setParty(null)} />}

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
        </div>
        <span className="kid-hero-me">
          <Avatar value={user.avatar} size="lg" />
          <span className="small">{user.className}</span>
        </span>
      </section>

      {now ? (
        <section className="learn-mission" aria-labelledby="mission-title">
          <span className="learn-sparkles" aria-hidden>
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className={`learn-mission-icon tone-${KIND_TONE[now.activity.kind]}`} aria-hidden>
            {KINDS[now.activity.kind].emoji}
          </span>
          <div className="learn-mission-text">
            <p className="learn-mission-eyebrow">
              {s.done === 0 ? "Start here" : "Today's lessons"} · {set.length} {set.length === 1 ? "lesson" : "lessons"} ready
            </p>
            <h2 id="mission-title">{now.activity.title}</h2>
            <p className="learn-mission-where">
              Unit {now.unit.unitNo} · Week {now.week.weekNo} · {KINDS[now.activity.kind].label}
            </p>
            <ol className="learn-set" aria-label={`The ${set.length} lessons: ${set.map((l) => l.activity.title).join(", ")}`}>
              {set.map((l, i) => (
                <li key={l.activity.id} className={`tone-${KIND_TONE[l.activity.kind]}${i === 0 ? " now" : ""}`} style={{ animationDelay: `${260 + i * 45}ms` }} title={l.activity.title}>
                  <span aria-hidden>{KINDS[l.activity.kind].emoji}</span>
                </li>
              ))}
            </ol>
          </div>
          <Link to="/lessons" className="learn-go">
            <span>
              Start {set.length} {set.length === 1 ? "lesson" : "lessons"}
            </span>
            <span aria-hidden>→</span>
          </Link>
        </section>
      ) : (
        <section className="learn-mission done" aria-labelledby="mission-title">
          <span className="learn-mission-icon tone-yellow" aria-hidden>
            🎓
          </span>
          <div className="learn-mission-text">
            <p className="learn-mission-eyebrow">Every lesson finished</p>
            <h2 id="mission-title">You did them all, {first}!</h2>
            <p className="learn-mission-where">Go for 3 stars on your lesson path, or play a game.</p>
          </div>
          <Link to={`/unit/${course.units.at(-1)?.id ?? ""}`} className="learn-go">
            <span>My lesson path</span>
            <span aria-hidden>→</span>
          </Link>
        </section>
      )}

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

      <h2 className="kid-title">My progress</h2>
      <section className="learn-stats">
        <div className="learn-stat tone-yellow">
          <span className="learn-stat-icon" aria-hidden>
            <span className="spin">⭐</span>
          </span>
          <p className="learn-stat-num">
            <CountUp value={s.stars} />
            <small>stars</small>
          </p>
          <Fill value={maxStars ? s.stars / maxStars : 0} label={`${s.stars} of ${maxStars} stars`} />
          <p className="learn-stat-note">
            {s.stars} of {maxStars}
          </p>
        </div>
        <div className="learn-stat tone-red">
          <span className="learn-stat-icon" aria-hidden>
            <span className={s.streak > 0 ? "flame" : ""}>🔥</span>
          </span>
          <p className="learn-stat-num">
            <CountUp value={s.streak} />
            <small>{s.streak === 1 ? "day streak" : "days streak"}</small>
          </p>
          <div className="learn-days" aria-label={`Practised ${week.filter((d) => practised.has(d.key)).length} of the last 7 days`}>
            {week.map((d, i) => (
              <span key={d.key} className={`${practised.has(d.key) ? "on" : ""}${d.today ? " today" : ""}`} style={{ animationDelay: `${300 + i * 40}ms` }} title={d.key}>
                {d.label}
              </span>
            ))}
          </div>
        </div>
        <div className="learn-stat tone-green">
          <span className="learn-stat-icon" aria-hidden>
            ✅
          </span>
          <p className="learn-stat-num">
            <CountUp value={s.done} />
            <small>of {s.total} done</small>
          </p>
          <Fill value={s.total ? s.done / s.total : 0} label={`${s.done} of ${s.total} activities done`} />
          <p className="learn-stat-note">{s.total - s.done} activities to go</p>
        </div>
        <div className="learn-stat tone-purple">
          <span className="learn-stat-icon" aria-hidden>
            🚀
          </span>
          <p className="learn-stat-num">
            <small>Level</small>
            <CountUp value={s.level} />
          </p>
          <Fill value={s.levelProgress} label={`${points} of ${XP_PER_LEVEL} points to level ${s.level + 1}`} shimmer />
          <p className="learn-stat-note">
            {XP_PER_LEVEL - points} points to Level {s.level + 1}
          </p>
        </div>
      </section>

      <h2 className="kid-title">My lessons</h2>
      <section className="learn-units">
        {course.units.map((unit, i) => {
          const up = unitProgress(unit, progress);
          const here = now?.unit.id === unit.id;
          const all = up.total > 0 && up.finished === up.total;
          return (
            <Link key={unit.id} to={`/unit/${unit.id}`} className={`learn-unit tone-${UNIT_TONES[i % UNIT_TONES.length]}${here ? " here" : ""}`}>
              {here && <span className="learn-unit-here">You are here</span>}
              <span className="learn-unit-emoji" aria-hidden>
                {unit.emoji}
              </span>
              <span className="learn-unit-text">
                <span className="eyebrow">
                  Unit {unit.unitNo} · {unit.covers}
                </span>
                <strong>{unit.title}</strong>
                <span className="learn-unit-weeks">
                  {unit.weeks.map((w) => {
                    const items = w.periods.flatMap((p) => p.activities);
                    const n = items.filter((a) => (progress.get(a.id)?.stars ?? 0) > 0).length;
                    return (
                      <span key={w.id} className={n === items.length ? "won" : n > 0 ? "going" : ""}>
                        Week {w.weekNo} {n === items.length ? "✓" : `${n}/${items.length}`}
                      </span>
                    );
                  })}
                </span>
              </span>
              <Ring value={up.fraction} label={`${up.finished} of ${up.total} activities done`} small />
              <span className="learn-unit-go">{all ? "Done 🎓" : here ? "Continue →" : up.finished > 0 ? "Keep going →" : "Open →"}</span>
            </Link>
          );
        })}
      </section>

      <h2 className="kid-title">My badges</h2>
      <section className="learn-badges">
        <div className="learn-badges-head">
          <p>
            <strong>{won.length}</strong> of {s.badges.length} badges won
          </p>
          <Fill value={s.badges.length ? won.length / s.badges.length : 0} label={`${won.length} of ${s.badges.length} badges won`} />
        </div>
        <div className="learn-badge-grid">
          {won.map((b, i) => (
            <div key={b.id} className="learn-badge won" title={b.how} style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
              <span className="learn-badge-emoji" aria-hidden>
                {b.emoji}
              </span>
              <strong>{b.name}</strong>
              <span className="small muted">{b.how}</span>
            </div>
          ))}
          {(allBadges ? locked : locked.slice(0, AIMS)).map((b, i) => (
            <div key={b.id} className="learn-badge" title={b.how} style={{ animationDelay: `${Math.min(won.length + i, 10) * 40}ms` }}>
              <span className="learn-badge-emoji" aria-hidden>
                {b.emoji}
              </span>
              <span className="learn-badge-lock" aria-hidden>
                🔒
              </span>
              <strong>{b.name}</strong>
              <span className="small muted">{b.how}</span>
            </div>
          ))}
        </div>
        {locked.length > AIMS && (
          <button type="button" className="btn btn-soft learn-badges-more" onClick={() => setAllBadges((v) => !v)} aria-expanded={allBadges}>
            {allBadges ? "Show fewer badges" : `See all ${s.badges.length} badges`}
          </button>
        )}
      </section>
    </Page>
  );
}
