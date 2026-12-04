// AI Studio: talk with Tara, type sentences, draw pictures for her to guess, and play AI games.
import { useEffect, useState } from "react";

import { api } from "../../api";
import { myGrade } from "../../maths";
import { isLittle } from "../../phonics";
import { Link } from "../../router";
import { useApp } from "../../state";
import type { Studio } from "../../types";
import { Tara } from "../Tara";
import { ErrorBox, Page, Spinner, timeAgo } from "../ui";

export function StudioHome() {
  const { user, studio } = useApp();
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

  return (
    <Page>
      <section className="studio-hero card">
        <span className="tutor-face big" aria-hidden>
          <Tara size={82} />
        </span>
        <div>
          <p className="eyebrow">AI Studio</p>
          <h1>Play and learn with Tara</h1>
          <p className="muted">Chat in English, type sentences, draw a picture for Tara to guess, or play word games with her.</p>
        </div>
      </section>

      <section className="tool-grid tool-grid-2">
        {little && (
          <Link to="/studio/phonics" className="tool-card card tool-phonics">
            <span className="tool-emoji" aria-hidden>
              🔤
            </span>
            <h2>Phonics: ABC &amp; 123</h2>
            <p className="muted">Hear every letter's sound and a word for it, count the numbers 1 to 20, then play sound games with Tara.</p>
            <span className="tool-stat">A says ah, B says buh!</span>
          </Link>
        )}
        <Link to="/studio/talk" className="tool-card card tool-talk">
          <span className="tool-emoji" aria-hidden>
            💬
          </span>
          <h2>Talk with Tara</h2>
          <p className="muted">Speak or type, and Tara talks back. Chat about school, food, games and more.</p>
          <span className="tool-stat">{data ? (data.talks ? `${data.talks} ${data.talks === 1 ? "chat" : "chats"} so far` : "Say hello!") : " "}</span>
        </Link>
        <Link to="/studio/typing" className="tool-card card tool-typing">
          <span className="tool-emoji" aria-hidden>
            ⌨️
          </span>
          <h2>Sentence Typing</h2>
          <p className="muted">Type words and sentences. The keyboard shows which key and finger to use.</p>
          <span className="tool-stat">{data ? (data.typing.count ? `Best speed: ${data.typing.bestWpm} words a minute` : "Not tried yet") : " "}</span>
        </Link>
        <Link to="/studio/draw" className="tool-card card tool-draw">
          <span className="tool-emoji" aria-hidden>
            🎨
          </span>
          <h2>Draw & Guess</h2>
          <p className="muted">Draw with the mouse or your finger. Can Tara guess what it is?</p>
          <span className="tool-stat">{data ? (data.drawings.length ? `${data.drawings.length} ${data.drawings.length === 1 ? "picture" : "pictures"}` : "Not tried yet") : " "}</span>
        </Link>
        <Link to="/studio/games" className="tool-card card tool-games">
          <span className="tool-emoji" aria-hidden>
            🎲
          </span>
          <h2>AI Games</h2>
          <p className="muted">Picture Puzzle, Storybook, Guess My Secret and Talking with Parents: play with Tara in English.</p>
          <span className="tool-stat">{studio.games ? `${studio.games} ${studio.games === 1 ? "game" : "games"} won` : "3 games to play"}</span>
        </Link>
      </section>

      {error && <ErrorBox message={error} onRetry={load} />}
      {!data && !error && <Spinner />}

      {data && data.typing.recent.length > 0 && (
        <>
          <h2 className="section-title">My typing</h2>
          <section className="card">
            <p className="muted">
              {data.typing.count} {data.typing.count === 1 ? "sentence" : "sentences"} typed · best {data.typing.bestWpm} words a minute · {data.typing.avgAccuracy}% right on average
            </p>
            <ul className="typing-log">
              {data.typing.recent.map((r, i) => (
                <li key={i}>
                  <span className="typing-log-text">{r.text}</span>
                  <span className="small muted nowrap">
                    {r.wpm} wpm · {r.accuracy}% · {timeAgo(r.at)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {data && data.drawings.length > 0 && (
        <>
          <h2 className="section-title">My pictures</h2>
          <section className="gallery">
            {data.drawings.map((d) => (
              <figure key={d.id} className="gallery-item card">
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
          </section>
        </>
      )}
    </Page>
  );
}
