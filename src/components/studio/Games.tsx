// AI games with Tara: Picture Puzzle, Guess My Secret, Storybook and Talking with Parents. This file
// has the games page (with the child's wins, storybooks and recent games) and the two talking
// games, where the child speaks or types and Tara answers out loud; Puzzle.tsx and StoryBook.tsx
// have the other two.
import { useEffect, useRef, useState, type FormEvent } from "react";

import { api } from "../../api";
import type { Pic } from "../../pictures";
import { Link } from "../../router";
import { sounds } from "../../sounds";
import { speak, speakAll, stopSpeaking, type Line } from "../../speech";
import { useApp } from "../../state";
import type { ChatTurn, GameKind, GameRecord, GameState, Relative, StoryLine, Talked } from "../../types";
import { Avatar } from "../Avatar";
import { MicButton } from "../MicButton";
import { Tara } from "../Tara";
import { Bar, Confetti, ErrorBox, Page, Spinner, timeAgo } from "../ui";
import { PuzzleGame } from "./Puzzle";
import { StoryBook } from "./StoryBook";
import { StudioHead, StudioTile } from "./StudioHead";

export const GAMES: { id: GameKind; emoji: string; name: string; blurb: string; how: string; idea: string }[] = [
  {
    id: "puzzle",
    emoji: "🧩",
    name: "Picture Puzzle",
    blurb: "Tara makes a new picture just for you and cuts it into 6 pieces. Put it back together!",
    how: "Tap a piece, then tap another piece to swap them. Make the whole picture!",
    idea: "",
  },
  {
    id: "secret",
    emoji: "🔍",
    name: "Guess My Secret",
    blurb: "Tara thinks of something. Ask yes or no questions to find it.",
    how: "Ask questions like “Can it fly?” or “Is it big?”. When you know, say “Is it a …?”.",
    idea: "Can it fly?",
  },
  {
    id: "book",
    emoji: "📚",
    name: "Storybook",
    blurb: "Tara writes and paints a 10 to 12 page picture book just for you, then reads it aloud.",
    how: "Pick what the story is about. Turn the pages, and Tara reads each one to you.",
    idea: "",
  },
  {
    id: "polite",
    emoji: "👪",
    name: "Talking with Parents",
    blurb: "Pick Mummy, Papa, Grandma or Grandpa and talk to them. Learn the good way to talk, and the not-good way.",
    how: "Listen to your family and answer them. Tara tells you if it's a good way to talk.",
    idea: "Thank you, Mummy!",
  },
];
// Each game's 3D picture and colour on the tiles and at the top of its page.
const GAME_LOOK: Partial<Record<GameKind, { pic: Pic; tone: string }>> = {
  puzzle: { pic: "quiz", tone: "yellow" },
  secret: { pic: "magnifier", tone: "blue" },
  book: { pic: "stories", tone: "pink" },
  polite: { pic: "family", tone: "green" },
};
export const gameLook = (id: GameKind) => GAME_LOOK[id] ?? { pic: "dice" as const, tone: "red" };
// Games that were replaced; their old games still show in lists.
const RETIRED: { id: GameKind; emoji: string; name: string }[] = [
  { id: "riddle", emoji: "❓", name: "Riddle Time" },
  { id: "story", emoji: "✍️", name: "Story Together" },
];
const gameInfo = (id: GameKind) => GAMES.find((g) => g.id === id) ?? RETIRED.find((g) => g.id === id) ?? { emoji: "🎲", name: "Game" };

