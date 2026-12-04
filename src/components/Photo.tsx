// Adding a child's photo (compulsory since 2026-12-04; the user asked for a real photo of every
// student and no cartoon pictures). The browser crops it to a square around the face area and
// shrinks it to a small JPEG before it goes to the worker (worker/photo.ts).
import { useRef, useState } from "react";

import type { User } from "../types";
import { Avatar } from "./Avatar";
import { BrandLogo } from "./ui";

const SIDE = 360;

// A square from the photo: the middle across, and a little above the middle down, where a face
// usually is in a portrait photo.
async function squareJpeg(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => {
    throw new Error("That isn't a photo. Try another one.");
  });
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) * 0.3, side, side, 0, 0, SIDE, SIDE);
  img.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("Couldn't read that photo. Try another one.");
  return blob;
}

// "Take a photo" (the front camera on phones) and "Choose a photo" buttons. `save` sends the JPEG.
export function PhotoButtons({ save, again = false }: { save: (photo: Blob) => Promise<unknown>; again?: boolean }) {
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const picked = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await save(await squareJpeg(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the photo. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-buttons">
      <div className="row-center">
        <button type="button" className="btn btn-primary" onClick={() => camera.current?.click()} disabled={busy}>
          📷 {again ? "Take a new photo" : "Take a photo"}
        </button>
        <button type="button" className="btn btn-soft" onClick={() => files.current?.click()} disabled={busy}>
          🖼️ Choose a photo
        </button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => void picked(e.currentTarget)} />
      <input ref={files} type="file" accept="image/*" hidden onChange={(e) => void picked(e.currentTarget)} />
      {busy && <p className="small muted">Saving the photo…</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

// Shown after sign-in until the child has a photo; nothing else opens before it.
export function PhotoGate({ user, save, onSignOut }: { user: User; save: (photo: Blob) => Promise<unknown>; onSignOut: () => void }) {
  const first = user.name.split(" ")[0];
  const parent = user.role === "parent";
  return (
    <main className="join-gate">
      <section className="card join-card photo-gate">
        <BrandLogo />
        <Avatar value={user.avatar} size="xl" />
        <h1>{parent ? `Add ${first}'s photo` : "Add your photo"}</h1>
        <p className="muted">
          Every child needs a photo, so the teacher knows who's who. Take a clear photo of {parent ? `${first}'s` : "your"} face, looking at the camera.
        </p>
        <PhotoButtons save={save} />
        <button type="button" className="link-btn small" onClick={onSignOut}>
          Sign out
        </button>
      </section>
    </main>
  );
}
