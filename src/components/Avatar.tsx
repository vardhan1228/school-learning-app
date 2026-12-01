// Avatars: a cartoon kid drawn here in SVG, or an animal emoji, on a round coloured sticker.
// Children pick one instead of using a photo. The worker keeps the same list (worker/auth.ts).
import { useId } from "react";

type Hair = "short" | "bob" | "pigtails" | "curly" | "bun" | "cap" | "puffs" | "spiky" | "ponytail" | "side";
type Kid = { skin: string; hair: string; style: Hair; shirt: string; bg: string; glasses?: boolean };

const KIDS: Record<string, Kid> = {
  "kid-1": { skin: "#e9b48a", hair: "#2b1d16", style: "pigtails", shirt: "#ff5fa2", bg: "#ffe1ef" },
  "kid-2": { skin: "#c98b5e", hair: "#1f1612", style: "short", shirt: "#2f8cff", bg: "#dbeeff" },
  "kid-3": { skin: "#f3c9a4", hair: "#7a4a24", style: "bob", shirt: "#ffb703", bg: "#fff1c2" },
  "kid-4": { skin: "#8d5a3b", hair: "#1f1612", style: "curly", shirt: "#22b14c", bg: "#d9f7df" },
  "kid-5": { skin: "#c98b5e", hair: "#2b1d16", style: "bun", shirt: "#8b5cf6", bg: "#ece4ff" },
  "kid-6": { skin: "#f3c9a4", hair: "#5a3a1e", style: "cap", shirt: "#ff8a1f", bg: "#ffe4cc" },
  "kid-7": { skin: "#8d5a3b", hair: "#1f1612", style: "puffs", shirt: "#14b8a6", bg: "#d4f5f2" },
  "kid-8": { skin: "#e9b48a", hair: "#5a3a1e", style: "spiky", shirt: "#ef4444", bg: "#ffe0e0" },
  "kid-9": { skin: "#e9b48a", hair: "#2b1d16", style: "ponytail", shirt: "#84cc16", bg: "#ecfccb" },
  "kid-10": { skin: "#a86c45", hair: "#1f1612", style: "side", shirt: "#4f46e5", bg: "#e0e7ff", glasses: true },
};
export const KID_AVATARS = Object.keys(KIDS);
export const ANIMAL_AVATARS = ["🦁", "🐼", "🐯", "🦊", "🐨", "🐸", "🐵", "🦄", "🐰", "🐧", "🐙", "🦖"];
export const AVATARS = [...KID_AVATARS, ...ANIMAL_AVATARS];
const ANIMAL_BG = ["#fff1c2", "#e6f4ea", "#ffe4cc", "#ffe1ef", "#dbeeff", "#ecfccb", "#fde7d9", "#ece4ff", "#e0f2fe", "#e0e7ff", "#fce7f3", "#d9f7df"];

export function Avatar({ value, size = "sm" }: { value: string; size?: "xs" | "sm" | "md" | "lg" | "xl" }) {
  const kid = KIDS[value];
  const bg = kid?.bg ?? ANIMAL_BG[Math.max(0, ANIMAL_AVATARS.indexOf(value)) % ANIMAL_BG.length];
  return (
    <span className={`avatar avatar-${size}`} style={{ background: bg }} aria-hidden>
      {kid ? <KidFace kid={kid} /> : value}
    </span>
  );
}

