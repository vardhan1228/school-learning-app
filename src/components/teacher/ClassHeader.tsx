// The top of every class page: back to classes, the class name (and its join code on the
// overview), page actions, and tabs for the class's overview, attendance and marks.
import { useEffect, useState, type ReactNode } from "react";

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
  active,
  children,
}: {
  classId: string;
  name: string;
  code?: string;
  active: (typeof TABS)[number]["id"];
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => rememberClass(classId), [classId]);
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