// The games page: the four games, then the child's storybooks and recent games.
export function GamesHome() {
  const [data, setData] = useState<{ games: GameRecord[]; played: number; won: number } | null>(null);
  const [error, setError] = useState("");
  const load = () => {
    setError("");
    api.games().then(setData, (e: Error) => setError(e.message));
  };
  useEffect(load, []);
  const stories = data?.games.filter((g) => g.story.length > 0) ?? [];
  const others = data?.games.filter((g) => g.story.length === 0) ?? [];

  return (
    <Page full>
      <StudioHead
        back={{ to: "/studio", label: "AI Studio" }}
        pic="dice"
        tone="red"
        title="AI Games"
        about="Play English games with Tara. Speak or type your answers, and Tara talks back!"
      >
        {data && data.played > 0 && (
          <span className="studio-chips">
            <span className="studio-chip">
              <b>{data.played}</b> played
            </span>
            <span className="studio-chip">🏆 {data.won} won</span>
          </span>
        )}
      </StudioHead>

      <section className="studio-tiles games" aria-label="Games">
        {GAMES.map((g, i) => {
          const mine = data?.games.filter((x) => x.game === g.id) ?? [];
          return (
            <StudioTile
              key={g.id}
              to={`/studio/games/${g.id}`}
              pic={gameLook(g.id).pic}
              tone={gameLook(g.id).tone}
              name={g.name}
              about={g.blurb}
              stat={data ? (mine.length ? `${mine.filter((x) => x.won).length} won · Play again` : "Play now") : undefined}
              delay={80 + i * 50}
            />
          );
        })}
        <StudioTile
          to="/maths"
          pic="maths"
          tone="green"
          name="Listening, Maths & Typing Games"
          about="Hear & Tap, Rhyme Time, Follow Tara, Balloon Pop, Maths Race, Word Rain and more."
          stat="6 games"
          size="full"
          delay={300}
        />
      </section>

      {error && <ErrorBox message={error} onRetry={load} />}
      {!data && !error && <Spinner />}

      {(stories.length > 0 || others.length > 0) && (
        <div className={stories.length > 0 && others.length > 0 ? "studio-work two" : "studio-work"}>
          {stories.length > 0 && (
            <section className="studio-panel" aria-labelledby="books-title">
              <div className="studio-panel-head">
                <h2 id="books-title">My storybooks</h2>
                <span className="home-chip">{stories.length}</span>
              </div>
              <div className="story-shelf">
                {stories.slice(0, 6).map((s) => (
                  <StoryCard key={s.id} title={s.title} story={s.story} at={s.at} href={s.game === "book" ? `/studio/books/${s.id}` : undefined} />
                ))}
              </div>
            </section>
          )}
          {others.length > 0 && (
            <section className="studio-panel" aria-labelledby="recent-title">
              <h2 id="recent-title">Recent games</h2>
              <GameList games={others} />
            </section>
          )}
        </div>
      )}
    </Page>
  );
}

