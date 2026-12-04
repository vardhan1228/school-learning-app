// Adding a child's photo (the user asked for a real photo of every student and no cartoon pictures
// on 2026-12-04; only the teacher adds it, when adding the student, and can change it from the
// student's page). After picking one,
// the teacher crops it: drag to move it and zoom (slider, mouse wheel or pinch) until the face fills
// the circle. The browser then makes a small square JPEG for the worker (worker/photo.ts).
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const SIDE = 360;

const MAX_ZOOM = 4;

// The crop box: the photo fills a square, and the child's face should fill the circle in it.
function Cropper({ file, onCrop, onCancel }: { file: File; onCrop: (photo: Blob) => void; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState("");
  const [side, setSide] = useState(300);
  // zoom 1 = the photo just covers the square; x, y = where its top-left corner is, in px.
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => setImg(image);
    image.onerror = () => setError("That isn't a photo. Try another one.");
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // The square's size, and the photo centred in it to start with.
  useEffect(() => {
    if (!img || !box.current) return;
    const v = box.current.clientWidth;
    const s = v / Math.min(img.naturalWidth, img.naturalHeight);
    setSide(v);
    setView({ zoom: 1, x: (v - img.naturalWidth * s) / 2, y: (v - img.naturalHeight * s) * 0.3 });
  }, [img]);

  const base = img ? side / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  // Keeps the photo covering the whole square.
  const fit = (zoom: number, x: number, y: number) => {
    if (!img) return { zoom, x, y };
    const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
    const s = base * z;
    return { zoom: z, x: Math.min(0, Math.max(side - img.naturalWidth * s, x)), y: Math.min(0, Math.max(side - img.naturalHeight * s, y)) };
  };
  // Zooms around the middle of the square.
  const zoomTo = (zoom: number) =>
    setView((v) => {
      const z = Math.min(MAX_ZOOM, Math.max(1, zoom));
      const k = z / v.zoom;
      return fit(z, side / 2 - (side / 2 - v.x) * k, side / 2 - (side / 2 - v.y) * k);
    });

  const down = (e: ReactPointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch.current = 0;
  };
  const move = (e: ReactPointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current) zoomTo(view.zoom * (d / pinch.current));
      pinch.current = d;
      return;
    }
    setView((v) => fit(v.zoom, v.x + e.clientX - last.x, v.y + e.clientY - last.y));
  };
  const up = (e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId);
    pinch.current = 0;
  };

  const crop = () => {
    if (!img) return;
    const s = base * view.zoom;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    canvas.getContext("2d")!.drawImage(img, -view.x / s, -view.y / s, side / s, side / s, 0, 0, SIDE, SIDE);
    canvas.toBlob((blob) => (blob ? onCrop(blob) : setError("Couldn't read that photo. Try another one.")), "image/jpeg", 0.85);
  };

  return (
    <div className="crop-backdrop" role="dialog" aria-modal="true" aria-labelledby="crop-title">
      <div className="crop-card">
        <h2 id="crop-title">Fit the face in the circle</h2>
        <p className="small muted">Drag the photo to move it. Zoom in so the face fills the circle.</p>
        <div
          ref={box}
          className="crop-box"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onWheel={(e) => zoomTo(view.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}
        >
          {img && (
            <img
              src={img.src}
              alt=""
              draggable={false}
              style={{
                width: img.naturalWidth * base * view.zoom,
                height: img.naturalHeight * base * view.zoom,
                transform: `translate(${view.x}px, ${view.y}px)`,
              }}
            />
          )}
          <span className="crop-ring" aria-hidden />
        </div>
        <label className="crop-zoom">
          <span aria-hidden>➖</span>
          <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} onChange={(e) => zoomTo(Number(e.target.value))} aria-label="Zoom" />
          <span aria-hidden>➕</span>
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="row-center">
          <button type="button" className="btn btn-primary" onClick={crop} disabled={!img}>
            ✓ Use this photo
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// "Take a photo" (the front camera on phones) and "Choose a photo" buttons. `save` sends the JPEG.
export function PhotoButtons({ save, again = false }: { save: (photo: Blob) => Promise<unknown>; again?: boolean }) {
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const picked = (input: HTMLInputElement) => {
    const chosen = input.files?.[0];
    input.value = "";
    setError("");
    if (chosen) setFile(chosen);
  };

  const cropped = async (photo: Blob) => {
    setFile(null);
    setBusy(true);
    try {
      await save(photo);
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
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => picked(e.currentTarget)} />
      <input ref={files} type="file" accept="image/*" hidden onChange={(e) => picked(e.currentTarget)} />
      {file && <Cropper file={file} onCrop={(photo) => void cropped(photo)} onCancel={() => setFile(null)} />}
      {busy && <p className="small muted">Saving the photo…</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

// A round photo spot in a form (adding students, where the photo is compulsory: the user asked on
// 2026-12-04): tap it to take or choose a photo (phones offer the camera or the library), fit the
// face in the circle, and it shows in the spot. `onPhoto` gets the small square JPEG.
export function PhotoSlot({
  photo,
  onPhoto,
  label,
  disabled = false,
  missing = false,
}: {
  photo: Blob | null;
  onPhoto: (photo: Blob) => void;
  label: string;
  disabled?: boolean;
  missing?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const url = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return (
    <>
      <button
        type="button"
        className={`photo-slot${photo ? " has" : ""}${missing ? " missing" : ""}`}
        onClick={() => input.current?.click()}
        disabled={disabled}
        aria-label={photo ? `Change the photo of ${label}` : `Add the photo of ${label}`}
      >
        {photo ? <img src={url} alt="" /> : <span aria-hidden>📷</span>}
        <small>{photo ? "Change" : "Photo"}</small>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const chosen = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (chosen) setFile(chosen);
        }}
      />
      {file && (
        <Cropper
          file={file}
          onCrop={(b) => {
            setFile(null);
            onPhoto(b);
          }}
          onCancel={() => setFile(null)}
        />
      )}
    </>
  );
}

// The photo as text, to send in JSON with the student's name.
export const photoData = (photo: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(new Error("Couldn't read the photo. Add it again."));
    reader.readAsDataURL(photo);
  });
