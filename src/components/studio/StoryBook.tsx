// Storybook: the child picks what the story is about, Tara writes 8 pages (each with an emoji, or a
// painting for books made before the app moved to Groq), and the book reads itself aloud: pages turn with an animation and each word lights up as Tara says
// it. Opened again from the games page, a finished book reads the same way.
import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import { shrinkImage } from "../../images";
import { navigate } from "../../router";
import { sounds } from "../../sounds";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { GameState } from "../../types";
import { Avatar } from "../Avatar";
import { Tara } from "../Tara";
import { BackLink, Confetti, ErrorBox, Page, Spinner } from "../ui";

const THEMES = [
  { id: "animals", emoji: "🐘", name: "Animals" },
  { id: "space", emoji: "🚀", name: "Space" },
  { id: "sea", emoji: "🐠", name: "Under the sea" },
  { id: "festival", emoji: "🪔", name: "Festival" },
  { id: "magic", emoji: "✨", name: "Magic" },
  { id: "friends", emoji: "🤝", name: "Friends" },
];
const PAGES = 8;

export function StoryBook({ gameId }: { gameId?: string }) {
  const { user, bumpStudio } = useApp();
  const [g, setG] = useState<GameState | null>(null);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  // 0 is the cover, 1..8 the pages, 9 "The End".
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<"next" | "prev">("next");
  const [voice, setVoice] = useState(true);
  const [autoRead, setAutoRead] = useState(true);
  const [reading, setReading] = useState(false);
  const [spoken, setSpoken] = useState(0);
  const [painted, setPainted] = useState<Record<number, "ok" | "failed">>({});
  const read = useRef(0);
  const reads = useRef(0);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const autoRef = useRef(autoRead);
  autoRef.current = autoRead;

  useEffect(() => {
    if (gameId) api.game(gameId).then(setG, (e: Error) => setError(e.message));
    return stopSpeaking;
  }, [gameId]);

  const write = async (theme?: string) => {
    setError("");
    setWriting(true);
    try {
      const next = await api.startGame("book", { theme });
      setG(next);
      setPage(0);
      setPainted({});
      read.current = 0;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tara couldn't write a story. Try again!");
    } finally {
      setWriting(false);
    }
  };

  const go = (to: number) => {
    if (!g) return;
    reads.current++;
    stopSpeaking();
    setReading(false);
    setTurn(to > page ? "next" : "prev");
    setPage(Math.max(0, Math.min(PAGES + 1, to)));
  };

  // Reads the page out, lighting up each word, then turns to the next page if reading on.
  const readPage = (n: number) => {
    if (!g || n < 1 || n > PAGES) return;
    // Only the latest reading may light words or turn the page (turning stops the one before).
    const token = ++reads.current;
    const text = g.pages[n - 1].text;
    const words = text.split(/\s+/).length;
    setReading(true);
    setSpoken(0);
    // Saved, not one-off: reading the book again costs nothing.
    void speak(text, { onProgress: (f) => token === reads.current && setSpoken(Math.ceil(f * words)) }).then(() => {
      if (token !== reads.current) return;
      setSpoken(words);
      setReading(false);
      if (autoRef.current && voiceRef.current)
        setTimeout(() => {
          if (token !== reads.current) return;
          setTurn("next");
          setPage(n + 1);
        }, 1100);
    });
  };

  // Each new page: read it aloud, fetch the next one's picture ahead of time, and save how far the
  // child read.
  useEffect(() => {
    if (!g) return;
    setSpoken(0);
    if (page >= 1 && page <= PAGES) {
      if (voiceRef.current) readPage(page);
      if (page < PAGES) void fetch(api.bookPageUrl(g.id, page + 1), { credentials: "same-origin" }).catch(() => undefined);
    }
    if (page === 0) void fetch(api.bookPageUrl(g.id, 1), { credentials: "same-origin" }).catch(() => undefined);
    if (page > read.current && page <= PAGES && !g.done) {
      read.current = page;
      api.playGame(g.id, { page }).then((next) => {
        if (next.won && !g.done) {
          bumpStudio("games");
          setG((cur) => cur && { ...cur, done: true, won: true });
        }
      }, () => undefined);
    }
    if (page === PAGES + 1) {
      sounds.finish();
      if (voiceRef.current) void speak("The end!", { once: false });
    }
  }, [page, g?.id]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const header = (
    <>
      <BackLink to="/studio/games" label="AI Games" />
      <header className="talk-head">
        <span className="tutor-face" aria-hidden>
          📚
        </span>
        <div>
          <h1>Storybook</h1>
          <p className="muted">Tara writes a story just for you, then reads it aloud.</p>
        </div>
        {g && (
          <div className="talk-tools">
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => {
                if (voice) stopSpeaking();
                setVoice((v) => !v);
              }}
              aria-pressed={voice}
            >
              {voice ? "🔊 Voice on" : "🔇 Voice off"}
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setAutoRead((a) => !a)} aria-pressed={autoRead}>
              {autoRead ? "▶ Turns pages" : "⏸ I turn pages"}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (gameId ? navigate("/studio/games/book") : setG(null))}>
              New story
            </button>
          </div>
        )}
      </header>
    </>
  );

  if (!g)
    return (
      <Page>
        {header}
        {error && <ErrorBox message={error} onRetry={gameId ? undefined : () => setError("")} />}
        {writing ? (
          <section className="card book-wait">
            <span className="book-flip" aria-hidden>
              📖
            </span>
            <Spinner label="Tara is writing your story…" />
          </section>
        ) : (
          !gameId && (
            <section className="card">
              <div className="story-cast story-cast-intro">
                <Avatar value={user.avatar} size="xl" />
                <Tara size={92} full />
                <p className="bubble">You and me in a story, {user.name.split(" ")[0]}! Where shall we go?</p>
              </div>
              <h2>What should the story be about?</h2>
              <div className="theme-grid">
                {THEMES.map((t) => (
                  <button key={t.id} type="button" className="theme-btn" onClick={() => void write(t.id)}>
                    <span aria-hidden>{t.emoji}</span>
                    {t.name}
                  </button>
                ))}
                <button type="button" className="theme-btn" onClick={() => void write()}>
                  <span aria-hidden>🎲</span>
                  Surprise me
                </button>
              </div>
            </section>
          )
        )}
        {gameId && !error && <Spinner />}
      </Page>
    );

  const first = user.name.split(" ")[0];
  const words = page >= 1 && page <= PAGES ? g.pages[page - 1].text.split(/\s+/) : [];
  return (
    <Page>
      {header}
      <section className="book" aria-live="polite">
        <div key={page} className={`book-page turn-${turn}${page === 0 ? " cover" : page > PAGES ? " the-end" : ""}`}>
          {page === 0 && (
            <>
              <div className="book-picture">
                <span className="book-emoji" aria-hidden>
                  {g.pages[0]?.emoji}
                </span>
                <BookImage gameId={g.id} page={1} state={painted[1]} onState={(s) => setPainted((p) => ({ ...p, 1: s }))} />
              </div>
              <div className="book-words">
                <div className="story-cast" aria-hidden>
                  <Avatar value={user.avatar} size="xl" />
                  <Tara size={92} full />
                </div>
                <p className="eyebrow">Starring {first} and Tara</p>
                <h2 className="book-title">{g.title}</h2>
                <p className="muted small">Written by Tara · {PAGES} pages</p>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => go(1)}>
                  📖 Open the book
                </button>
              </div>
            </>
          )}
          {page >= 1 && page <= PAGES && (
            <>
              <div className="book-picture">
                <span className="book-emoji" aria-hidden>
                  {g.pages[page - 1].emoji}
                </span>
                <BookImage gameId={g.id} page={page} state={painted[page]} onState={(s) => setPainted((p) => ({ ...p, [page]: s }))} />
                <span className="page-cast" aria-hidden>
                  <Avatar value={user.avatar} size="md" />
                  <Tara size={44} />
                </span>
              </div>
              <div className="book-words">
                <p className="book-text">
                  {words.map((w, i) => (
                    <span key={i} className={i < spoken - 1 ? "w read" : i === spoken - 1 ? "w now" : "w"}>
                      {w}{" "}
                    </span>
                  ))}
                </p>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => readPage(page)} disabled={reading}>
                  {reading ? "Reading…" : "🔊 Read this page"}
                </button>
              </div>
            </>
          )}
          {page > PAGES && (
            <div className="book-words end">
              <Confetti />
              <span className="end-emoji" aria-hidden>
                🌟
              </span>
              <h2 className="book-title">The End</h2>
              <p className="muted">
                You read “{g.title}”! Well done, {first}.
              </p>
              <div className="row-center">
                <button type="button" className="btn btn-primary" onClick={() => go(1)}>
                  Read it again
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => (gameId ? navigate("/studio/games/book") : setG(null))}>
                  New story
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <nav className="book-nav" aria-label="Pages">
        <button type="button" className="btn btn-soft" onClick={() => go(page - 1)} disabled={page === 0} aria-label="Previous page">
          ‹
        </button>
        <div className="book-dots">
          {Array.from({ length: PAGES }, (_, i) => (
            <button key={i} type="button" className={i + 1 === page ? "dot on" : i + 1 < page ? "dot seen" : "dot"} onClick={() => go(i + 1)} aria-label={`Page ${i + 1}`} />
          ))}
        </div>
        <button type="button" className="btn btn-primary" onClick={() => go(page + 1)} disabled={page > PAGES} aria-label="Next page">
          ›
        </button>
      </nav>
      <p className="small muted book-count">{page === 0 ? "Cover" : page > PAGES ? "The End" : `Page ${page} of ${PAGES}`}</p>
    </Page>
  );
}

// A page's painting, kept from before the app moved to Groq (which can't paint). Pages without one
// just show their emoji. A fresh painting, if the server ever sends one, is shrunk and kept.
function BookImage({ gameId, page, state, onState }: { gameId: string; page: number; state?: "ok" | "failed"; onState: (s: "ok" | "failed") => void }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let gone = false;
    let blobUrl = "";
    fetch(api.bookPageUrl(gameId, page), { credentials: "same-origin" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        blobUrl = URL.createObjectURL(await res.blob());
        if (!gone) setSrc(blobUrl);
        if (res.headers.get("X-Painted") === "new")
          await api.keepBookPage(gameId, page, await shrinkImage(blobUrl));
      })
      .catch(() => !gone && onState("failed"));
    return () => {
      gone = true;
      if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    };
  }, [gameId, page]);
  if (state === "failed" || !src) return null;
  return <img className={state === "ok" ? "book-img shown" : "book-img"} src={src} alt="" onLoad={() => onState("ok")} onError={() => onState("failed")} />;
}
