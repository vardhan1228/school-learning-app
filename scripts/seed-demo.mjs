// Writes seeds/demo.sql: demo accounts and school data for the portal, for a LOCAL database only.
//
//   npm run db:seed:demo:local
//
// It is not a migration on purpose: the accounts have well-known passwords (the ones the sign-in
// page shows), so it must never be applied to the real database. Times are relative to when the
// script runs, so "Today, 9:10 AM" notices read as today.
//
// Accounts (the same as the sign-in page's "Use" buttons):
//   admin    admin@vinsspark.school / admin@123   (School Admin, also a teacher account)
//   teacher  maria.rivera / teacher@123           (Ms. Rivera, class teacher of UKG Sunflowers)
//            anita.rao / teacher@123, thomas / teacher@123
//   parent   emma.johnson + 9876501234 (or 9876543210): Emma and her brother Ryan
//   student  every child's password is 1234 (emma.johnson, ryan.johnson, liam.obrien, …)
//
// With --live it writes seeds/live.sql instead, for the real database: the same teachers, classes
// and students, each with a new random password (listed in seeds/live-accounts.txt, which, like
// all of seeds/, is never committed), no admin (the real admin is made by hand) and no sample
// notices, leave or exam dates.
//
//   node scripts/seed-demo.mjs --live && npx wrangler d1 execute school-learning-db --remote --file seeds/live.sql
import { webcrypto as crypto } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const LIVE = process.argv.includes("--live");
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const randomPw = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHA[b % ALPHA.length]).join("");
const randomPin = () => String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
const accounts = [];
const ITER = 100_000;
const b64 = (u8) => Buffer.from(u8).toString("base64");
async function hash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256));
  return `pbkdf2-sha256$${ITER}$${b64(salt)}$${b64(bits)}`;
}
const q = (v) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const H = 3_600_000;
const D = 24 * H;
// Today at a time in India (UTC+5:30), as epoch ms.
const istToday = (h, m) => {
  const ist = new Date(now + 5.5 * H);
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), h, m) - 5.5 * H;
};
const todayIst = new Date(now + 5.5 * H).toISOString().slice(0, 10);
const dayOffset = (n) => new Date(Date.parse(`${todayIst}T00:00:00Z`) + n * D).toISOString().slice(0, 10);

const nice = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const sql = [];
const created = iso(now - 400 * D);

// --- Staff ---------------------------------------------------------------------------------------
const staff = [
  { id: "t-admin", name: "School Admin", login: "admin@vinsspark.school", pw: "admin@123", admin: 1, avatar: "🦁" },
  { id: "t-rivera", name: "Ms. Rivera", login: "maria.rivera", pw: "teacher@123", admin: 0, avatar: "🐼" },
  { id: "t-rao", name: "Mrs. Rao", login: "anita.rao", pw: "teacher@123", admin: 0, avatar: "🦊" },
  { id: "t-thomas", name: "Mr. Thomas", login: "thomas", pw: "teacher@123", admin: 0, avatar: "🐯" },
];
for (const t of staff) {
  if (LIVE && t.admin) continue;
  if (LIVE) {
    t.pw = randomPw(10);
    accounts.push(`teacher  ${t.name.padEnd(14)} ${t.login.padEnd(22)} ${t.pw}`);
  }
  sql.push(
    `INSERT OR IGNORE INTO users (id, role, name, login, avatar, password_hash, class_id, created_at, is_admin) VALUES (${q(t.id)}, 'teacher', ${q(t.name)}, ${q(t.login)}, ${q(t.avatar)}, ${q(await hash(t.pw))}, NULL, ${q(created)}, ${t.admin});`,
  );
}

// --- Classes ---------------------------------------------------------------------------------------
const classes = [
  { id: "c-nursery-a", teacher: "t-admin", name: "Nursery A", code: "NURSA1", tname: "Ms. Kemi Ade", grade: "nursery", section: "A" },
  { id: "c-ukg-a", teacher: "t-rivera", name: "UKG Sunflowers", code: "UKGSUN", tname: "Ms. Maria Rivera", grade: "ukg", section: "A" },
  { id: "c-g3-b", teacher: "t-rao", name: "Class 3 B", code: "CLS3B7", tname: "Mrs. Anita Rao", grade: "g3", section: "B" },
  { id: "c-g4-a", teacher: "t-thomas", name: "Class 4 A", code: "CLS4A9", tname: "Mr. Thomas", grade: "g4", section: "A" },
];
for (const c of classes)
  sql.push(
    `INSERT OR IGNORE INTO classes (id, teacher_id, name, code, created_at, teacher_name, grade, section) VALUES (${q(c.id)}, ${q(c.teacher)}, ${q(c.name)}, ${q(c.code)}, ${q(created)}, ${q(c.tname)}, ${q(c.grade)}, ${q(c.section)});`,
  );
