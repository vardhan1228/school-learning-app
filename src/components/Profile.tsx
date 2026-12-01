// The student's profile: their picture, class, and all their badges.
import { useState, type FormEvent } from "react";

import { api } from "../api";
import { useApp } from "../state";
import { studentStats } from "../stats";
import { Avatar, AvatarPicker } from "./Avatar";
import { BackLink, Page } from "./ui";

export function Profile() {
  const { user, setUser, course, progress, days, studio } = useApp();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const s = studentStats(course, progress, days, studio);

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { user: updated } = await api.joinClass(code);
      setUser(updated);
      setMessage(`You joined ${updated.className}! 🎉`);
      setCode("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Couldn't join that class.");
    } finally {
      setBusy(false);
    }
  };

  const pickAvatar = async (avatar: string) => {
    try {
      setUser((await api.setAvatar(avatar)).user);
    } catch {
      // The old picture stays.
    }
  };

  return (
    <Page>
      <BackLink to="/" label="Home" />
      <section className="card profile">
        <Avatar value={user.avatar} size="xl" />
        <div>
          <h1>{user.name}</h1>
          <p className="muted">
            Username: <strong>{user.login}</strong>
          </p>
          <p className="muted">
            ⭐ {s.stars} stars · 🚀 Level {s.level} · 🔥 {s.streak} day streak
          </p>
        </div>
      </section>

      <section className="card">
        <h2>My picture</h2>
        <AvatarPicker value={user.avatar} onPick={(a) => void pickAvatar(a)} />
      </section>

      <section className="card">
        <h2>My class</h2>
        <p className="muted">You're in {user.className}. To move to another class, type its code.</p>
        <form className="inline-form" onSubmit={join}>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={8} aria-label="Class code" required />
          <button className="btn btn-primary" disabled={busy}>
            Join class
          </button>
        </form>
        {message && <p className="form-note">{message}</p>}
      </section>

      <section className="card">
        <h2>All my badges</h2>
        <div className="badge-grid">
          {s.badges.map((b) => (
            <div key={b.id} className={b.earned ? "badge earned" : "badge"}>
              <span className="badge-emoji" aria-hidden>
                {b.earned ? b.emoji : "🔒"}
              </span>
              <strong>{b.name}</strong>
              <span className="small muted">{b.how}</span>
            </div>
          ))}
        </div>
      </section>
    </Page>
  );
}