// Finished games: which game, the answer or how it went, and whether the child won. Talking with
// Parents also shows each answer, good way or not.
export function GameList({ games }: { games: GameRecord[] }) {
  return (
    <ul className="game-log">
      {games.map((g) => (
        <li key={g.id}>
          {g.image ? <img className="game-thumb" src={g.image} alt="" loading="lazy" /> : <span aria-hidden>{gameInfo(g.game).emoji}</span>}
          <span>
            <strong>{g.game === "story" || g.game === "book" ? g.title || "A story" : gameInfo(g.game).name}</strong>
            <span className="small muted">
              {g.game === "story"
                ? `Story with Tara · ${g.turns} ${g.turns === 1 ? "turn" : "turns"}`
                : g.game === "book"
                  ? `Storybook · read ${g.turns} of ${g.story.length || 8} pages`
                  : g.game === "puzzle"
                    ? g.won
                      ? `Solved in ${g.turns} ${g.turns === 1 ? "move" : "moves"} · ${g.answer}`
                      : `Not finished · ${g.answer}`
                    : g.game === "polite"
                      ? `${g.talked.filter((t) => t.good).length} of ${g.talked.length} said in a good way`
                      : `${g.won ? "Guessed" : "It was"} ${g.answer} · ${g.turns} ${g.game === "secret" ? (g.turns === 1 ? "question" : "questions") : g.turns === 1 ? "guess" : "guesses"}`}
            </span>
            {g.talked.length > 0 && (
              <details className="talked-details">
                <summary className="small">See what was said</summary>
                <TalkedList talked={g.talked} />
              </details>
            )}
          </span>
          <span className="small muted nowrap">
            {g.game === "story" || g.game === "book" ? "" : g.won ? "✅ " : ""}
            {timeAgo(g.at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

// Each answer in Talking with Parents: the moment, what the child said and Tara's verdict, then
// the good way and the not-good way side by side.
export function TalkedList({ talked }: { talked: Talked[] }) {
  return (
    <ol className="talked-list">
      {talked.map((t, i) => (
        <li key={i} className={t.good ? "talked good" : "talked bad"}>
          <p className="talked-moment">
            <span aria-hidden>{t.emoji}</span> {t.situation}
          </p>
          <p className="talked-said">
            <span className={t.good ? "tag good" : "tag bad"}>{t.good ? "✓ Good way to talk" : "✕ Not a good way"}</span> “{t.said}”
          </p>
          <p className="small muted">{t.why}</p>
          <div className="ways">
            <p className="way good">
              <span>👍 Good way</span>“{t.goodWay}”
            </p>
            <p className="way bad">
              <span>👎 Not a good way</span>“{t.badWay}”
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// A finished story: Tara's lines and the child's (from Story Together), with the child's in colour.
// A storybook links to reading it again.
export function StoryCard({ title, story, at, by = "you", href }: { title: string; story: StoryLine[]; at?: string; by?: string; href?: string }) {
  return (
    <article className="card story-card">
      <h3>📖 {title || "Our Story"}</h3>
      <p className="small muted">
        {story.some((l) => l.by === "child") ? `By ${by} and Tara` : "By Tara"}
        {at ? ` · ${timeAgo(at)}` : ""}
      </p>
      {href && (
        <Link to={href} className="btn btn-soft btn-sm story-again">
          📖 Read it again
        </Link>
      )}
      <p className="story-text">
        {story.map((l, i) => (
          <span key={i} className={l.by === "child" ? "story-child" : undefined}>
            {l.text}{" "}
          </span>
        ))}
      </p>
    </article>
  );
}

export function GameScreen({ game }: { game: GameKind }) {
  if (game === "puzzle") return <PuzzleGame />;
  if (game === "book") return <StoryBook />;
  return <TalkGame game={game} />;
}

// Who the child can talk to in Talking with Parents. Each speaks in their own voice.
const FAMILY: { who: Relative; emoji: string; name: string }[] = [
  { who: "mother", emoji: "👩", name: "Mummy" },
  { who: "father", emoji: "👨", name: "Papa" },
  { who: "grandmother", emoji: "👵", name: "Grandma" },
  { who: "grandfather", emoji: "👴", name: "Grandpa" },
];
const PICK_LINE = "Who do you want to talk to? Mummy, Papa, Grandma or Grandpa?";
// A line in the chat; `who` marks the family member's lines in Talking with Parents.
type Turn = ChatTurn & { who?: Relative };

// Guess My Secret and Talking with Parents: a chat with Tara, by voice or typing. With her voice
// on it runs hands-free, like Talk with Tara: each time she finishes talking, the mic opens for
// the child's answer. In Talking with Parents the child first picks who to talk to; that family
// member says each moment's line in their own voice, and Tara says how the child did.
function TalkGame({ game }: { game: GameKind }) {
  const { user, bumpStudio } = useApp();
  const info = GAMES.find((x) => x.id === game)!;
  const polite = game === "polite";
  const [who, setWho] = useState<Relative | null>(null);
  const [g, setG] = useState<GameState | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState(true);
  const [typed, setTyped] = useState("");
  const [listen, setListen] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns, busy]);
  useEffect(() => stopSpeaking, []);

  // Tara's words, then the family member's line for the moment to answer now.
  const linesOf = (next: GameState): Turn[] =>
    next.moment && !next.done
      ? [
          { role: "assistant", content: next.say },
          { role: "assistant", content: next.moment.line, who: next.moment.who },
        ]
      : [{ role: "assistant", content: next.say }];
  // Says them, each in its own voice, then the mic opens, unless they were stopped or the game is
  // over. `once` is for Tara's replies, which don't come up again.
  const say = (next: GameState, once: boolean) => {
    if (!voiceRef.current) return;
    const lines: Line[] = linesOf(next).map((t) => ({ text: t.content, who: t.who, once: once && !t.who }));
    void speakAll(lines).then((turn) => turn && !next.done && setListen((n) => n + 1));
  };

  const start = async (pick = who) => {
    stopSpeaking();
    setBusy(true);
    setError("");
    setTurns([]);
    setG(null);
    try {
      const next = await api.startGame(game, { who: pick ?? undefined });
      setG(next);
      setTurns(linesOf(next));
      say(next, false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tara couldn't start the game. Try again!");
    } finally {
      setBusy(false);
    }
  };
  // Talking with Parents: back to picking who to talk to, and Tara asks.
  const choose = () => {
    stopSpeaking();
    setWho(null);
    setG(null);
    setTurns([]);
    setError("");
    if (voiceRef.current) void speak(PICK_LINE);
  };
  const pick = (w: Relative) => {
    setWho(w);
    void start(w);
  };
  useEffect(() => {
    if (polite) choose();
    else void start();
    // A new game only when the page opens or the child asks for one.
  }, [game]);

  // Shows the new lines as the first one starts being said (or straight away with the voice off,
  // or if it's slow to come), then the mic opens once they've all been said.
  const reveal = (next: GameState) =>
    new Promise<void>((shown) => {
      let out = false;
      const show = () => {
        if (out) return;
        out = true;
        clearTimeout(late);
        setTurns((t) => [...t, ...linesOf(next)]);
        shown();
      };
      const late = setTimeout(show, 8000);
      if (!voiceRef.current) return show();
      const lines: Line[] = linesOf(next).map((t, i) => ({ text: t.content, who: t.who, once: !t.who, onStart: i === 0 ? show : undefined }));
      void speakAll(lines).then((turn) => {
        show();
        if (turn && !next.done) setListen((n) => n + 1);
      });
    });

  const play = async (message: string, giveUp = false) => {
    const text = message.trim();
    if (!g || g.done || busy || (!text && !giveUp)) return;
    stopSpeaking();
    setError("");
    const before = turns;
    if (text) setTurns([...before, { role: "user", content: text }]);
    setBusy(true);
    try {
      const next = await api.playGame(g.id, { message: text, giveUp });
      await reveal(next);
      setG(next);
      if (next.won) {
        bumpStudio("games");
        sounds.finish();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tara didn't catch that. Try again!");
      setTurns(before);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void play(typed);
    setTyped("");
  };

  const left = g ? g.maxTurns - g.turn : 0;
  return (
    <Page full>
      <StudioHead
        back={{ to: "/studio/games", label: "AI Games" }}
        pic={gameLook(game).pic}
        tone={gameLook(game).tone}
        title={info.name}
        about={info.how}
      >
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setVoice((v) => !v)} aria-pressed={voice}>
          {voice ? "🔊 Voice on" : "🔇 Voice off"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => (polite ? choose() : void start())} disabled={busy}>
          New game
        </button>
      </StudioHead>

      <div className="studio-play">
        <div className="studio-play-main">
          {polite && !who ? (
            <section className="card family-pick">
              <h2>Who do you want to talk to?</h2>
              <div className="family-grid">
                {FAMILY.map((f) => (
                  <button key={f.who} type="button" className={`family-btn family-${f.who}`} onClick={() => pick(f.who)}>
                    <span className="family-emoji" aria-hidden>
                      {f.emoji}
                    </span>
                    {f.name}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <section className="card talk-card">
              {!g && !error && <Spinner label="Tara is getting the game ready…" />}
              <div className="chat talk-chat">
                {turns.map((t, i) => {
                  const family = FAMILY.find((f) => f.who === t.who);
                  return (
                    <div key={i} className={t.role === "user" ? "bubble-row me" : "bubble-row"}>
                      <span className={t.role === "user" ? "who" : family ? "who who-family" : "who who-tara"} aria-hidden>
                        {t.role === "user" ? <Avatar value={user.avatar} size="sm" /> : family ? family.emoji : <Tara size={52} />}
                      </span>
                      <p className={t.role === "user" ? "chat-bubble me" : family ? "chat-bubble family" : "chat-bubble"}>
                        {t.role === "assistant" && <span className="bubble-name">{family ? family.name : "Teacher Tara"}</span>}
                        {t.content}
                        {t.role === "assistant" && (
                          <button
                            type="button"
                            className="replay"
                            onClick={() => void speakAll([{ text: t.content, who: t.who, once: !t.who }])}
                            aria-label="Hear it again"
                          >
                            🔊
                          </button>
                        )}
                      </p>
                    </div>
                  );
                })}
                {busy && g && (
                  <div className="bubble-row">
                    <span className="who who-tara" aria-hidden>
                      <Tara size={52} />
                    </span>
                    <p className="chat-bubble typing-dots" aria-label="Tara is thinking">
                      <span />
                      <span />
                      <span />
                    </p>
                  </div>
                )}
                <div ref={bottom} />
              </div>

              {error && (
                <p className="feedback bad">
                  {error}{" "}
                  {!g && (
                    <button type="button" className="link-btn" onClick={() => void start()}>
                      Try again
                    </button>
                  )}
                </p>
              )}

              {g && !g.done && (
                <>
                  <MicButton
                    onResult={(text) => void play(text)}
                    disabled={busy}
                    maxSeconds={20}
                    quietMs={2200}
                    label={polite && g.moment ? `Tap and talk to ${g.moment.name}` : "Tap and talk to Tara"}
                    allowTyping={false}
                    listen={listen}
                    hint={[...turns].reverse().find((t) => t.role === "assistant")?.content}
                  />
                  <form className="talk-type" onSubmit={submit}>
                    <input
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      placeholder={`Or type, like “${info.idea}”`}
                      aria-label="Type your answer"
                      maxLength={300}
                    />
                    <button className="btn btn-primary" disabled={busy || !typed.trim()}>
                      Send
                    </button>
                  </form>
                  <p className="game-giveup">
                    <button type="button" className="link-btn small" onClick={() => void play("", true)} disabled={busy}>
                      {game === "polite" ? "Stop for now" : "I give up, tell me!"}
                    </button>
                  </p>
                </>
              )}
            </section>
          )}
        </div>
        {g && (
          <aside className="studio-play-side">
            {g && (
              <section className="card game-board" aria-live="polite">
                <div className="game-board-top">
                  {g.category && <span className="tag">It's {g.category}</span>}
                  {g.hint && <span className="tag warn">💡 {g.hint}</span>}
                  <span className="small muted">
                    {g.done
                      ? "Game over"
                      : g.game === "secret"
                        ? `${left} ${left === 1 ? "question" : "questions"} left`
                        : `${g.talked.filter((t) => t.good).length} good so far`}
                  </span>
                </div>
                <Bar value={g.turn / g.maxTurns} tone="sun" label={`${g.turn} of ${g.maxTurns}`} />
                {g.moment && (
                  <div className="moment">
                    <span className="moment-face" aria-hidden>
                      {g.moment.emoji}
                    </span>
                    <div>
                      <p className="eyebrow">
                        Talking to {g.moment.name} · {g.turn + 1} of {g.maxTurns}
                      </p>
                      <p className="moment-text">{g.moment.text}</p>
                      <p className="small muted">What do you say?</p>
                    </div>
                  </div>
                )}
              </section>
            )}

            {g?.done && (
              <section className={g.won ? "card game-end won" : "card game-end"}>
                {g.won && <Confetti />}
                <span className="game-end-emoji" aria-hidden>
                  {g.won ? "🏆" : "🙂"}
                </span>
                <div>
                  <h2>
                    {g.game === "polite"
                      ? `${g.talked.filter((t) => t.good).length} of ${g.talked.length} good ways to talk`
                      : g.won
                        ? "You got it!"
                        : "Good try!"}
                  </h2>
                  <p className="muted">
                    {g.game === "polite"
                      ? g.won
                        ? "Lovely manners! Please, thank you and sorry are magic words."
                        : "Practise again. Try please, thank you, sorry and excuse me."
                      : g.won
                        ? `It was ${g.answer}. You won in ${g.turn} ${g.turn === 1 ? "try" : "tries"}!`
                        : `It was ${g.answer}. Play again and you'll get the next one!`}
                  </p>
                </div>
                <div className="row-tools">
                  <button type="button" className="btn btn-primary" onClick={() => void start()} disabled={busy}>
                    Play again
                  </button>
                  {polite && (
                    <button type="button" className="btn btn-soft" onClick={choose} disabled={busy}>
                      Talk to someone else
                    </button>
                  )}
                  <Link to="/studio/games" className="btn btn-ghost">
                    Other games
                  </Link>
                </div>
              </section>
            )}
            {g && g.talked.length > 0 && (
              <section className="card game-talked">
                <h2>{g.done ? "How you talked" : "So far"}</h2>
                <TalkedList talked={[...g.talked].reverse()} />
              </section>
            )}
          </aside>
        )}
      </div>
    </Page>
  );
}
