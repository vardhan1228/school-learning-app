// Avatars: a student's photo (compulsory since 2026-12-04, when the user asked for real photos and
// no cartoon pictures; worker/photo.ts) or a teacher's animal emoji, on a round sticker. A student
// whose photo isn't in yet shows a plain outline.
export const ANIMAL_AVATARS = ["🦁", "🐼", "🐯", "🦊", "🐨", "🐸", "🐵", "🦄", "🐰", "🐧", "🐙", "🦖"];
const ANIMAL_BG = ["#fff1c2", "#e6f4ea", "#ffe4cc", "#ffe1ef", "#dbeeff", "#ecfccb", "#fde7d9", "#ece4ff", "#e0f2fe", "#e0e7ff", "#fce7f3", "#d9f7df"];

export const hasPhoto = (value: string) => value.startsWith("photo:");
// "photo:<user id>:<version>" → the photo's address; the version makes a new photo a new URL.
export const photoUrl = (value: string) => {
  const [, id, version] = value.split(":");
  return `/api/photos/${encodeURIComponent(id)}?v=${encodeURIComponent(version ?? "")}`;
};

export function Avatar({ value, size = "sm" }: { value: string; size?: "xs" | "sm" | "md" | "lg" | "xl" }) {
  if (hasPhoto(value))
    return (
      <span className={`avatar avatar-${size} avatar-photo`} aria-hidden>
        <img src={photoUrl(value)} alt="" decoding="async" />
      </span>
    );
  const animal = ANIMAL_AVATARS.indexOf(value);
  if (animal < 0)
    return (
      <span className={`avatar avatar-${size} avatar-none`} aria-hidden>
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="24" r="11" />
          <path d="M12 56c2-11 10-17 20-17s18 6 20 17" />
        </svg>
      </span>
    );
  return (
    <span className={`avatar avatar-${size}`} style={{ background: ANIMAL_BG[animal % ANIMAL_BG.length] }} aria-hidden>
      {value}
    </span>
  );
}
