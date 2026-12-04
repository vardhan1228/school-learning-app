// The top of every class page: back to classes, the class name and its class teacher (and its
// join code on the overview), page actions, and tabs for the class's overview, attendance and marks.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { api } from "../../api";
import { classLabel, rememberClassInfo } from "../../classInfo";
import { Link } from "../../router";
import { BackLink, Icon } from "../ui";
import { rememberClass } from "./OpenClass";

const TABS = [
  { id: "overview", label: "Overview", icon: "grid", path: "" },
  { id: "attendance", label: "Attendance", icon: "calendar", path: "/attendance" },
  { id: "marks", label: "Marks", icon: "clipboard", path: "/marks" },
] as const;

export function ClassHeader({
  classId,
  name,
  code,
  teacherName,
  onSaved,
  active,
  children,
}: {
  classId: string;
  name: string;
  code?: string;
  teacherName?: string | null;
  onSaved?: (c: { name: string; teacherName: string | null }) => void;
  active: (typeof TABS)[number]["id"];
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => rememberClass(classId), [classId]);
  useEffect(() => {
    if (teacherName !== undefined) rememberClassInfo({ id: classId, name, teacherName });
  }, [classId, name, teacherName]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The code is on screen to read out anyway.
    }
  };
  return (
    <header className="class-header no-print">
      <BackLink to="/" label="Classes" />
      <div className="class-header-top">
        <div className="class-header-title">
          <p className="eyebrow">Class</p>
          <h1>{name}</h1>
          {teacherName !== undefined && <ClassTeacher classId={classId} name={name} teacherName={teacherName} onSaved={onSaved} />}
        </div>
        <div className="class-header-side">
          {code && (
            <button type="button" className="code-chip" onClick={() => void copy()} title="Copy the join code">
              <span className="muted">Join code</span>
              <strong>{code}</strong>
              <span className="code-chip-icon">{copied ? <Icon name="check" /> : <Icon name="copy" />}</span>
            </button>
          )}
          {children}
        </div>
      </div>
      <nav className="class-tabs" aria-label={`${name} pages`}>
        {TABS.map((t) => (
          <Link key={t.id} to={`/class/${classId}${t.path}`} className={t.id === active ? "on" : ""} aria-current={t.id === active ? "page" : undefined}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

// "Class teacher: Lakshmi" under a class's name, with Edit to change the class's name and its class
// teacher (the user asked on 2026-12-04 for each class's own teacher, not the account's name).
export function ClassTeacher({
  classId,
  name,
  teacherName,
  onSaved,
}: {
  classId: string;
  name: string;
  teacherName: string | null;
  onSaved?: (c: { name: string; teacherName: string | null }) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [className, setClassName] = useState(name);
  const [teacher, setTeacher] = useState(teacherName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = () => {
    setClassName(name);
    setTeacher(teacherName ?? "");
    setError("");
    setEditing(true);
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.updateClass(classId, className, teacher);
      rememberClassInfo({ id: classId, name: r.class.name, teacherName: r.class.teacherName });
      onSaved?.({ name: r.class.name, teacherName: r.class.teacherName });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save it.");
    } finally {
      setBusy(false);
    }
  };

  if (editing)
    return (
      <form className="class-teacher-form" onSubmit={save}>
        <label className="field">
          <span>Class</span>
          <input value={className} onChange={(e) => setClassName(e.target.value)} maxLength={60} placeholder="2A" required autoFocus />
        </label>
        <label className="field">
          <span>Class teacher</span>
          <input value={teacher} onChange={(e) => setTeacher(e.target.value)} maxLength={60} placeholder="Mrs Lakshmi" required />
        </label>
        <div className="class-teacher-actions">
          <button className="btn btn-primary btn-sm" disabled={busy || !className.trim() || !teacher.trim()}>
            {busy ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)} disabled={busy}>
            Cancel
          </button>
        </div>
        {error && <p className="small danger-text">{error}</p>}
      </form>
    );
  return (
    <p className="class-teacher">
      <Icon name="user" />
      <span>
        {classLabel(name)} · Class teacher: {teacherName ? <strong>{teacherName}</strong> : <em>not added yet</em>}
      </span>
      {onSaved && (
        <button type="button" className="btn btn-soft btn-sm" onClick={open}>
          <Icon name="pencil" /> {teacherName ? "Edit" : "Add the class teacher"}
        </button>
      )}
    </p>
  );
}
