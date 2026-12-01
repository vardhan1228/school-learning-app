// Students need a class: this is all they see until they type their teacher's class code.
import { useState, type FormEvent } from "react";

import { api } from "../api";
import type { User } from "../types";
import { Avatar } from "./Avatar";
import { BrandMark, BrandName } from "./ui";

export function JoinClass({ user, onJoined, onSignOut }: { user: User; onJoined: (user: User) => void; onSignOut: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onJoined((await api.joinClass(code)).user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't join that class.");
      setBusy(false);
    }
  };

  return (
    <main className="join-gate">
      <form className="card join-card" onSubmit={join}>
        <div className="brand">
          <BrandMark />
          <BrandName />
        </div>
        <Avatar value={user.avatar} size="xl" />
        <h1>Hi {user.name.split(" ")[0]}! Join your class</h1>
        <p className="muted">Type the class code your teacher gave you. Then you can start your lessons.</p>
        <input
          className="code-input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ABC123"
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-label="Class code"
          required
          autoFocus
        />
        {error && <p className="feedback bad">{error}</p>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy || code.trim().length < 4}>
          {busy ? "Joining…" : "Join class"}
        </button>
        <button type="button" className="link-btn small" onClick={onSignOut}>
          Not you? Sign out
        </button>
      </form>
    </main>
  );
}