const classOf = (grade, section) => classes.find((c) => c.grade === grade && c.section === section)?.id ?? null;

// --- Students (the portal's admission records) -------------------------------------------------------
const PR = (name, aadhaar, phone, email, occupation) => ({ name, aadhaar, phone, email, occupation });
const AD = (line1, line2, city, district, state, pin) => ({ line1, line2, city, district, state, pin });
const JOHNSON = AD("Flat 302, Green Park Residency", "12th Cross, Indiranagar", "Bengaluru", "Bengaluru Urban", "Karnataka", "560038");
const ST = (id, login, adm, first, last, dob, gender, cls, section, roll, aadhaar, father, mother, address, extra = {}) => ({
  id, login,
  profile: { adm, first, last, dob, gender, roll, aadhaar, father, mother, address, joined: "2024-06-01", status: "Active", transport: "Own", prevSchool: "", docs: {}, ...extra },
  cls, section,
});
const students = [
  ST("st1", "emma.johnson", "LS-2023-0187", "Emma", "Johnson", "2021-03-14", "Female", "ukg", "A", "7", "482915736204",
    PR("Mark Johnson", "563018294751", "9876543210", "mark.johnson@example.com", "Engineer"), PR("Sarah Johnson", "719204638152", "9876501234", "sarah.johnson@example.com", "Architect"),
    JOHNSON, { joined: "2023-06-01", transport: "Bus 4", seed: "Emma Johnson", docs: { "Birth certificate": "birth_certificate.pdf", "Student Aadhaar": "aadhaar_emma.pdf", "Passport photo": "photo.jpg" } }),
  ST("st2", "ryan.johnson", "LS-2019-0412", "Ryan", "Johnson", "2018-06-02", "Male", "g3", "B", "18", "630182947265",
    PR("Mark Johnson", "563018294751", "9876543210", "mark.johnson@example.com", "Engineer"), PR("Sarah Johnson", "719204638152", "9876501234", "sarah.johnson@example.com", "Architect"),
    JOHNSON, { joined: "2019-06-01", transport: "Bus 4", seed: "Ryan Johnson Kid", docs: { "Birth certificate": "birth_certificate.pdf", "Student Aadhaar": "aadhaar_ryan.pdf" } }),
  ST("st3", "liam.obrien", "LS-2023-0191", "Liam", "O'Brien", "2021-12-21", "Male", "ukg", "A", "8", "351907264810",
    PR("Paul O'Brien", "804512379610", "9845012345", "paul.ob@example.com", "Doctor"), PR("Claire O'Brien", "", "9845098765", "claire.ob@example.com", "Teacher"),
    AD("No. 45, Lakeview Villas", "Old Airport Road", "Bengaluru", "Bengaluru Urban", "Karnataka", "560017"), { joined: "2023-06-01", seed: "Liam OBrien" }),
  ST("st4", "ava.kumar", "LS-2023-0195", "Ava", "Kumar", "2021-12-07", "Female", "ukg", "A", "3", "",
    PR("Rahul Kumar", "920318475602", "9900112233", "rahul.k@example.com", "Business"), PR("Anita Kumar", "", "9900445566", "anita.k@example.com", "Designer"),
    AD("B-14, Palm Meadows", "Whitefield", "Bengaluru", "Bengaluru Urban", "Karnataka", "560066"), { joined: "2023-06-01", transport: "Bus 2" }),
  ST("st5", "aarav.shah", "LS-2019-0420", "Aarav", "Shah", "2018-09-11", "Male", "g3", "B", "1", "274610938251",
    PR("Vikram Shah", "613920487153", "9822001122", "vikram.shah@example.com", "Chartered accountant"), PR("Neha Shah", "508217396420", "9822003344", "neha.shah@example.com", "Homemaker"),
    AD("22, Shanti Nagar", "Near City Library", "Bengaluru", "Bengaluru Urban", "Karnataka", "560027"), { joined: "2019-06-01", transport: "Bus 4" }),
  ST("st6", "aditi.rao", "LS-2018-0302", "Aditi", "Rao", "2017-02-19", "Female", "g4", "A", "2", "736201948573",
    PR("Suresh Rao", "419305627184", "9886012345", "suresh.rao@example.com", "Banker"), PR("Kavya Rao", "205918374620", "9886054321", "kavya.rao@example.com", "Lecturer"),
    AD("Plot 9, Sunrise Layout", "JP Nagar 6th Phase", "Bengaluru", "Bengaluru Urban", "Karnataka", "560078"), { joined: "2018-06-01", transport: "Bus 6" }),
  ST("st7", "rohan.arora", "LS-2026-0005", "Rohan", "Arora", "2023-05-30", "Male", "nursery", "A", "5", "581036294718",
    PR("Vik Arora", "370219548306", "9741012345", "vik.arora@example.com", "Software engineer"), PR("Neha Arora", "", "9741098765", "", "Product manager"),
    AD("Flat 1104, Skyline Towers", "HSR Layout Sector 2", "Bengaluru", "Bengaluru Urban", "Karnataka", "560102"), { joined: "2026-11-20", status: "New" }),
];
const studentPw = await hash("1234");
for (const s of students) {
  const p = s.profile;
  let pw = studentPw;
  if (LIVE) {
    const pin = randomPin();
    pw = await hash(pin);
    accounts.push(`student  ${`${p.first} ${p.last}`.padEnd(14)} ${s.login.padEnd(22)} ${pin}   (parent: ${s.login} + ${p.mother.phone} or ${p.father.phone})`);
  }
  const phones = [...new Set([p.mother.phone, p.father.phone].filter(Boolean).map((x) => `+91${x}`))];
  sql.push(
    `INSERT OR IGNORE INTO users (id, role, name, login, avatar, password_hash, class_id, parent_phone, parent_phone2, created_at) VALUES (${q(s.id)}, 'student', ${q(`${p.first} ${p.last}`)}, ${q(s.login)}, '', ${q(pw)}, ${q(classOf(s.cls, s.section))}, ${q(phones[0] ?? "")}, ${q(phones[1] ?? "")}, ${q(`${p.joined}T04:00:00.000Z`)});`,
    `INSERT OR IGNORE INTO student_profiles (user_id, data, updated_at) VALUES (${q(s.id)}, ${q(JSON.stringify(p))}, ${q(iso(now))});`,
  );
}