// A child's head and shoulders on a 64px grid.
function KidFace({ kid }: { kid: Kid }) {
  const clip = useId();
  const { skin, hair, style, shirt } = kid;
  const fringe = "M17 25 C18 16 25 13 32 13 C39 13 46 16 47 25 C42 21 37 20.5 32 21.5 C27 20.5 22 21 17 25 Z";
  return (
    <svg viewBox="0 0 64 64" className="kid-face">
      <clipPath id={clip}>
        <circle cx="32" cy="32" r="32" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        {/* Hair that falls behind the head. */}
        {style === "bob" && <path d="M14 30 C13 16 22 10.5 32 10.5 C42 10.5 51 16 50 30 L50 42 Q45 45 42 40 L22 40 Q19 45 14 42 Z" fill={hair} />}
        {style === "ponytail" && <ellipse cx="50" cy="32" rx="6" ry="11" transform="rotate(18 50 32)" fill={hair} />}
        {style === "pigtails" && (
          <>
            <ellipse cx="13" cy="33" rx="5.5" ry="8" fill={hair} />
            <ellipse cx="51" cy="33" rx="5.5" ry="8" fill={hair} />
          </>
        )}
        {style === "bun" && <circle cx="32" cy="9" r="6.5" fill={hair} />}
        {style === "puffs" && (
          <>
            <circle cx="18" cy="15" r="7.5" fill={hair} />
            <circle cx="46" cy="15" r="7.5" fill={hair} />
          </>
        )}
        <path d="M8 66 C10 50 21 45 32 45 C43 45 54 50 56 66 Z" fill={shirt} />
        <path d="M26.5 45.5 Q32 51 37.5 45.5" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.85" />
        <rect x="28" y="38" width="8" height="8" rx="3" fill={skin} />
        <circle cx="17" cy="30" r="3.6" fill={skin} />
        <circle cx="47" cy="30" r="3.6" fill={skin} />
        <circle cx="32" cy="29" r="15" fill={skin} />
        {/* Hair in front. */}
        {(style === "bob" || style === "pigtails" || style === "bun" || style === "ponytail") && <path d={fringe} fill={hair} />}
        {(style === "short" || style === "cap" || style === "puffs") && (
          <path d="M16.5 28 C16 18 23 12.5 32 12.5 C41 12.5 48 18 47.5 28 C45 23 41 21 36 21 C33 23 27 23 24 21 C21 22 18 24 16.5 28 Z" fill={hair} />
        )}
        {style === "side" && <path d="M16.5 29 C15.5 17 23 12 32 12 C42 12 48.5 17.5 47.5 29 C46 24 44 21.5 41 20 C35 23 26 21 21 23 C19 24.5 17.5 26.5 16.5 29 Z" fill={hair} />}
        {style === "curly" &&
          [
            [18.5, 25, 5],
            [21.5, 18, 5.5],
            [28, 14, 6],
            [36, 13.5, 6],
            [43, 17.5, 5.5],
            [46, 25, 4.8],
          ].map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill={hair} />)}
        {style === "spiky" && <path d="M16.5 28 L17 19 L21 20 L22 12 L27 16 L30 9 L34 15 L39 10 L41 17 L46 15 L45.5 21 L48 22 L47.5 28 C44 22 38 20.5 32 21 C26 20.5 20 22 16.5 28 Z" fill={hair} />}
        {style === "cap" && (
          <>
            <path d="M16 24 C16 14 24 10 32 10 C40 10 48 14 48 24 Z" fill="#ef4444" />
            <path d="M30 22.5 H53 Q55.5 22.5 55.5 25 Q55.5 27 53 27 H30 Z" fill="#dc2626" />
            <circle cx="32" cy="10.5" r="1.8" fill="#fca5a5" />
          </>
        )}
        {style === "pigtails" && (
          <>
            <circle cx="16" cy="25" r="2.6" fill="#ff5fa2" />
            <circle cx="48" cy="25" r="2.6" fill="#ff5fa2" />
          </>
        )}
        {style === "ponytail" && <circle cx="43" cy="17" r="2.8" fill="#ffd166" />}
        <ellipse cx="26.5" cy="30" rx="2.1" ry="2.7" fill="#2b2350" />
        <ellipse cx="37.5" cy="30" rx="2.1" ry="2.7" fill="#2b2350" />
        <circle cx="27.3" cy="29" r="0.8" fill="#fff" />
        <circle cx="38.3" cy="29" r="0.8" fill="#fff" />
        {kid.glasses && (
          <g stroke="#2b2350" strokeWidth="1.3" fill="none">
            <circle cx="26.5" cy="30" r="4.4" />
            <circle cx="37.5" cy="30" r="4.4" />
            <path d="M30.9 30 h2.2" />
          </g>
        )}
        <ellipse cx="22.5" cy="35" rx="2.8" ry="1.8" fill="#ff7a90" opacity="0.45" />
        <ellipse cx="41.5" cy="35" rx="2.8" ry="1.8" fill="#ff7a90" opacity="0.45" />
        <path d="M28.5 35.5 Q32 40 35.5 35.5 Z" fill="#8a2c3b" stroke="#8a2c3b" strokeWidth="1" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// The picker on the profile and parent pages: kids first, then animals.
export function AvatarPicker({ value, onPick, disabled }: { value: string; onPick: (avatar: string) => void; disabled?: boolean }) {
  const pick = (list: string[]) => (
    <div className="avatar-grid">
      {list.map((a, i) => (
        <button
          key={a}
          type="button"
          className={a === value ? "avatar-pick on" : "avatar-pick"}
          onClick={() => onPick(a)}
          aria-pressed={a === value}
          aria-label={KIDS[a] ? `Cartoon kid ${i + 1}` : `Animal ${a}`}
          disabled={disabled}
        >
          <Avatar value={a} size="md" />
        </button>
      ))}
    </div>
  );
  return (
    <>
      <p className="label">Kids</p>
      {pick(KID_AVATARS)}
      <p className="label avatar-group">Animals</p>
      {pick(ANIMAL_AVATARS)}
    </>
  );
}
