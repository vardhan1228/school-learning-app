// Sign in. Only teachers can make an account here; they make their students' accounts. Parents
// sign in with their child's username and the mobile number they gave the teacher.
import { useEffect, useState, type FormEvent } from "react";

import { api } from "../api";
import type { Role, User } from "../types";
import { BrandName, Icon, ThemeMenu } from "./ui";

const TARA_HELLO = "Hi! I'm Tara, your speaking tutor. Let's learn together!";

// Tara "types" for a moment before her hello appears (straight away with reduced motion).
function useTaraTyping() {
  const [typing, setTyping] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (!typing) return;
    const t = setTimeout(() => setTyping(false), 1300);
    return () => clearTimeout(t);
  }, [typing]);
  return typing;
}

export function AuthScreen({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [role, setRole] = useState<Role>("student");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [teacherCode, setTeacherCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const taraTyping = useTaraTyping();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { user } =
        mode === "login"
          ? role === "parent"
            ? await api.parentLogin(login, password)
            : await api.login(login, password)
          : await api.signup({ role: "teacher", name, login, password, teacherCode });
      onSignedIn(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const student = role === "student";
  const parent = role === "parent";
  // Students and parents sign in with a username; teachers with their email.
  const byUsername = student || parent;
  const pickRole = (r: Role) => {
    setRole(r);
    setError("");
    if (r !== "teacher") setMode("login");
    setPassword("");
  };
  return (
    <div className="auth">
      <div className="auth-corner">
        <ThemeMenu />
      </div>

      <section className="auth-hero">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden>
            ✦
          </span>
          <BrandName />
        </div>
        <p className="grade-note">
          <span aria-hidden>🎒</span> For LKG, UKG and classes 1 to 4 only
        </p>
        <h1>
          Learn, speak and <span className="shine">shine</span> — one lesson at a time.
        </h1>
        <p className="lead">Fun speaking lessons with a friendly tutor who listens, cheers you on and helps you grow.</p>
        <div className="tutor-hello">
          <span className="tutor-face" aria-hidden>
            👩‍🏫
          </span>
          {taraTyping ? (
            <p className="bubble" aria-label={TARA_HELLO}>
              <span className="typing-dots" aria-hidden>
                <span />
                <span />
                <span />
              </span>
            </p>
          ) : (
            <p className="bubble bubble-in">{TARA_HELLO}</p>
          )}
        </div>
        <ul className="auth-points">
          <li>
            <span aria-hidden>🎧</span> Listen, repeat and speak with your voice
          </li>
          <li>
            <span aria-hidden>⭐</span> Earn stars, badges and streaks
          </li>
          <li>
            <span aria-hidden>🧑‍🏫</span> Teachers see every student's progress
          </li>
        </ul>
        {/* What kids earn, floating beside the text. */}
        <div className="auth-floats" aria-hidden>
          <span className="float-chip one">⭐⭐⭐ Great speaking!</span>
          <span className="float-chip two">🔥 5-day streak</span>
        </div>
      </section>

      <form className="card auth-card" onSubmit={submit}>
        <div className="segmented three" role="tablist" aria-label="Who are you?" data-on={student ? 0 : parent ? 1 : 2}>
          <span className="segmented-thumb" aria-hidden />
          <button type="button" role="tab" aria-selected={student} className={student ? "on" : ""} onClick={() => pickRole("student")}>
            🎒 Student
          </button>
          <button type="button" role="tab" aria-selected={parent} className={parent ? "on" : ""} onClick={() => pickRole("parent")}>
            👪 Parent
          </button>
          <button type="button" role="tab" aria-selected={role === "teacher"} className={role === "teacher" ? "on" : ""} onClick={() => pickRole("teacher")}>
            🧑‍🏫 Teacher
          </button>
        </div>

        <h2>{mode === "login" ? "Welcome back!" : "Make a teacher account"}</h2>
        <p className="muted auth-sub">
          {student
            ? "Use the username and password your teacher gave you."
            : parent
              ? "Use your child's username and the mobile number you gave their teacher."
              : mode === "login"
                ? "Sign in with your school email."
                : "You'll need the teacher code from your school."}
        </p>

        {mode === "signup" && (
          <label className="field">
            <span>Your name</span>
            <span className="input-wrap">
              <Icon name="user" />
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={40} required />
            </span>
          </label>
        )}
        <label className="field">
          <span>{student ? "Username" : parent ? "Your child's username" : "Email"}</span>
          <span className="input-wrap">
            <Icon name={byUsername ? "user" : "mail"} />
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              type={byUsername ? "text" : "email"}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={byUsername ? "e.g. riya42" : "you@school.in"}
              required
            />
          </span>
        </label>
        {parent ? (
          <label className="field">
            <span>Your mobile number</span>
            <span className="input-wrap">
              <Icon name="phone" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="e.g. 98765 43210"
                maxLength={16}
                required
              />
            </span>
          </label>
        ) : (
          <label className="field">
            <span>Password</span>
            <span className="input-wrap with-action">
              <Icon name="lock" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={student ? "e.g. 5831" : undefined}
                minLength={mode === "signup" ? 8 : undefined}
                required
              />
              <button
                type="button"
                className="input-action"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                <Icon name={showPassword ? "eyeOff" : "eye"} />
              </button>
            </span>
          </label>
        )}

        {mode === "signup" && !student && (
          <label className="field">
            <span>Teacher code</span>
            <span className="input-wrap">
              <Icon name="key" />
              <input value={teacherCode} onChange={(e) => setTeacherCode(e.target.value)} autoComplete="off" required />
            </span>
          </label>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? (
            <>
              <span className="btn-spinner" aria-hidden /> Just a moment…
            </>
          ) : (
            <>
              {mode === "login" ? "Sign in" : "Let's go!"} <Icon name="arrow" />
            </>
          )}
        </button>
        {student ? (
          <p className="hint">New here, or forgot your password? Your teacher makes your account and can set a new password.</p>
        ) : parent ? (
          <p className="hint">Can't sign in? Ask your child's teacher to check the username and the mobile number they have for you.</p>
        ) : (
          <p className="switch-mode">
            {mode === "login" ? "New teacher?" : "Already have an account?"}{" "}
            <button type="button" className="link-btn" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}>
              {mode === "login" ? "Make a teacher account" : "Sign in"}
            </button>
          </p>
        )}
      </form>
    </div>
  );
}