if (LIVE) {
  mkdirSync(new URL("../seeds/", import.meta.url), { recursive: true });
  writeFileSync(new URL("../seeds/live.sql", import.meta.url), `-- Accounts for the real D1 (scripts/seed-demo.mjs --live).\n${sql.join("\n")}\n`);
  writeFileSync(new URL("../seeds/live-accounts.txt", import.meta.url), `Vins Spark accounts (keep private)\n\n${accounts.join("\n")}\n`);
  console.log(`Wrote seeds/live.sql (${sql.length} statements) and seeds/live-accounts.txt`);
  process.exit(0);
}

// --- Leave requests --------------------------------------------------------------------------------
const leaves = [
  { id: "lv1", student: "st3", cls: "c-ukg-a", from: dayOffset(6), to: dayOffset(7), reason: "Family function", details: "Travelling to a wedding out of town.", parent: "Paul O'Brien", at: istToday(8, 15), status: "pending" },
  { id: "lv2", student: "st5", cls: "c-g3-b", from: dayOffset(5), to: dayOffset(5), reason: "Doctor appointment", details: "Dental check-up in the morning.", parent: "Neha Shah", at: now - D, status: "pending" },
  { id: "lv3", student: "st2", cls: "c-g3-b", from: dayOffset(-3), to: dayOffset(-3), reason: "Sick", details: "Fever since last night.", parent: "Sarah Johnson", at: now - 4 * D, status: "approved", by: "Mrs. Rao", note: "Get well soon!", seen: 1 },
];
for (const l of leaves)
  sql.push(
    `INSERT OR IGNORE INTO leave_requests (id, student_id, class_id, from_day, to_day, reason, status, note, created_at, decided_at, details, parent_name, decided_by, parent_seen) VALUES (${q(l.id)}, ${q(l.student)}, ${q(l.cls)}, ${q(l.from)}, ${q(l.to)}, ${q(l.reason)}, ${q(l.status)}, ${q(l.note ?? null)}, ${q(iso(l.at))}, ${q(l.status === "pending" ? null : iso(l.at + 3 * H))}, ${q(l.details)}, ${q(l.parent)}, ${q(l.by ?? "")}, ${l.seen ?? 0});`,
  );

