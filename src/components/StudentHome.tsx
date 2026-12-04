// The student's home, the Learn tab, across the whole screen (redesigned 2026-12-04; the user asked
// for a new look that uses the left and right sides too): the child's own card with their photo,
// level and progress on the left; Tara's hello with today's lessons and a grid of play tiles of
// different sizes in the middle; their units and badges on the right. On phones it's one column.
// The pictures are the app's 3D pictures (pictures.ts). Cards settle in one after another, numbers
// count up and bars fill as the page opens, and a badge won since the last visit gets a party.
import { useEffect, useState } from "react";

import { SET_SIZE, unfinished } from "../lessons";
import { Link } from "../router";
import { speak, stopSpeaking } from "../speech";
import { useApp } from "../state";
import { myGrade } from "../maths";
import { isLittle } from "../phonics";
import { PICS, unitPicture, type Pic } from "../pictures";
import { KIND_TONE, KINDS, localDay, studentStats, unitProgress, XP_PER_LEVEL, type Badge } from "../stats";
import { Avatar } from "./Avatar";
import { Tara } from "./Tara";
import { CountUp, Page, PartyPop } from "./ui";

// Locked badges shown before "See all badges": the next few to win.
const AIMS = 5;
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
    <span
      className={shimmer ? "learn-fill shimmer" : "learn-fill"}
      role="progressbar"
      aria-valuenow={Math.round(v * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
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

  const little = isLittle(myGrade(user.className));
  // The play tiles, in a grid of different sizes: Lessons big, a few wide, the rest square. The
  // sizes add up to whole rows of 4 (and of 2 on phones).
  const tiles: { to: string; name: string; note: string; pic: Pic; tone: string; size?: "big" | "wide" }[] = [
    { to: "/lessons", name: "Lessons", note: now ? `${set.length} ready for you` : "All done!", pic: "book", tone: "orange", size: "big" },
    { to: "/studio/talk", name: "Talk to Tara", note: "Chat in English", pic: "roleplay", tone: "blue", size: "wide" },
    { to: "/maths", name: "Maths games", note: "Sums and listening", pic: "maths", tone: "green" },
    { to: "/studio/draw", name: "Drawing", note: "Tara guesses it", pic: "draw", tone: "purple" },
    ...(little ? [{ to: "/studio/phonics", name: "Phonics", note: "ABC and 123", pic: "words" as Pic, tone: "teal", size: "wide" as const }] : []),
    { to: "/studio/games/book", name: "Stories", note: "Picture books", pic: "stories", tone: "pink" },
    { to: "/studio/games/puzzle", name: "Puzzles", note: "Picture puzzles", pic: "quiz", tone: "yellow" },
    { to: "/studio/typing", name: "Typing", note: "Fast fingers", pic: "typing", tone: "teal", ...(little ? { size: "wide" as const } : {}) },
    { to: "/studio/games", name: "Word games", note: "Play with Tara", pic: "dice", tone: "red", ...(little ? { size: "wide" as const } : {}) },
  ];
  const won = s.badges.filter((b) => b.earned);
  const locked = s.badges.filter((b) => !b.earned);
  const points = Math.round(s.levelProgress * XP_PER_LEVEL);
  const daysOn = week.filter((d) => practised.has(d.key)).length;

  return (
    <Page full>
      {party && <PartyPop emoji={party.emoji} title="New badge!" message={`${party.name}: ${party.how}.`} onDone={() => setParty(null)} />}

      <div className="home">
        {/* Tara's hello and today's lessons */}
        <section className="home-hero" aria-labelledby="mission-title">
          <span className="home-hero-glow" aria-hidden />
          <button type="button" className={talking ? "home-hello talking" : "home-hello"} onClick={sayHello} aria-label={`Hear Tara: ${hello}`}>
            <span className="home-tara" aria-hidden>
              <Tara size={58} />
            </span>
            <span className="home-bubble">{hello}</span>
            <span className="home-speaker" aria-hidden>
              🔊
            </span>
          </button>
          {now ? (
            <>
              <div className="home-next">
                <span className={`home-next-pic tone-${KIND_TONE[now.activity.kind]}`} aria-hidden>
                  <img src={PICS[now.activity.kind]} alt="" width={256} height={256} />
                </span>
                <div className="home-next-text">
                  <p className="home-eyebrow">
                    {s.done === 0 ? "Start here" : "Today's lessons"} · {set.length} {set.length === 1 ? "lesson" : "lessons"} ready
                  </p>
                  <h2 id="mission-title">{now.activity.title}</h2>
                  <p className="home-where">
                    Unit {now.unit.unitNo} · Week {now.week.weekNo} · {KINDS[now.activity.kind].label}
                  </p>
                </div>
                <Link to="/lessons" className="home-go">
                  Start {set.length} {set.length === 1 ? "lesson" : "lessons"} <span aria-hidden>→</span>
                </Link>
              </div>
              {set.length > 1 && (
                <ol className="home-track" aria-label={`The ${set.length} lessons: ${set.map((l) => l.activity.title).join(", ")}`}>
                  {set.map((l, i) => (
                    <li key={l.activity.id} className={i === 0 ? "now" : ""} style={{ animationDelay: `${240 + i * 45}ms` }} title={l.activity.title}>
                      <span className={`home-track-dot tone-${KIND_TONE[l.activity.kind]}`}>
                        <img src={PICS[l.activity.kind]} alt="" width={256} height={256} />
                      </span>
                      <small>{i === 0 ? "Now" : i + 1}</small>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <div className="home-next">
              <span className="home-next-pic tone-yellow" aria-hidden>
                <img src={PICS.graduate} alt="" width={256} height={256} />
              </span>
              <div className="home-next-text">
                <p className="home-eyebrow">Every lesson finished</p>
                <h2 id="mission-title">You did them all, {first}!</h2>
                <p className="home-where">Go for 3 stars on your lesson path, or play a game.</p>
              </div>
              <Link to={`/unit/${course.units.at(-1)?.id ?? ""}`} className="home-go">
                My lesson path <span aria-hidden>→</span>
              </Link>
            </div>
          )}
        </section>

        {/* The child's own card: photo, level and progress */}
        <aside className="home-me" aria-label="My progress">
          <div className="home-me-top">
            <span className="home-photo">
              <Avatar value={user.avatar} size="xl" />
            </span>
            <div>
              <h1>{user.name}</h1>
              {user.className && <span className="home-chip">{user.className}</span>}
            </div>
          </div>
          <div className="home-level">
            <img src={PICS.rocket} alt="" width={256} height={256} />
            <div>
              <p>
                Level <CountUp value={s.level} />
              </p>
              <Fill value={s.levelProgress} label={`${points} of ${XP_PER_LEVEL} points to level ${s.level + 1}`} shimmer />
              <span>
                {XP_PER_LEVEL - points} points to Level {s.level + 1}
              </span>
            </div>
          </div>
          <ul className="home-stats">
            <li className="tone-yellow">
              <img src={PICS.star} alt="" width={256} height={256} />
              <div>
                <p>
                  <CountUp value={s.stars} /> <small>stars</small>
                </p>
                <Fill value={maxStars ? s.stars / maxStars : 0} label={`${s.stars} of ${maxStars} stars`} />
              </div>
            </li>
            <li className="tone-red">
              <img src={PICS.flame} alt="" width={256} height={256} />
              <div>
                <p>
                  <CountUp value={s.streak} /> <small>{s.streak === 1 ? "day streak" : "days streak"}</small>
                </p>
                <div className="home-days" aria-label={`Practised ${daysOn} of the last 7 days`}>
                  {week.map((d, i) => (
                    <span
                      key={d.key}
                      className={`${practised.has(d.key) ? "on" : ""}${d.today ? " today" : ""}`}
                      style={{ animationDelay: `${300 + i * 40}ms` }}
                      title={d.key}
                    >
                      {d.label}
                    </span>
                  ))}
                </div>
              </div>
            </li>
            <li className="tone-green">
              <img src={PICS.checklist} alt="" width={256} height={256} />
              <div>
                <p>
                  <CountUp value={s.done} /> <small>of {s.total} done</small>
                </p>
                <Fill value={s.total ? s.done / s.total : 0} label={`${s.done} of ${s.total} activities done`} />
              </div>
            </li>
          </ul>
        </aside>

        {/* Everything to play, in tiles of different sizes */}
        <section className="home-play" aria-label="What do you want to do?">
          {tiles.map((t, i) => (
            <Link key={t.name} to={t.to} className={`home-tile tone-${t.tone}${t.size ? ` ${t.size}` : ""}`} style={{ animationDelay: `${120 + i * 45}ms` }}>
              <img src={PICS[t.pic]} alt="" width={256} height={256} />
              <span className="home-tile-text">
                <strong>{t.name}</strong>
                <span>{t.note}</span>
              </span>
            </Link>
          ))}
        </section>

        {/* Units and badges */}
        <aside className="home-side">
          <section className="home-panel" aria-labelledby="units-title">
            <h2 id="units-title">My lessons</h2>
            <div className="home-units">
              {course.units.map((unit, i) => {
                const up = unitProgress(unit, progress);
                const here = now?.unit.id === unit.id;
                const all = up.total > 0 && up.finished === up.total;
                const pic = unitPicture(unit.unitNo);
                return (
                  <Link key={unit.id} to={`/unit/${unit.id}`} className={`home-unit tone-${UNIT_TONES[i % UNIT_TONES.length]}${here ? " here" : ""}`}>
                    <span className="home-unit-pic" aria-hidden>
                      {pic ? <img src={pic} alt="" width={256} height={256} /> : unit.emoji}
                    </span>
                    <span className="home-unit-text">
                      <span className="home-unit-eyebrow">
                        Unit {unit.unitNo} · {unit.covers}
                        {here && <b>You are here</b>}
                      </span>
                      <strong>{unit.title}</strong>
                      <Fill value={up.fraction} label={`${up.finished} of ${up.total} activities done`} />
                      <span className="home-unit-foot">
                        <span>
                          {up.finished} of {up.total} done
                        </span>
                        <span className="home-unit-go">{all ? "Done" : here ? "Continue →" : up.finished > 0 ? "Keep going →" : "Open →"}</span>
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="home-panel" aria-labelledby="badges-title">
            <div className="home-panel-head">
              <h2 id="badges-title">My badges</h2>
              <span className="home-chip">
                {won.length} of {s.badges.length}
              </span>
            </div>
            <div className="home-badges">
              {[...won, ...(allBadges ? locked : locked.slice(0, AIMS))].map((b, i) => (
                <div
                  key={b.id}
                  className={b.earned ? "home-badge won" : "home-badge"}
                  title={`${b.name}: ${b.how}`}
                  style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
                >
                  <span className="home-medal" aria-hidden>
                    {b.emoji}
                    {!b.earned && <i>🔒</i>}
                  </span>
                  <strong>{b.name}</strong>
                </div>
              ))}
            </div>
            {locked.length > AIMS && (
              <button type="button" className="btn btn-soft btn-sm home-more" onClick={() => setAllBadges((v) => !v)} aria-expanded={allBadges}>
                {allBadges ? "Show fewer badges" : `See all ${s.badges.length} badges`}
              </button>
            )}
          </section>
        </aside>
      </div>
    </Page>
  );
}
