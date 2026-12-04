// Leave requests (the user asked for them on 2026-12-04). A parent, in their Overview, asks the class
// teacher for their child to be away for some days, with a reason, and sees each answer; one still
// waiting can be taken back. The teacher, on their dashboard, approves or rejects each one, with an
// optional note back; rejecting asks twice ("Do you want to reject…?", then "Are you sure?").
import { useEffect, useState, type FormEvent } from "react";

import { api } from "../api";
import { localDay } from "../stats";
import type { LeaveRequest, LeaveStatus } from "../types";
import { Avatar } from "./Avatar";
import { ErrorBox, Icon } from "./ui";

const STATUS: Record<LeaveStatus, string> = { pending: "Waiting for the teacher", approved: "Approved", rejected: "Rejected" };
const noon = (day: string) => new Date(`${day}T12:00:00`);
const shortDate = (day: string) => noon(day).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const addDays = (day: string, n: number) => localDay(new Date(noon(day).getTime() + n * 86_400_000));
const dayCount = (r: Pick<LeaveRequest, "from" | "to">) => Math.round((noon(r.to).getTime() - noon(r.from).getTime()) / 86_400_000) + 1;
export const leaveDates = (r: Pick<LeaveRequest, "from" | "to">) => {
  const n = dayCount(r);
  return `${shortDate(r.from)}${n > 1 ? ` – ${shortDate(r.to)}` : ""} · ${n} ${n === 1 ? "day" : "days"}`;
};
const sentOn = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

// The line under "Leave requests" in the parent's menu.
export function leaveNote(requests: LeaveRequest[] | null): string {
  if (!requests) return " ";
  const waiting = requests.filter((r) => r.status === "pending").length;
  if (waiting) return `${waiting} waiting for an answer`;
  return requests.length ? `Last one ${requests[0].status}` : "Ask the teacher for leave";
}