// --- Notices, exam dates, notes, subjects (school_items) --------------------------------------------
const item = (collection, id, data) =>
  sql.push(`INSERT OR IGNORE INTO school_items (collection, id, data, updated_at) VALUES (${q(collection)}, ${q(id)}, ${q(JSON.stringify(data))}, ${q(iso(now))});`);

item("alerts", "al1", { type: "holiday", title: `Tomorrow (${nice(dayOffset(1))}) is a holiday`, date: dayOffset(1), aud: "all", by: "Principal", banner: true, _t: istToday(9, 10) });
item("alerts", "al2", { type: "reminder", title: "Grade 3-B: bring chart paper on Monday", date: dayOffset(3), aud: "g3", by: "Mrs. Rao", banner: false, _t: istToday(13, 20) });
item("alerts", "al3", { type: "event", title: `Winter concert · ${nice(dayOffset(14))} · 10:00 AM`, date: dayOffset(14), aud: "all", by: "Admin", banner: false, _t: now - D });

const exams = [
  ["e1", "g3", "Maths", "Unit test", 4, "9:00 AM", "Ch. 5 Multiplication (tables 6–9)", 25, "Mrs. Rao", "teacher"],
  ["e2", "g3", "English", "Spelling bee", 10, "10:50 AM", "List 4 · 20 words", 20, "Ms. Rivera", "teacher"],
  ["e3", "g3", "Science", "Class test", 12, "9:50 AM", "Parts of a plant", 20, "Mr. Thomas", "teacher"],
  ["e4", "g3", "English", "Term exam", 90, "9:00 AM", "Term 2 full syllabus", 70, "Exam cell", "admin"],
  ["e5", "g3", "Hindi", "Term exam", 92, "9:00 AM", "Term 2 full syllabus", 70, "Exam cell", "admin"],
  ["e6", "g3", "Maths", "Term exam", 94, "9:00 AM", "Term 2 full syllabus", 70, "Exam cell", "admin"],
  ["e7", "g3", "Science", "Term exam", 96, "9:00 AM", "Term 2 full syllabus", 70, "Exam cell", "admin"],
  ["e8", "g3", "Social Studies", "Term exam", 98, "9:00 AM", "Term 2 full syllabus", 70, "Exam cell", "admin"],
  ["e9", "ukg", "English", "Oral / activity", 13, "9:00 AM", "2 winter rhymes", "", "Ms. Rivera", "teacher"],
  ["e10", "ukg", "Term 2 assessment", "Activity-based", 95, "9:00 AM", "Letters, numbers 1–50, shapes", "", "Exam cell", "admin"],
  ["e11", "g4", "Maths", "Unit test", 6, "9:00 AM", "Fractions", 25, "Mr. Thomas", "teacher"],
];
exams.forEach(([id, cls, subject, type, off, time, syllabus, marks, by, role], i) =>
  item("exams", id, { cls, subject, type, date: dayOffset(off), time, syllabus, marks, by, role, _t: now - 10 * D + i }),
);

item("notes", "nt1", { student: "Ryan Johnson", cls: "g3", cat: "handwriting", title: "Handwriting is getting neater", text: "Letters are well formed now. Keep the spacing between words even and practise one page of cursive daily.", rating: 4, photo: true, by: "Ms. Rivera", _t: istToday(12, 40) });
item("notes", "nt2", { student: "Ryan Johnson", cls: "g3", cat: "assignment", title: "Science project: great start", text: "Ryan has collected all the leaves. Please help him label the parts of the plant on the chart.", rating: 0, photo: false, by: "Mr. Thomas", _t: now - D });
item("notes", "nt3", { student: "Emma Johnson", cls: "ukg", cat: "achievement", title: "Wrote her full name without help", text: 'Emma wrote "EMMA" on her drawing all by herself today. A proud moment!', rating: 0, photo: true, by: "Ms. Rivera", _t: istToday(11, 5) });

