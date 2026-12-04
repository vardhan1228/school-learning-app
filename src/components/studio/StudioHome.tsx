// AI Studio: talk with Tara, type sentences, draw pictures for her to guess, and play AI games.
// Across the whole screen since 2026-12-04: the banner, the tools as big picture tiles, then the
// child's pictures and typing side by side.
import { useEffect, useState } from "react";

import { api } from "../../api";
import { myGrade } from "../../maths";
import { isLittle } from "../../phonics";
import { useApp } from "../../state";
import type { Studio } from "../../types";
import { ErrorBox, Page, Spinner, timeAgo } from "../ui";
import { StudioHead, StudioTile } from "./StudioHead";

type Tile = Parameters<typeof StudioTile>[0];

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

  // The tools, in a grid of different sizes that fills whole rows of 4: the first big, the rest wide.
  // LKG and UKG get Phonics first; the older classes get the listening, maths and typing games.
  const list: Tile[] = [
    ...(little
      ? [
          {
            to: "/studio/phonics",
            pic: "words",
            tone: "teal",
            name: "Phonics: ABC & 123",
            about: "Hear every letter's sound and a word for it, count to 20, then play sound games.",
            stat: "A says ah, B says buh!",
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
            stat: "✨ AI games",
          } as const,
        ]),
  ];
  const tools: Tile[] = list.map((t, i) => ({ ...t, size: i === 0 ? "big" : "wide", delay: 80 + i * 50 }));
  const pictures = data?.drawings ?? [];
  const typing = data && data.typing.recent.length > 0 ? data.typing : null;

  return (
    <Page full>
      <StudioHead
        pic="tara"
        tone="blue"
        title="AI Studio"
        about="Play and learn with Tara: chat in English, type sentences, draw a picture for her to guess, or play word games."
      >
        {data && (
          <span className="studio-chips">
            <span className="studio-chip">💬 {data.talks} chats</span>
            <span className="studio-chip">🎨 {data.drawings.length} pictures</span>
            <span className="studio-chip">🏆 {studio.games} games won</span>
          </span>
        )}
      </StudioHead>

      <section className="studio-tiles tools" aria-label="What do you want to do?">
        {tools.map((t) => (
          <StudioTile key={t.name} {...t} />
        ))}
      </section>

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
