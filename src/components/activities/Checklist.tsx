// Skills I built: the child ticks what they can do now.
import { useState } from "react";

import { sounds } from "../../sounds";
import type { Activity, Finish } from "../../types";

export function Checklist({ activity, onFinish }: { activity: Activity<"checklist">; onFinish: Finish }) {
  const { items } = activity.data;
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  const count = checked.filter(Boolean).length;

  const toggle = (i: number) => {
    if (!checked[i]) sounds.right();
    setChecked((c) => c.map((v, j) => (j === i ? !v : v)));
  };

  return (
    <div className="checklist">
      {items.map((item, i) => (
        <button key={item.text} type="button" className={checked[i] ? "check-item on" : "check-item"} onClick={() => toggle(i)} aria-pressed={checked[i]}>
          <span className="emoji-md" aria-hidden>
            {item.emoji}
          </span>
          <span className="check-text">{item.text}</span>
          <span className="check-box" aria-hidden>
            {checked[i] ? "✓" : ""}
          </span>
        </button>
      ))}
      <div className="finish-row">
        <span className="muted">
          {count} of {items.length} skills
        </span>
        <button
          className="btn btn-primary"
          onClick={() => onFinish(Math.round((count / items.length) * 100), items.filter((_, i) => checked[i]).map((it) => it.text).join(" · "))}
        >
          Save my skills
        </button>
      </div>
    </div>
  );
}
