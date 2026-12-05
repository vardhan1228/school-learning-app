// The progress card as a picture to download (the user asked for a download button, 2026-12-04):
// drawn straight onto a canvas, A4-shaped, with the child's photo, their details, every exam's
// marks in a lined table and their learning in the app. A PNG shares easily on WhatsApp.
import { fmt, GRADE_SCALE, PASS_PERCENT, type Result } from "./marks";
import type { StudentExam } from "./types";

export type CardData = {
  name: string;
  login: string;
  className: string;
  teacher: string;
  photo: string | null;
  attendance: string;
  year: string;
  exams: StudentExam[];
  results: Result[];
  // Each subject's average percentage over every exam.
  averages: Record<string, number | null>;
  learning: [label: string, value: string][];
};

const W = 1240;
const PAD = 70;
const INK = "#2a2254";
const PURPLE = "#6d28d9";
const SOFT = "#f3effe";
const LINE = "#cbbdf3";
const RED = "#dc2626";
const HEAD = "'Plus Jakarta Sans', system-ui, sans-serif";
const BODY = "'Plus Jakarta Sans', system-ui, sans-serif";

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

// The latest exams, as many as fit across the page.
export const MAX_EXAMS_IN_PICTURE = 5;

export async function drawProgressCard(d: CardData): Promise<Blob> {
  await Promise.all([document.fonts.load(`800 40px ${HEAD}`), document.fonts.load(`700 20px ${BODY}`), document.fonts.load(`900 20px ${BODY}`)]).catch(
    () => undefined,
  );
  const [logo, photo] = await Promise.all([load("/vins-spark-logo.webp"), d.photo ? load(d.photo) : Promise.resolve(null)]);
  const exams = d.exams.slice(-MAX_EXAMS_IN_PICTURE);
  const skip = d.exams.length - exams.length;
  const subjects = [...new Set(exams.flatMap((e) => e.subjects.map((x) => x.name)))];
  const H = Math.max(1754, 1080 + (subjects.length + 5) * 54);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = PURPLE;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(28, 28, W - 56, H - 56, 28);
  c.stroke();
  c.strokeStyle = LINE;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(42, 42, W - 84, H - 84, 20);
  c.stroke();

  const text = (s: string, x: number, y: number, font: string, color = INK, align: CanvasTextAlign = "left", max?: number) => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    let out = s;
    if (max) while (out.length > 1 && c.measureText(out).width > max) out = out.slice(0, -2) + "…";
    c.fillText(out, x, y);
  };
  const cell = (x: number, y: number, w: number, h: number, fill?: string) => {
    if (fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    c.strokeStyle = LINE;
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
  };

  // The top: logo, title and the photo.
  if (logo) c.drawImage(logo, PAD, 66, 340, (340 * logo.height) / logo.width);
  text("Progress Card", PAD, 232, `800 60px ${HEAD}`, PURPLE);
  text(`Academic year ${d.year}`, PAD, 284, `700 26px ${BODY}`, "#6b5fa8");
  const ph = 200;
  const px = W - PAD - ph;
  const py = 66;
  c.save();
  c.beginPath();
  c.roundRect(px, py, ph, ph, 26);
  c.clip();
  if (photo) {
    const side = Math.min(photo.width, photo.height);
    c.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, px, py, ph, ph);
  } else {
    c.fillStyle = SOFT;
    c.fillRect(px, py, ph, ph);
    text("Photo", px + ph / 2, py + ph / 2, `700 26px ${BODY}`, "#a99ad6", "center");
  }
  c.restore();
  c.strokeStyle = PURPLE;
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(px, py, ph, ph, 26);
  c.stroke();

  // The child's details: three rows of two label/value pairs.
  let y = 330;
  const iw = W - PAD * 2;
  const lw = 190;
  const vw = iw / 2 - lw;
  const info: [string, string][] = [
    ["Name", d.name],
    ["Class", d.className],
    ["Username", d.login],
    ["Class teacher", d.teacher],
    ["Attendance", d.attendance],
    ["Date", new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })],
  ];
  info.forEach(([label, value], i) => {
    const x = PAD + (i % 2) * (iw / 2);
    const ry = y + Math.floor(i / 2) * 58;
    cell(x, ry, lw, 58, SOFT);
    cell(x + lw, ry, vw, 58);
    text(label, x + 16, ry + 29, `800 22px ${BODY}`, "#5b4b9a");
    text(value, x + lw + 16, ry + 29, `800 24px ${BODY}`, INK, "left", vw - 28);
  });
  y += 3 * 58 + 60;

  // Marks: subjects down the side, exams across, then each subject's average.
  text("Marks", PAD, y, `800 36px ${HEAD}`, PURPLE);
  if (skip > 0) text(`The latest ${exams.length} exams`, W - PAD, y, `700 20px ${BODY}`, "#6b5fa8", "right");
  y += 34;
  if (!exams.length) {
    cell(PAD, y, iw, 90, SOFT);
    text("No exams yet. Marks show here as soon as the teacher enters them.", W / 2, y + 45, `700 24px ${BODY}`, "#6b5fa8", "center");
    y += 90;
  } else {
    const sw = 230;
    const aw = 150;
    const ew = (iw - sw - aw) / exams.length;
    const rh = 54;
    const headH = 76;
    cell(PAD, y, sw, headH, PURPLE);
    text("Subject", PAD + 16, y + headH / 2, `800 24px ${BODY}`, "#fff");
    exams.forEach((e, i) => {
      const x = PAD + sw + i * ew;
      cell(x, y, ew, headH, PURPLE);
      text(e.name, x + ew / 2, y + (e.heldOn ? 28 : headH / 2), `800 22px ${BODY}`, "#fff", "center", ew - 16);
      if (e.heldOn)
        text(
          new Date(`${e.heldOn}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          x + ew / 2,
          y + 54,
          `700 18px ${BODY}`,
          "#e9ddff",
          "center",
        );
    });
    cell(PAD + sw + exams.length * ew, y, aw, headH, PURPLE);
    text("Average", PAD + sw + exams.length * ew + aw / 2, y + headH / 2, `800 22px ${BODY}`, "#fff", "center");
    y += headH;
    const offset = d.exams.length - exams.length;
    subjects.forEach((name, r) => {
      const fill = r % 2 ? "#faf8ff" : undefined;
      cell(PAD, y, sw, rh, fill);
      text(name, PAD + 16, y + rh / 2, `800 23px ${BODY}`, INK, "left", sw - 28);
      exams.forEach((e, i) => {
        const x = PAD + sw + i * ew;
        cell(x, y, ew, rh, fill);
        const s = e.subjects.find((z) => z.name === name);
        if (!s) return text("—", x + ew / 2, y + rh / 2, `700 22px ${BODY}`, "#9a90c4", "center");
        const low = s.absent || (s.marks !== null && (s.marks / s.maxMarks) * 100 < PASS_PERCENT);
        text(
          s.absent ? "AB" : s.marks === null ? "—" : `${fmt(s.marks)} / ${s.maxMarks}`,
          x + ew / 2,
          y + rh / 2,
          `800 23px ${BODY}`,
          low ? RED : INK,
          "center",
        );
      });
      const avg = d.averages[name] ?? null;
      cell(PAD + sw + exams.length * ew, y, aw, rh, fill);
      text(
        avg === null ? "—" : `${fmt(Math.round(avg))}%`,
        PAD + sw + exams.length * ew + aw / 2,
        y + rh / 2,
        `800 23px ${BODY}`,
        avg !== null && avg < PASS_PERCENT ? RED : INK,
        "center",
      );
      y += rh;
    });
    const results = d.results.slice(offset);
    const foot: [string, (i: number) => [string, string?]][] = [
      ["Total", (i) => [results[i].filled ? `${fmt(results[i].total)} / ${exams[i].subjects.reduce((n, x) => n + x.maxMarks, 0)}` : "—"]],
      ["Percentage", (i) => [results[i].pct === null ? "—" : `${fmt(Math.round(results[i].pct! * 10) / 10)}%`]],
      ["Grade", (i) => [results[i].grade ?? "—", PURPLE]],
      [
        "Result",
        (i) =>
          results[i].pass === null ? [results[i].filled ? "Marks coming" : "—", "#6b5fa8"] : results[i].pass ? ["Pass", "#15803d"] : ["Needs support", RED],
      ],
    ];
    foot.forEach(([label, value]) => {
      cell(PAD, y, sw, rh, SOFT);
      text(label, PAD + 16, y + rh / 2, `900 23px ${BODY}`, "#5b4b9a");
      exams.forEach((_, i) => {
        const x = PAD + sw + i * ew;
        cell(x, y, ew, rh, SOFT);
        const [v, color] = value(i);
        text(v, x + ew / 2, y + rh / 2, `900 23px ${BODY}`, color ?? INK, "center", ew - 12);
      });
      cell(PAD + sw + exams.length * ew, y, aw, rh, SOFT);
      y += rh;
    });
  }
  y += 22;
  text(`AB = absent for that paper. Pass mark: ${PASS_PERCENT}% in each subject.`, PAD, y, `700 18px ${BODY}`, "#6b5fa8");
  text(`Grades: ${GRADE_SCALE}`, PAD, y + 26, `700 18px ${BODY}`, "#6b5fa8", "left", iw);
  y += 92;

  // Learning in the app: one lined row of headings and one of numbers.
  text("Learning in Vins Spark", PAD, y, `800 36px ${HEAD}`, PURPLE);
  y += 34;
  const lc = iw / d.learning.length;
  d.learning.forEach(([label, value], i) => {
    const x = PAD + i * lc;
    cell(x, y, lc, 50, SOFT);
    text(label, x + lc / 2, y + 25, `800 20px ${BODY}`, "#5b4b9a", "center", lc - 12);
    cell(x, y + 50, lc, 70);
    text(value, x + lc / 2, y + 85, `800 34px ${HEAD}`, INK, "center", lc - 12);
  });

  // Signatures at the foot of the page.
  const sy = H - 170;
  c.strokeStyle = INK;
  c.lineWidth = 2;
  [
    [PAD, "Class teacher's signature"],
    [W - PAD - 380, "Parent's signature"],
  ].forEach(([x, label]) => {
    c.beginPath();
    c.moveTo(x as number, sy);
    c.lineTo((x as number) + 380, sy);
    c.stroke();
    text(label as string, (x as number) + 190, sy + 28, `700 21px ${BODY}`, "#5b4b9a", "center");
  });
  text("school-learning-app.awscloud77777.workers.dev", W / 2, H - 76, `700 20px ${BODY}`, "#9a90c4", "center");

  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("Couldn't make the picture."))), "image/png"));
}

export async function downloadProgressCard(d: CardData): Promise<void> {
  const blob = await drawProgressCard(d);
  // In the phone app a page can't save files, so the picture goes to the app, which opens the
  // phone's share sheet to save or send it (mobile/lib/main.dart).
  const app = (window as { VinsSparkApp?: { postMessage: (message: string) => void } }).VinsSparkApp;
  if (app) {
    const data = await new Promise<string>((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.onerror = () => fail(new Error("Couldn't make the picture."));
      reader.readAsDataURL(blob);
    });
    app.postMessage(JSON.stringify({ type: "save", name: `${d.name} - progress card.png`, data }));
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${d.name} - progress card.png`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