export function ParentLeave({
  requests,
  onChange,
  first,
  teacher,
}: {
  requests: LeaveRequest[] | null;
  onChange: (r: LeaveRequest[]) => void;
  first: string;
  teacher: string | null | undefined;
}) {
  const today = localDay(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [takingBack, setTakingBack] = useState<string | null>(null);
  const who = teacher ?? "the class teacher";

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSent(false);
    try {
      onChange((await api.askLeave(from, to < from ? from : to, reason)).requests);
      setReason("");
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the request.");
    } finally {
      setBusy(false);
    }
  };
  const takeBack = async (id: string) => {
    setError("");
    try {
      onChange((await api.cancelLeave(id)).requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't take it back.");
    } finally {
      setTakingBack(null);
    }
  };

  return (
    <>
      <form className="card leave-form" onSubmit={send}>
        <h2>Ask for leave</h2>
        <p className="muted small">
          Send a request to {who} for {first} to be away from school. You'll see the answer here.
        </p>
        <div className="leave-days">
          <label className="field">
            <span>First day</span>
            <input
              type="date"
              value={from}
              min={addDays(today, -30)}
              max={addDays(today, 180)}
              onChange={(e) => {
                setFrom(e.target.value);
                if (e.target.value > to) setTo(e.target.value);
              }}
              required
            />
          </label>
          <label className="field">
            <span>Last day</span>
            <input type="date" value={to} min={from} max={addDays(from, 29)} onChange={(e) => setTo(e.target.value)} required />
          </label>
        </div>
        {from && to >= from && <p className="leave-count small muted">{leaveDates({ from, to })}</p>}
        <label className="field">
          <span>Reason</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder={`For example: ${first} has a fever and the doctor said to rest for two days.`}
            required
          />
        </label>
        {error && <ErrorBox message={error} />}
        {sent && (
          <p className="leave-sent" role="status">
            <Icon name="check" /> Sent to {who}.
          </p>
        )}
        <button className="btn btn-primary" disabled={busy || reason.trim().length < 3 || !from}>
          {busy ? "Sending…" : "Send request"}
        </button>
      </form>

      <section className="card">
        <h2>My requests</h2>
        {!requests ? (
          <p className="muted small">Loading…</p>
        ) : requests.length === 0 ? (
          <p className="muted small">No leave requests yet.</p>
        ) : (
          <ul className="leave-list">
            {requests.map((r) => (
              <li key={r.id} className={`leave-item is-${r.status}`}>
                <div className="leave-item-head">
                  <strong>{leaveDates(r)}</strong>
                  <span className={`leave-status is-${r.status}`}>{STATUS[r.status]}</span>
                </div>
                <p className="leave-reason">{r.reason}</p>
                {r.note && (
                  <p className="leave-note">
                    <span>{teacher ?? "Teacher"}:</span> {r.note}
                  </p>
                )}
                <p className="small muted">
                  Sent {sentOn(r.createdAt)}
                  {r.decidedAt && ` · answered ${sentOn(r.decidedAt)}`}
                </p>
                {r.status === "pending" &&
                  (takingBack === r.id ? (
                    <div className="leave-confirm" role="alertdialog" aria-label="Take back this request?">
                      <p>Take back this request?</p>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => void takeBack(r.id)}>
                        Yes, take it back
                      </button>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => setTakingBack(null)}>
                        No
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => setTakingBack(r.id)}>
                      Take back
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// The teacher's card for one class: its waiting requests, then the ones answered lately. Requests
// only ever reach the child's own class (the user asked, 2026-12-04).
export function TeacherLeave({ classId, className, onChange }: { classId: string; className: string; onChange?: (waiting: number) => void }) {
  const [requests, setRequests] = useState<LeaveRequest[] | null>(null);
  const [error, setError] = useState("");
  const [showDone, setShowDone] = useState(false);
  const load = () => {
    setError("");
    api.leave(classId).then(
      (r) => setRequests(r.requests),
      (e: Error) => setError(e.message),
    );
  };
  useEffect(load, [classId]);
  const waitingCount = requests?.filter((r) => r.status === "pending").length;
  useEffect(() => {
    if (waitingCount !== undefined) onChange?.(waitingCount);
  }, [waitingCount]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!requests || requests.length === 0) return null;
  const waiting = requests.filter((r) => r.status === "pending");
  const done = requests.filter((r) => r.status !== "pending");

  return (
    <section className="card leave-card" aria-labelledby="leave-title">
      <h2 id="leave-title">
        <Icon name="calendar" /> Leave requests <span className="leave-class">{className}</span>
        {waiting.length > 0 && <span className="leave-badge">{waiting.length} waiting</span>}
      </h2>
      {waiting.length === 0 ? (
        <p className="muted small">No requests waiting. Answered ones from the last 30 days are below.</p>
      ) : (
        <ul className="leave-list">
          {waiting.map((r) => (
            <PendingLeave key={r.id} request={r} onDone={setRequests} />
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            {showDone ? "Hide answered requests" : `Answered requests (${done.length})`}
          </button>
          {showDone && (
            <ul className="leave-list leave-done">
              {done.map((r) => (
                <li key={r.id} className={`leave-item is-${r.status}`}>
                  <div className="leave-item-head">
                    <Who request={r} />
                    <span className={`leave-status is-${r.status}`}>{STATUS[r.status]}</span>
                  </div>
                  <p className="small muted">{leaveDates(r)}</p>
                  <p className="leave-reason">{r.reason}</p>
                  {r.note && (
                    <p className="leave-note">
                      <span>Your note:</span> {r.note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Who({ request }: { request: LeaveRequest }) {
  return (
    <span className="leave-who">
      <Avatar value={request.student?.avatar ?? ""} size="xs" />
      <strong>{request.student?.name}</strong>
    </span>
  );
}

// One waiting request. Reject asks twice before it's sent.
function PendingLeave({ request, onDone }: { request: LeaveRequest; onDone: (r: LeaveRequest[]) => void }) {
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState<0 | 1 | 2>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = request.student?.name.split(" ")[0] ?? "the child";

  const decide = async (status: "approved" | "rejected") => {
    setBusy(true);
    setError("");
    try {
      onDone((await api.decideLeave(request.id, status, note)).requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the answer.");
      setBusy(false);
      setRejecting(0);
    }
  };

  return (
    <li className="leave-item is-pending">
      <div className="leave-item-head">
        <Who request={request} />
        <span className="small muted">Sent {sentOn(request.createdAt)}</span>
      </div>
      <p className="leave-when">
        <Icon name="calendar" /> {leaveDates(request)}
      </p>
      <p className="leave-reason">{request.reason}</p>
      <input
        className="leave-note-input"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={300}
        placeholder={`Note to ${first}'s parent (optional)`}
        aria-label={`Note to ${first}'s parent`}
        disabled={busy}
      />
      {error && <ErrorBox message={error} />}
      {rejecting === 0 ? (
        <div className="leave-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void decide("approved")} disabled={busy}>
            <Icon name="check" /> Approve
          </button>
          <button type="button" className="btn btn-soft btn-sm leave-reject" onClick={() => setRejecting(1)} disabled={busy}>
            Reject
          </button>
        </div>
      ) : (
        <div className="leave-confirm" role="alertdialog" aria-label={rejecting === 1 ? "Do you want to reject?" : "Are you sure?"}>
          <p>
            {rejecting === 1
              ? `Do you want to reject ${first}'s leave request?`
              : `Are you sure? ${first}'s parent will see that the leave was rejected. This can't be undone.`}
          </p>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => (rejecting === 1 ? setRejecting(2) : void decide("rejected"))} disabled={busy}>
            {rejecting === 1 ? "Yes, reject" : busy ? "Rejecting…" : "Yes, I'm sure"}
          </button>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setRejecting(0)} disabled={busy}>
            No, go back
          </button>
        </div>
      )}
    </li>
  );
}
