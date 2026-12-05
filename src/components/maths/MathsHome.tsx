// The games home: the listening games, then a maths topic and a game, or Word Rain. The sums and
// words fit the child's class without saying so. Shows their best for each game and their last
// rounds.
import { useEffect, useState } from "react";

import { api } from "../../api";
import { LISTEN_GAMES, LISTEN_TOPIC } from "../../listening";
import { ALL_GAMES, MATHS_GAMES, MIXED, myGrade, ROUND, TOPICS, topicName, TYPING_GAME } from "../../maths";
import { Link } from "../../router";
import { useApp } from "../../state";
import type { MathsBest, MathsRecord } from "../../types";
import { Page, timeAgo } from "../ui";
import { type Glyph, StudioHead, StudioTile } from "../studio/StudioHead";

// Each game's line icon and colour on its tile (dashboard style, 2026-12-05).
const LOOK: Record<string, { pic: Glyph; tone: string }> = {
  hear: { pic: "listen", tone: "blue" },
  rhyme: { pic: "music", tone: "pink" },
  follow: { pic: "target", tone: "orange" },
  balloon: { pic: "balloon", tone: "red" },
  clock: { pic: "timer", tone: "purple" },
  race: { pic: "car", tone: "green" },
  rain: { pic: "rain", tone: "teal" },
};

// "9 of 10 right", "14 sums in 60 s", "Won in 48 s" or "17 of 20 words": one round, in a few words.
export function mathsResult(r: Pick<MathsRecord, "game" | "correct" | "total" | "seconds" | "won">): string {
  if (r.game === "rain") return `${r.correct} of ${r.total} words`;
  if (r.game === "clock") return `${r.correct} ${r.correct === 1 ? "sum" : "sums"} in 60 s`;
  if (r.game === "race") return r.won ? `Won the race in ${Math.round(r.seconds)} s` : `${r.correct} of ${ROUND}, Tara's car won`;
  return `${r.correct} of ${r.total} right`;
}

function bestLine(game: string, b: MathsBest | undefined): string {
  if (!b) return "Not played yet";
  if (game === "rain") return `Best: ${b.bestCorrect} words`;
  if (game === "clock") return `Best: ${b.bestCorrect} ${b.bestCorrect === 1 ? "sum" : "sums"}`;
  if (game === "race") return b.bestSeconds != null ? `Best: won in ${Math.round(b.bestSeconds)} s` : `Played ${b.plays}: not won yet`;
  return `Best: ${b.bestCorrect} of ${ROUND}`;
}


// The rounds played, newest first: on this page and in the teacher's and parent's view.
export function MathsLog({ rounds }: { rounds: MathsRecord[] }) {
  return (
    <ul className="maths-log">
      {rounds.map((r, i) => {
        const game = ALL_GAMES.find((g) => g.id === r.game);
        return (
          <li key={i}>
            <span aria-hidden>{game?.emoji ?? "🔢"}</span>
            <span>
              <strong>{game?.name ?? r.game}</strong>
              <span className="small muted"> · {topicName(r.grade, r.topic)}</span>
            </span>
            <span className={r.won || r.correct === r.total ? "tag good" : "tag"}>{mathsResult(r)}</span>
            <span className="small muted">{timeAgo(r.at)}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function MathsHome() {
  const { user } = useApp();
  const grade = myGrade(user.className);
  const [topic, setTopic] = useState(MIXED.id);
  const [data, setData] = useState<{ best: MathsBest[]; recent: MathsRecord[] } | null>(null);

  useEffect(() => {
    api.maths().then(setData, () => setData({ best: [], recent: [] }));
  }, []);

  const topics = [...TOPICS[grade], MIXED];
  const best = (game: string, t = topic) => data?.best.find((b) => b.grade === grade && b.topic === t && b.game === game);
  return (
    <Page>
      <StudioHead back={{ to: "/studio", label: "AI Studio" }} pic="maths" tone="green" title="Listening, Maths & Typing Games" about="Tara says every word and sum aloud. Pick a game." />

      <h2 className="section-title">Listening games</h2>
      <section className="studio-tiles games">
        {LISTEN_GAMES.map((g) => (
          <StudioTile key={g.id} to={`/listen/${g.id}`} {...LOOK[g.id]} name={g.name} about={g.about} stat={data ? bestLine(g.id, best(g.id, LISTEN_TOPIC)) : undefined} />
        ))}
      </section>

      <h2 className="section-title">Maths topic</h2>
      <div className="topic-grid" role="group" aria-label="Maths topic">
        {topics.map((t) => (
          <button key={t.id} type="button" className={t.id === topic ? "topic-btn card on" : "topic-btn card"} aria-pressed={t.id === topic} onClick={() => setTopic(t.id)}>
            <span className="topic-emoji" aria-hidden>
              {t.emoji}
            </span>
            <strong>{t.name}</strong>
            <span className="small muted">{t.about}</span>
          </button>
        ))}
      </div>

      <h2 className="section-title">Maths games</h2>
      <section className="studio-tiles games">
        {MATHS_GAMES.map((g) => (
          <StudioTile key={g.id} to={`/maths/${g.id}?topic=${topic}`} {...LOOK[g.id]} name={g.name} about={g.about} stat={data ? bestLine(g.id, best(g.id)) : undefined} />
        ))}
      </section>

      <h2 className="section-title">Typing game</h2>
      <section className="studio-tiles games">
        <StudioTile
          to={`/maths/${TYPING_GAME.id}`}
          {...LOOK.rain}
          name={TYPING_GAME.name}
          about={TYPING_GAME.about}
          stat={data ? bestLine(TYPING_GAME.id, best(TYPING_GAME.id, "words")) : undefined}
        />
      </section>

      <Link to="/studio/games" className="more-games">
        More AI games with Tara: Picture Puzzle, Storybook and more →
      </Link>

      {data && data.recent.length > 0 && (
        <>
          <h2 className="section-title">My last games</h2>
          <section className="card">
            <MathsLog rounds={data.recent} />
          </section>
        </>
      )}
    </Page>
  );
}
