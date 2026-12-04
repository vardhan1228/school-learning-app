// The teacher types each student's name and their parent's mobile and adds their photo (compulsory:
// the user asked on 2026-12-04); each gets an account in this class with a made-up username and
// password. The passwords are shown once, as login slips to print and hand out.
import { useState, type ClipboardEvent, type FormEvent } from "react";

import { api } from "../../api";
import { APP_NAME } from "../../state";
import type { NewAccount } from "../../types";
import { Avatar } from "../Avatar";
import { photoData, PhotoSlot } from "../Photo";

// Each request hashes its passwords, so names go in small batches.
const BATCH = 5;
const EMPTY_ROWS = 3;

type Row = { name: string; phone: string; photo: Blob | null };
const blank = (): Row => ({ name: "", phone: "", photo: null });

// Same rule as the Worker: an Indian mobile, 10 digits from 6-9, with or without +91 / 0.
export function mobileDigits(raw: string): string {
  const digits = raw.replace(/[\s\-().]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
}

// "+919876543210" → "+91 98765 43210".
export const showMobile = (phone: string) => (phone ? phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2") : "");

// "Riya Sharma, 98765 43210" (or a tab, from a spreadsheet) → a row.
function parseLine(line: string): Row {
  const m = /^(.*?)[\s,;\t]*((?:\+?91[\s-]?|0)?[6-9][\d\s-]{9,13})\s*$/.exec(line.trim());
  return m ? { name: m[1].trim().replace(/[,;]$/, ""), phone: m[2].trim(), photo: null } : { name: line.trim(), phone: "", photo: null };
}

export function AddStudents({
  classId,
  className,
  open,
  onAdded,
  onSlips,
}: {
  classId: string;
  className: string;
  open: boolean;
  onAdded: () => void;
  onSlips: (accounts: NewAccount[] | null) => void;
}) {
  const [show, setShow] = useState(open);
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: EMPTY_ROWS }, blank));
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [accounts, setAccounts] = useState<NewAccount[] | null>(null);
  const filled = rows.filter((r) => r.name.trim() || r.phone.trim() || r.photo);
  const rowProblem = (r: Row) =>
    !r.name.trim() && !r.phone.trim() && !r.photo
      ? ""
      : !r.name.trim()
        ? "Type the student's name."
        : !mobileDigits(r.phone)
          ? "Give the parent's 10-digit mobile."
          : !r.photo
            ? "Add the student's photo."
            : "";
  const missingPhotos = filled.filter((r) => !r.photo).length;

  const edit = (i: number, change: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...change } : r)));

  // Pasting several lines (from a list or a spreadsheet) fills one row per line.
  const paste = (i: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text");
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2 && !/[\t,;]/.test(text)) return;
    e.preventDefault();
    const pasted = lines.map(parseLine);
    setRows((rs) => {
      const kept = rs
        .slice(0, i)
        .concat(pasted, rs.slice(i + 1))
        .filter((r, j, all) => r.name || r.phone || r.photo || j === all.length - 1);
      return kept.length ? kept : [blank()];
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setChecked(true);
    if (!filled.length || filled.some(rowProblem)) return;
    setError("");
    const made: NewAccount[] = [];
    const problems: string[] = [];
    try {
      for (let i = 0; i < filled.length; i += BATCH) {
        setBusy(`Making accounts… ${i} of ${filled.length}`);
        const r = await api.addStudents(
          classId,
          await Promise.all(
            filled.slice(i, i + BATCH).map(async (row) => ({ name: row.name.trim(), parentPhone: row.phone, photo: await photoData(row.photo!) })),
          ),
        );
        made.push(...r.created);
        problems.push(...r.failed.map((f) => `${f.name}: ${f.error}`));
      }
    } catch (err) {
      problems.push(err instanceof Error ? err.message : "Something went wrong.");
    }
    setBusy("");
    if (problems.length) setError(problems.join(" · "));
    // Keep the students who didn't get an account, so the teacher can try them again.
    const done = new Set(made.map((m) => `${m.name}|${m.parentPhone.slice(-10)}`));
    const left = filled.filter((r) => !done.has(`${r.name.trim()}|${mobileDigits(r.phone)}`));
    setRows(left.length ? left : Array.from({ length: EMPTY_ROWS }, blank));
    setChecked(false);
    if (made.length) {
      setAccounts(made);
      onSlips(made);
      onAdded();
    }
  };

  const close = () => {
    setAccounts(null);
    onSlips(null);
  };

  if (accounts) {
    return (
      <section className="card new-accounts">
        <div className="new-accounts-head no-print">
          <div>
            <h2>
              {accounts.length} new {accounts.length === 1 ? "account" : "accounts"} 🎉
            </h2>
            <p className="muted">Print these slips or write them down now. Passwords are only shown once. You can set a new one later from a student's page.</p>
          </div>
          <div className="row-tools">
            <button className="btn btn-primary" onClick={() => window.print()}>
              🖨️ Print login slips
            </button>
            <button className="btn btn-ghost" onClick={close}>
              Done
            </button>
          </div>
        </div>
        {error && <p className="form-error no-print">{error}</p>}
        <div className="slips">
          {accounts.map((a) => (
            <div key={a.id} className="slip">
              <p className="slip-brand">
                ✦ {APP_NAME} · {className}
              </p>
              <p className="slip-name">
                <Avatar value={a.avatar} size="xs" /> {a.name}
              </p>
              <dl>
                <dt>Website</dt>
                <dd>{location.host}</dd>
                <dt>Username</dt>
                <dd className="slip-secret">{a.login}</dd>
                <dt>Password</dt>
                <dd className="slip-secret">{a.password}</dd>
              </dl>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!show) {
    return (
      <div className="row-tools add-toggle">
        <button className="btn btn-primary" onClick={() => setShow(true)}>
          ＋ Add students
        </button>
      </div>
    );
  }

  return (
    <form className="card add-students" onSubmit={submit} noValidate>
      <h2>Add students</h2>
      <p className="muted">
        Add each student's photo, name and their parent's mobile number. The photo is needed for every student: tap 📷 to take one or choose one. Each one gets
        a short username from their name, like <strong>riya42</strong>, and a password to sign in with, and goes straight into {className}. You can also paste a
        list, one student per line, like <strong>Riya Sharma, 98765 43210</strong>, then add the photos.
      </p>
      <div className="student-rows">
        <div className="student-row student-row-head" aria-hidden>
          <span>Photo</span>
          <span>Student's name</span>
          <span>Parent's mobile</span>
          <span />
        </div>
        {rows.map((r, i) => {
          const problem = checked ? rowProblem(r) : "";
          return (
            <div key={i} className={problem ? "student-row bad" : "student-row"}>
              <PhotoSlot
                photo={r.photo}
                onPhoto={(photo) => edit(i, { photo })}
                label={r.name.trim() || `student ${i + 1}`}
                disabled={!!busy}
                missing={checked && !r.photo && !!(r.name.trim() || r.phone.trim())}
              />
              <input
                className="student-name"
                value={r.name}
                onChange={(e) => edit(i, { name: e.target.value })}
                onPaste={paste(i)}
                placeholder={i === 0 ? "e.g. Riya Sharma" : "Student's name"}
                aria-label={`Student ${i + 1} name`}
                maxLength={40}
                disabled={!!busy}
              />
              <input
                className="student-phone"
                value={r.phone}
                onChange={(e) => edit(i, { phone: e.target.value })}
                onPaste={paste(i)}
                placeholder="10-digit mobile"
                aria-label={`Student ${i + 1} parent's mobile`}
                inputMode="tel"
                autoComplete="off"
                maxLength={16}
                disabled={!!busy}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`Remove row ${i + 1}`}
                onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank()]))}
                disabled={!!busy}
              >
                ✕
              </button>
              {problem && <p className="row-problem">{problem}</p>}
            </div>
          );
        })}
      </div>
      <button type="button" className="link-btn" onClick={() => setRows((rs) => [...rs, blank()])} disabled={!!busy}>
        ＋ Add another student
      </button>
      {error && <p className="form-error">{error}</p>}
      {filled.length > 0 && missingPhotos > 0 && (
        <p className="small muted">
          📷 {missingPhotos} {missingPhotos === 1 ? "student still needs a photo" : "students still need a photo"}.
        </p>
      )}
      <div className="row-tools">
        <button className="btn btn-primary" disabled={!filled.length || !!busy}>
          {busy || (filled.length ? `Make ${filled.length} ${filled.length === 1 ? "account" : "accounts"}` : "Make accounts")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setShow(false)} disabled={!!busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