const mkCh = (titles, done) => titles.map((t, i) => ({ t, st: i < done ? "done" : i === done ? "progress" : "todo" }));
const SB = (id, cls, name, teacher, titles, done, i) =>
  item("subjects", id, { cls, name, teacher, chapters: mkCh(titles, done), updatedBy: teacher, _t: now - 300 * D + i, _u: now - 2 * D });
[
  ["s1", "g3", "English", "Ms. Rivera", ["The Magic Garden", "Bird Talk", "Nina and the Baby Sparrows", "Little by Little", "The Enormous Turnip", "Sea Song", "A Little Fish Story", "The Balloon Man", "Trains", "The Story of the Road"], 6],
  ["s2", "g3", "Maths", "Mrs. Rao", ["Where to Look From", "Fun with Numbers", "Give and Take", "Long and Short", "Shapes and Designs", "Fun with Give and Take", "Time Goes On", "Who is Heavier?", "How Many Times?", "Play with Patterns", "Jugs and Mugs", "Can We Share?"], 8],
  ["s3", "g3", "Hindi", "Mr. Verma", ["Kakku", "Shekhibaaz Makkhi", "Chand Wali Amma", "Man Karta Hai", "Bahadur Bitto", "Hamse Sab Kahte", "Tipu aur Bauna", "Bandar Bant", "Kab Aaun", "Kyonjimal aur Kaise Kaisaliya"], 6],
  ["s4", "g3", "EVS / Science", "Mr. Thomas", ["Poonam's Day Out", "The Plant Fairy", "Water O' Water!", "Our First School", "Chhotu's House", "Foods We Eat", "Saying without Speaking", "Flying High", "It's Raining", "What is Cooking"], 5],
  ["s5", "g3", "Social Studies", "Mrs. Rao", ["Our Earth", "Maps and Directions", "Our Country India", "Our States", "Food We Eat", "Clothes We Wear", "Transport", "Communication"], 5],
  ["s6", "g3", "Computer & AI", "Ms. Lee", ["Parts of a Computer", "Using the Mouse", "Typing Fun", "Paint Basics", "What is AI?", "AI Around Us"], 4],
  ["s7", "ukg", "English", "Ms. Rivera", ["Letters A–M", "Letters N–Z", "Phonics: short vowels", "3-letter words", "Sight words", "Simple sentences"], 3],
  ["s8", "ukg", "Maths", "Ms. Rivera", ["Numbers 1–20", "Numbers 21–50", "Shapes", "Patterns", "Addition with objects", "Numbers 51–100"], 3],
  ["s9", "ukg", "EVS", "Ms. Rivera", ["My Body", "My Family", "Animals", "Plants", "Seasons", "Transport"], 3],
  ["s10", "ukg", "Hindi", "Mr. Verma", ["Swar (अ – अः)", "Vyanjan (क – ञ)", "Vyanjan (ट – न)", "Rhymes"], 2],
  ["s11", "ukg", "Art & Craft", "Ms. Gomez", ["Colouring", "Paper folding", "Clay modelling", "Finger painting"], 3],
  ["s12", "g4", "English", "Ms. Rivera", ["Wake Up!", "Neha's Alarm Clock", "Noses", "The Little Fir Tree", "Run!", "Nasruddin's Aim", "Why?", "Don't be Afraid of the Dark", "Helen Keller"], 6],
  ["s13", "g4", "Maths", "Mr. Thomas", ["Building with Bricks", "Long and Short", "A Trip to Bhopal", "Tick-Tick-Tick", "The Way the World Looks", "The Junk Seller", "Jugs and Mugs", "Carts and Wheels", "Halves and Quarters", "Play with Patterns"], 7],
].forEach((s, i) => SB(...s, i));

mkdirSync(new URL("../seeds/", import.meta.url), { recursive: true });
const out = new URL("../seeds/demo.sql", import.meta.url);
writeFileSync(out, `-- Demo data for a LOCAL database only (scripts/seed-demo.mjs). Never apply this to the real D1.\n${sql.join("\n")}\n`);
console.log(`Wrote seeds/demo.sql (${sql.length} statements)`);
