// Sign in, for parents and teachers. Parents sign in with their child's username and the mobile
// number they gave the teacher, and the child learns on that sign-in. Only teachers can make an
// account here; they make their students' accounts.
import { useState, type FormEvent } from "react";

import { api } from "../api";
import type { User } from "../types";
import { Icon } from "./ui";

// The little yellow sparkle lines either side of the headline, fanning out from it.
function Burst({ right = false }: { right?: boolean }) {
  return (
    <svg className={right ? "auth-burst right" : "auth-burst"} viewBox="0 0 40 48" aria-hidden>
      <g transform={right ? "matrix(-1 0 0 1 40 0)" : undefined}>
        <path d="M30 15 L20 5 M28 24 L11 24 M30 33 L20 43" />
      </g>
    </svg>
  );
}

export function AuthScreen({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [role, setRole] = useState<"parent" | "teacher">("parent");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [teacherCode, setTeacherCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [help, setHelp] = useState(false);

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

  // Parents sign in with their child's username; teachers with their email.
  const parent = role === "parent";
  const pickRole = (r: typeof role) => {
    setRole(r);
    setError("");
    if (r === "parent") setMode("login");
    setPassword("");
  };
  return (
    <div className="auth">
      <div className="auth-scene" aria-hidden />
      <section className="auth-hero">
        <img className="auth-logo" src="/vins-spark-logo.webp" width={1100} height={310} alt="Vins Spark, by Havins Technologies" />
        <h1 className="auth-title">
          <Burst />
          <span>
            <span className="t-learn">Learn,</span> <span className="t-speak">Speak &amp;</span> <span className="t-shine">Shine!</span>
          </span>
          <Burst right />
        </h1>
        <p className="auth-tagline">For Little Learners | KG to Grade 4</p>
        <img className="auth-kids" src="/signin/kids-table.webp" width={1300} height={686} alt="" fetchPriority="high" />
      </section>

      <form className="card auth-card" onSubmit={submit}>
        <div className="segmented" role="tablist" aria-label="Who are you?" data-on={parent ? 0 : 1}>
          <span className="segmented-thumb" aria-hidden />
          <button type="button" role="tab" aria-selected={parent} className={parent ? "on" : ""} onClick={() => pickRole("parent")}>
            Parent
          </button>
          <button type="button" role="tab" aria-selected={!parent} className={parent ? "" : "on"} onClick={() => pickRole("teacher")}>
            Teacher
          </button>
        </div>

        <h2>{mode === "login" ? "Welcome Back!" : "Make a teacher account"}</h2>
        {!parent && <p className="muted auth-sub">{mode === "login" ? "Sign in with your school email." : "You'll need the teacher code from your school."}</p>}

        {mode === "signup" && (
          <label className="field">
            <span className="sr-only">Your name</span>
            <span className="input-wrap">
              <Icon name="user" />
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={40} placeholder="Your name" required />
            </span>
          </label>
        )}
        <label className="field">
          <span className="sr-only">{parent ? "Your child's username" : "Email"}</span>
          <span className="input-wrap">
            <Icon name={parent ? "user" : "mail"} />
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              type={parent ? "text" : "email"}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={parent ? "Your child's username" : "Email"}
              required
            />
          </span>
        </label>
        {parent ? (
          <label className="field">
            <span className="sr-only">Your mobile number</span>
            <span className="input-wrap">
              <Icon name="lock" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="Your mobile number"
                maxLength={16}
                required
              />
            </span>
          </label>
        ) : (
          <label className="field">
            <span className="sr-only">Password</span>
            <span className="input-wrap with-action">
              <Icon name="lock" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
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

        {mode === "signup" && (
          <label className="field">
            <span className="sr-only">Teacher code</span>
            <span className="input-wrap">
              <Icon name="key" />
              <input value={teacherCode} onChange={(e) => setTeacherCode(e.target.value)} autoComplete="off" placeholder="Teacher code" required />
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
              {mode === "login" ? "Login" : "Let's go!"} <Icon name="arrow" />
            </>
          )}
        </button>
        {parent ? (
          <>
            <button type="button" className="auth-forgot" aria-expanded={help} onClick={() => setHelp((h) => !h)}>
              Forgot your login details?
            </button>
            {help && (
              <p className="hint" role="status">
                Please contact your child's teacher.
              </p>
            )}
          </>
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
