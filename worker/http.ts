// Shared by the API handlers: the Worker's bindings, JSON replies, cookies and D1 helpers.

export interface Env {
  DB: D1Database;
  // Groq API key for all of Tara's AI (a secret).
  GROQ_API_KEY: string;
  ASSETS: Fetcher;
  // Teachers enter this to create a teacher account (a Worker secret).
  TEACHER_CODE?: string;
  // Zyphra Cloud key for Tara's voice, ZONOS3-Mini (a secret). Without it she speaks with ElevenLabs.
  ZYPHRA_API_KEY?: string;
  // ElevenLabs keys for Tara's voice until the Zyphra key is set (a secret): several, one per line
  // or comma-separated, used in turn as each runs out.
  ELEVENLABS_API_KEYS?: string;
  // Google Gemini key for Tara's backup voice, when her main one can't speak (a secret).
  GEMINI_API_KEY?: string;
  // Another ElevenLabs voice than the default (a var).
  ELEVENLABS_VOICE_ID?: string;
  // Another Zyphra voice for Tara than the default (a var).
  ZONOS_VOICE?: string;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    // A fixed word the app can act on, like "no_class".
    public code?: string,
  ) {
    super(message);
  }
}

// API replies are per-user, so they're never cached unless a handler says otherwise.
export const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });

// The AI said no for now: too many requests or the day's limit (429), or no credit left (402).
export const AI_LIMIT_MESSAGE = "Tara is resting right now. Please try again a little later!";
export const aiLimit = (e: unknown): boolean => [402, 429].includes((e as { status?: number } | null)?.status ?? 0);

export const str = (v: unknown, max = 500): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const nowIso = () => new Date().toISOString();

export function readCookie(request: Request, name: string): string {
  const raw = request.headers.get("Cookie") ?? "";
  const m = raw.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return m ? m[1] : "";
}

export async function readJson<T>(request: Request): Promise<Partial<T>> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === "object" ? (body as Partial<T>) : {};
  } catch {
    throw new HttpError(400, "Send the request as JSON.");
  }
}

export async function sha256Hex(input: string | ArrayBuffer): Promise<string> {
  const data = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function base64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// Counts one use of a daily allowance; false once it's used up. The upsert only adds one while
// the count is under the limit, so two requests at once can't both slip past it.
export async function allow(db: D1Database, key: string, limit: number): Promise<boolean> {
  const day = nowIso().slice(0, 10);
  const row = await db
    .prepare(
      "INSERT INTO rate_limits (day, key, count) VALUES (?1, ?2, 1) ON CONFLICT (day, key) DO UPDATE SET count = count + 1 WHERE count < ?3 RETURNING count",
    )
    .bind(day, key, limit)
    .first();
  return row !== null;
}

// A JSON column back as a value; a damaged one reads as the fallback.
export function parseJson<T>(raw: unknown, fallback: T): T {
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

// The same thresholds the app shows: 90+ is three stars, 70+ two, 40+ one.
export const starsFor = (score: number) => (score >= 90 ? 3 : score >= 70 ? 2 : score >= 40 ? 1 : 0);
