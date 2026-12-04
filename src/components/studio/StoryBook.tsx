// Storybook: the child picks what the story is about, Tara writes a 10 to 12 page picture book
// with its own characters, Gemini paints the pages in order (a page or two ahead of the reader), and the book
// reads itself aloud: pages turn with an animation and each word lights up as Tara says it. Opened
// again from the games page, a finished book reads the same way.
import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import { shrinkImage } from "../../images";
import { navigate } from "../../router";
import { sounds } from "../../sounds";
import { speak, stopSpeaking } from "../../speech";
import { useApp } from "../../state";
import type { GameState } from "../../types";
import { Tara } from "../Tara";
import { Confetti, ErrorBox, Page, Spinner } from "../ui";
import { StudioHead } from "./StudioHead";

const THEMES = [
  { id: "animals", emoji: "🐘", name: "Animals" },
  { id: "space", emoji: "🚀", name: "Space" },
  { id: "sea", emoji: "🐠", name: "Under the sea" },
  { id: "festival", emoji: "🪔", name: "Festival" },
  { id: "magic", emoji: "✨", name: "Magic" },
  { id: "friends", emoji: "🤝", name: "Friends" },
];
// How many pages ahead of the reader get painted.
const AHEAD = 2;

// Each page's painting as a blob URL, asked for only once however many things want it (the painter
// and the page on screen share it). Gemini paints a page the first time, in a few seconds; a fresh
// painting is shrunk and sent back to be kept.
const paintings = new Map<string, Promise<string>>();
function painting(gameId: string, page: number): Promise<string> {
  const url = api.bookPageUrl(gameId, page);
  let p = paintings.get(url);
  if (!p) {
    p = fetch(url, { credentials: "same-origin" }).then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      const blobUrl = URL.createObjectURL(await res.blob());
      if (res.headers.get("X-Painted") === "new")
        void shrinkImage(blobUrl)
          .then((small) => api.keepBookPage(gameId, page, small))
          .catch(() => undefined);
      return blobUrl;
    });
    // A page that didn't come can be asked for again.
    p.catch(() => paintings.delete(url));
    paintings.set(url, p);
  }
  return p;
}

