// AI Studio, Tara's home page: talk with Tara, type sentences, draw pictures for her to guess, and
// play AI games. Since 2026-12-05 it is also where the Learn page's parts live (the user asked for
// the Learn page to go and anything only it had to move here): today's lessons, the child's
// progress (level, stars, streak, activities done), their lesson units and their badges. Those
// are for children and parents; a teacher sees the tools only.
import { useEffect, useState } from "react";

import { api } from "../../api";
import { SET_SIZE, unfinished } from "../../lessons";
import { myGrade } from "../../maths";
import { isLittle } from "../../phonics";
import { Link } from "../../router";
import { useApp } from "../../state";
import { KINDS, localDay, studentStats, unitProgress, XP_PER_LEVEL } from "../../stats";
import type { Studio } from "../../types";
import { BadgeGrid } from "../Badges";
import { ErrorBox, Page, Spinner, timeAgo } from "../ui";
import { type Glyph, LineIcon, StudioHead, StudioTile } from "./StudioHead";

const UNIT_TONES = ["blue", "pink", "green", "orange"];

type Tile = Parameters<typeof StudioTile>[0];

export function StudioHome() {
  const { user, studio, course, progress, days } = useApp();
  const learner = user.role !== "teacher";
  const s = studentStats(course, progress, days, studio);
  const set = unfinished(course, progress).slice(0, SET_SIZE);
  const now = set[0];
  const first = user.name.split(" ")[0];
  const practised = new Set(days);
  const daysOn = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return localDay(d);
  }).filter((d) => practised.has(d)).length;
  const points = Math.round(s.levelProgress * XP_PER_LEVEL);
  const stats: { pic: Glyph; tone: string; label: string; value: number; note: string }[] = [
    { pic: "rocket", tone: "purple", label: "Level", value: s.level, note: `${XP_PER_LEVEL - points} points to level ${s.level + 1}` },
    { pic: "star", tone: "yellow", label: "Stars", value: s.stars, note: `of ${s.total * 3}` },
    { pic: "flame", tone: "red", label: "Day streak", value: s.streak, note: `${daysOn} of the last 7 days` },
    { pic: "checklist", tone: "green", label: "Activities done", value: s.done, note: `of ${s.total}` },
  ];
  // Phonics is for LKG and UKG (the user asked for it "till UKG", 2026-12-04).
  const little = isLittle(myGrade(user.className));
  const [data, setData] = useState<Studio | null>(null);
  const [error, setError] = useState("");

  const load = () => {
    setError("");
    api.studio().then(setData, (e: Error) => setError(e.message));
  };
  useEffect(load, []);

  const remove = async (id: string) => {
    if (!confirm("Delete this picture?")) return;
    try {
      await api.deleteDrawing(id);
      setData((d) => d && { ...d, drawings: d.drawings.filter((x) => x.id !== id) });
    } catch {
      // It stays in the gallery.
    }
  };

  // The tools, in a grid of different sizes that fills whole rows of 4: the first big, the rest wide.
  // LKG and UKG get Phonics first; the older classes get the listening, maths and typing games.
  const list: Tile[] = [
    ...(little
      ? [
          {
            to: "/studio/phonics",
            pic: "words",
            tone: "teal",
            name: "Phonics",
            about: "Hear every letter's sound and a word for it, count to 20, then play sound games.",
            stat: "Letters and numbers",
          } as const,
        ]
      : []),
    {
      to: "/studio/talk",
      pic: "roleplay",
      tone: "blue",
      name: "Talk with Tara",
      about: "Speak or type, and Tara talks back. Chat about school, food, games and more.",
      stat: data ? (data.talks ? `${data.talks} ${data.talks === 1 ? "chat" : "chats"} so far` : "Say hello!") : undefined,
    },
    {
      to: "/studio/typing",
      pic: "typing",
      tone: "orange",
      name: "Sentence Typing",
      about: "Type words and sentences. The keyboard shows which key and finger to use.",
      stat: data ? (data.typing.count ? `Best: ${data.typing.bestWpm} words a minute` : "Not tried yet") : undefined,
    },
    {
      to: "/studio/draw",
      pic: "draw",
      tone: "purple",
      name: "Draw & Guess",
      about: "Draw with the mouse or your finger. Can Tara guess what it is?",
      stat: data ? (data.drawings.length ? `${data.drawings.length} ${data.drawings.length === 1 ? "picture" : "pictures"}` : "Not tried yet") : undefined,
    },
    {
      to: "/studio/games",
      pic: "dice",
      tone: "red",
      name: "AI Games",
      about: "Picture Puzzle, Storybook, Guess My Secret and Talking with Parents.",
      stat: studio.games ? `${studio.games} ${studio.games === 1 ? "game" : "games"} won` : "4 games to play",
    },
    ...(little
      ? []
      : [
          {
            to: "/maths",
            pic: "maths",
            tone: "green",
            name: "Listening & Maths Games",
            about: "Hear & Tap, Rhyme Time, Balloon Pop, Maths Race, Word Rain and more.",
            stat: "6 games",
          } as const,
        ]),
  ];
  const tools: Tile[] = list;
  const pictures = data?.drawings ?? [];
  const typing = data && data.typing.recent.length > 0 ? data.typing : null;

  return (
    <Page full>
      <StudioHead
        pic="tara"
        tone="blue"
        title="AI Studio"
        about="Practise English with Tara: conversation, typing, drawing and word games."
      >
        {data && (
          <span className="studio-chips">
            <span className="studio-chip">
              <b>{data.talks}</b> chats
            </span>
            <span className="studio-chip">
              <b>{data.drawings.length}</b> pictures
            </span>
            <span className="studio-chip">
              <b>{studio.games}</b> games won
            </span>
          </span>
        )}
      </StudioHead>

      {learner && (
        <>
          <section className="studio-next" aria-labelledby="next-title">
            <span className="studio-head-pic tone-orange" aria-hidden>
              <LineIcon pic="graduate" />
            </span>
            <div className="studio-next-text">
              <p className="studio-eyebrow">
                {now ? `Today's lessons · ${set.length} ${set.length === 1 ? "lesson" : "lessons"} ready` : "Every lesson finished"}
              </p>
              <h2 id="next-title">{now ? now.activity.title : `You did them all, ${first}!`}</h2>
              <p>{now ? `Unit ${now.unit.unitNo} · Week ${now.week.weekNo} · ${KINDS[now.activity.kind].label}` : "Go for 3 stars on your lesson path, or play a game."}</p>
            </div>
            <Link to={now ? "/lessons" : `/unit/${course.units.at(-1)?.id ?? ""}`} className="btn btn-primary">
              {now ? `Start ${set.length} ${set.length === 1 ? "lesson" : "lessons"}` : "My lesson path"} →
            </Link>
          </section>

          <section className="studio-stats" aria-label="My progress">
            {stats.map((x) => (
              <div key={x.label} className={`studio-stat tone-${x.tone}`}>
                <span className="studio-stat-ico" aria-hidden>
                  <LineIcon pic={x.pic} />
                </span>
                <div>
                  <span className="studio-stat-label">{x.label}</span>
                  <strong>{x.value}</strong>
                  <small>{x.note}</small>
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      <h2 className="section-title">Practise with Tara</h2>
      <section className="studio-tiles tools" aria-label="What do you want to do?">
        {tools.map((t) => (
          <StudioTile key={t.name} {...t} />
        ))}
      </section>

      {course.units.length > 0 && (
        <>
          <h2 className="section-title">{learner ? "My lessons" : "Lessons"}</h2>
          <section className="studio-tiles tools" aria-label="My lessons">
            {course.units.map((unit, i) => {
              const up = unitProgress(unit, progress);
              return (
                <StudioTile
                  key={unit.id}
                  to={`/unit/${unit.id}`}
                  pic="book"
                  tone={UNIT_TONES[i % UNIT_TONES.length]}
                  name={unit.title}
                  about={`Unit ${unit.unitNo}${learner && now?.unit.id === unit.id ? " · you are here" : ""}`}
                  stat={learner ? `${up.finished} of ${up.total} done` : `${up.total} activities`}
                />
              );
            })}
          </section>
        </>
      )}

      {learner && (
        <>
          <section className="studio-panel studio-badges" aria-labelledby="badges-title">
            <div className="studio-panel-head">
              <h2 id="badges-title">My badges</h2>
              <span className="studio-chip">
                <b>{s.badges.filter((b) => b.earned).length}</b> of {s.badges.length}
              </span>
            </div>
            <BadgeGrid badges={s.badges} show={5} />
          </section>
        </>
      )}

      {error && <ErrorBox message={error} onRetry={load} />}
      {!data && !error && <Spinner />}

      {(pictures.length > 0 || typing) && (
        <div className={pictures.length > 0 && typing ? "studio-work two" : "studio-work"}>
          {pictures.length > 0 && (
            <section className="studio-panel" aria-labelledby="pictures-title">
              <div className="studio-panel-head">
                <h2 id="pictures-title">My pictures</h2>
                <span className="home-chip">{pictures.length}</span>
              </div>
              <div className="gallery">
                {pictures.map((d) => (
                  <figure key={d.id} className="gallery-item">
                    <img src={api.drawingUrl(d.id)} alt={d.prompt ? `Drawing of ${d.prompt}` : "Drawing"} loading="lazy" />
                    <figcaption>
                      <strong>{d.prompt ? `${d.matched ? "✅ " : ""}${d.prompt}` : "Free drawing"}</strong>
                      {d.guess && <span className="small muted">Tara saw: {d.guess}</span>}
                      <button type="button" className="link-btn small" onClick={() => void remove(d.id)}>
                        Delete
                      </button>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}
          {typing && (
            <section className="studio-panel" aria-labelledby="typing-title">
              <div className="studio-panel-head">
                <h2 id="typing-title">My typing</h2>
                <span className="home-chip">best {typing.bestWpm} wpm</span>
              </div>
              <p className="small muted">
                {typing.count} {typing.count === 1 ? "sentence" : "sentences"} typed · {typing.avgAccuracy}% right on average
              </p>
              <ul className="typing-log">
                {typing.recent.map((r, i) => (
                  <li key={i}>
                    <span className="typing-log-text">{r.text}</span>
                    <span className="small muted nowrap">
                      {r.wpm} wpm · {r.accuracy}% · {timeAgo(r.at)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
