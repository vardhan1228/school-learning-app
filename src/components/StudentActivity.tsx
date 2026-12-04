// What a student did, newest first: lesson tries with what they said or chose, chats with Tara,
// typing, drawings and AI games (with their stories). On the teacher's student page and the
// parent's page; parents see only the lesson tries, without the child's words and sentences (the
// user asked for those off the parent page, 2026-12-04). Recent practice is the last 24 hours;
// History shows the older tries too (the user asked for this, 2026-12-04).
import { useState } from "react";

import { api } from "../api";
import { starsFor } from "../score";
import { KINDS } from "../stats";
import type { StudentActivity } from "../types";
import { MathsLog } from "./maths/MathsHome";
import { GameList, StoryCard } from "./studio/Games";
import { Stars, timeAgo } from "./ui";

export function StudentActivityView({ activity, name, words = true }: { activity: StudentActivity; name: string; words?: boolean }) {
  const { attempts, talks, typing, drawings, games, maths = [] } = activity;
  const stories = games.filter((g) => g.game === "story");
  const first = name.split(" ")[0];
  const [history, setHistory] = useState(false);
  const since = Date.now() - 86_400_000;
  const recent = attempts.filter((a) => new Date(a.at).getTime() >= since);
  const older = attempts.length - recent.length;
  const shown = history ? attempts : recent;
  return (
    <>
      <div className="practice-head">
        <h2 className="section-title">{history ? "Practice history" : "Recent practice"}</h2>
        {!history && <span className="small muted">Last 24 hours</span>}
        {older > 0 && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setHistory((h) => !h)} aria-pressed={history}>
            {history ? "Last 24 hours only" : `🕘 History (${older} older)`}
          </button>
        )}
      </div>
      {shown.length === 0 ? (
        <div className="card empty">
          <p>{attempts.length === 0 ? `${name} hasn't practised yet.` : `${name} hasn't practised in the last 24 hours.`}</p>
        </div>
      ) : (
        <div className="card table-wrap">
          <table className="table activity-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Activity</th>
                <th>Result</th>
                {words && <th>What they said or chose</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id}>
                  <td className="nowrap">{timeAgo(a.at)}</td>
                  <td>
                    <span aria-hidden>{KINDS[a.kind]?.emoji} </span>
                    {a.title}
                    <span className="small muted"> · P{a.periodNo}</span>
                  </td>
                  <td className="nowrap">
                    <Stars count={starsFor(a.score)} size="sm" /> {a.score}%
                  </td>
                  {words && <td className="detail">{a.detail && a.detail !== "{}" ? a.detail : "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {words && (
        <>
          <h2 className="section-title">AI Studio</h2>
          <div className="studio-columns">
            <section className="card">
              <h3>💬 Chats with Tara</h3>
              {talks.length === 0 ? (
                <p className="muted">No chats yet.</p>
              ) : (
                <ul className="talk-log">
                  {talks.map((t) => (
                    <li key={t.id}>
                      <p>
                        <span className="small muted">{timeAgo(t.at)} · </span>
                        <strong>{name.split(" ")[0]}:</strong> {t.said}
                      </p>
                      <p className="muted">
                        <strong>Tara:</strong> {t.reply}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card">
              <h3>⌨️ Typing</h3>
              {typing.length === 0 ? (
                <p className="muted">No typing yet.</p>
              ) : (
                <ul className="typing-log">
                  {typing.map((t) => (
                    <li key={t.id}>
                      <span className="typing-log-text">{t.text}</span>
                      <span className="small muted nowrap">
                        {t.wpm} wpm · {t.accuracy}% · {timeAgo(t.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <section className="card">
            <h3>🎨 Drawings</h3>
            {drawings.length === 0 ? (
              <p className="muted">No drawings yet.</p>
            ) : (
              <div className="gallery">
                {drawings.map((d) => (
                  <figure key={d.id} className="gallery-item">
                    <img src={api.drawingUrl(d.id)} alt={d.prompt ? `Drawing of ${d.prompt}` : "Drawing"} loading="lazy" />
                    <figcaption>
                      <strong>{d.prompt ? `${d.matched ? "✅ " : ""}${d.prompt}` : "Free drawing"}</strong>
                      {d.guess && <span className="small muted">Tara saw: {d.guess}</span>}
                      <span className="small muted">{timeAgo(d.createdAt)}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>
          <section className="card">
            <h3>🎲 AI games</h3>
            {games.length === 0 ? (
              <p className="muted">No games yet.</p>
            ) : (
              <>
                <GameList games={games} />
                {stories.length > 0 && (
                  <div className="story-shelf">
                    {stories.slice(0, 2).map((s) => (
                      <StoryCard key={s.id} title={s.title} story={s.story} at={s.at} by={first} />
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
          <section className="card">
            <h3>🔢 Maths & typing games</h3>
            {maths.length === 0 ? <p className="muted">No maths or typing games yet.</p> : <MathsLog rounds={maths} />}
          </section>
        </>
      )}
    </>
  );
}