export function StoryBook({ gameId }: { gameId?: string }) {
  const { user, bumpStudio } = useApp();
  const [g, setG] = useState<GameState | null>(null);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  // 0 is the cover, then the pages, then "The End" (books have 10 to 12 pages; older ones 8).
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<"next" | "prev">("next");
  const [voice, setVoice] = useState(true);
  const [autoRead, setAutoRead] = useState(true);
  const [reading, setReading] = useState(false);
  const [spoken, setSpoken] = useState(0);
  const read = useRef(0);
  const reads = useRef(0);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const autoRef = useRef(autoRead);
  autoRef.current = autoRead;
  const total = g?.pages.length ?? 0;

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
    setPage(Math.max(0, Math.min(total + 1, to)));
  };

  // Reads the page out, lighting up each word, then turns to the next page if reading on.
  const readPage = (n: number) => {
    if (!g || n < 1 || n > total) return;
    // Only the latest reading may light words or turn the page (turning stops the one before).
    const token = ++reads.current;
    const text = g.pages[n - 1].text;
    const words = text.split(/\s+/).length;
    setReading(true);
    setSpoken(0);
    // Saved, not one-off: reading the book again costs nothing. Read a little slower than talking.
    void speak(text, { story: true, onProgress: (f) => token === reads.current && setSpoken(Math.ceil(f * words)) }).then(() => {
      if (token !== reads.current) return;
      setSpoken(words);
      setReading(false);
      if (autoRef.current && voiceRef.current)
        setTimeout(() => {
          if (token !== reads.current) return;
          setTurn("next");
          setPage(n + 1);
        }, 1800);
    });
  };

  // Each new page: read it aloud, have the pages up to AHEAD past it painted, in order (page 1
  // first: it's the model for the characters on the others), and save how far the child read.
  useEffect(() => {
    if (!g) return;
    setSpoken(0);
    if (page >= 1 && page <= total && voiceRef.current) readPage(page);
    let gone = false;
    void (async () => {
      for (let n = 1; n <= Math.min(g.pages.length, Math.max(page, 1) + AHEAD) && !gone; n++) await painting(g.id, n).catch(() => undefined);
    })();
    if (page > read.current && page <= total && !g.done) {
      read.current = page;
      api.playGame(g.id, { page }).then(
        (next) => {
          if (next.won && !g.done) {
            bumpStudio("games");
            setG((cur) => cur && { ...cur, done: true, won: true });
          }
        },
        () => undefined,
      );
    }
    if (page === total + 1) {
      sounds.finish();
      if (voiceRef.current) void speak("The end!", { once: false });
    }
    return () => {
      gone = true;
    };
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
    <StudioHead
      back={{ to: "/studio/games", label: "AI Games" }}
      pic="stories"
      tone="pink"
      title="Storybook"
      about="Tara writes and paints a picture book just for you, then reads it aloud."
    >
      {g && (
        <>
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
        </>
      )}
    </StudioHead>
  );

  if (!g)
    return (
      <Page full>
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
              <div className="story-intro">
                <Tara size={92} full />
                <p className="bubble">Pick a story, {user.name.split(" ")[0]}! I'll write it and paint every page for you.</p>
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
  const words = page >= 1 && page <= total ? g.pages[page - 1].text.split(/\s+/) : [];
  return (
    <Page full>
      {header}
      <div className="studio-book">
        <section className="book" aria-live="polite">
          <div key={page} className={`book-page turn-${turn}${page === 0 ? " cover" : page > total ? " the-end" : ""}`}>
            {page === 0 && (
              <>
                <div className="book-picture">
                  <BookImage gameId={g.id} page={1} />
                </div>
                <div className="book-words">
                  <p className="eyebrow">A picture book</p>
                  <h2 className="book-title">{g.title}</h2>
                  <p className="muted small">Written and painted by Tara · {total} pages</p>
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => go(1)}>
                    📖 Open the book
                  </button>
                </div>
              </>
            )}
            {page >= 1 && page <= total && (
              <>
                <div className="book-picture">
                  <BookImage gameId={g.id} page={page} />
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
            {page > total && (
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
            {Array.from({ length: total }, (_, i) => (
              <button
                key={i}
                type="button"
                className={i + 1 === page ? "dot on" : i + 1 < page ? "dot seen" : "dot"}
                onClick={() => go(i + 1)}
                aria-label={`Page ${i + 1}`}
              />
            ))}
          </div>
          <button type="button" className="btn btn-primary" onClick={() => go(page + 1)} disabled={page > total} aria-label="Next page">
            ›
          </button>
        </nav>
        <p className="small muted book-count">{page === 0 ? "Cover" : page > total ? "The End" : `Page ${page} of ${total}`}</p>
      </div>
    </Page>
  );
}

// A page's painting: a "painting" look while Gemini paints it, then the picture fades in. If it
// doesn't come, the child can ask for it again.
function BookImage({ gameId, page }: { gameId: string; page: number }) {
  const [src, setSrc] = useState("");
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false;
    setSrc("");
    setShown(false);
    setFailed(false);
    painting(gameId, page).then(
      (url) => !gone && setSrc(url),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [gameId, page, tries]);
  return (
    <>
      {!shown && (
        <div className={failed ? "book-paint failed" : "book-paint"} role="status">
          <span className="book-paint-dabs" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          {failed ? (
            <>
              <p>The picture didn't come.</p>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setTries((t) => t + 1)}>
                Paint it again
              </button>
            </>
          ) : (
            <p>Tara is painting this page…</p>
          )}
        </div>
      )}
      {src && !failed && (
        <img className={shown ? "book-img shown" : "book-img"} src={src} alt="" onLoad={() => setShown(true)} onError={() => setFailed(true)} />
      )}
    </>
  );
}
