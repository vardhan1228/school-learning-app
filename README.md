# Vins Spark: school learning app

An English speaking app for school students. Kids listen, repeat, speak and present to Tara, a friendly AI tutor. They earn stars, badges and streaks. Teachers make classes, follow every student's progress and read the lesson plans.

It runs as one Cloudflare Worker:

- **React app** (`src/`, built into `dist/`): the student and teacher screens.
- **API** (`worker/`, at `/api/*`): accounts, lessons, progress, voice, tutor.
- **Cloudflare D1** (`school-learning-db`): all the data. That covers accounts, sessions, classes, the lesson plans, the activities, every attempt, the best stars per activity, chats with Tara, typing results, drawings, rate limits, and the cached tutor voice.
- **ZONOS3-Mini** ([Zyphra's open text-to-speech model](https://github.com/Zyphra/ZONOS3-Mini), run on Zyphra Cloud: the `ZYPHRA_API_KEY` secret, `worker/zonos.ts`) gives Tara her voice: "Ananya", one of the model's own Hindi voices, so her English has an Indian accent. It costs $10 a million characters (the free tier makes 5 lines a minute). Set the `ZONOS_VOICE` var for another voice (a voice id from cloud.zyphra.com, such as one cloned there). Until the `ZYPHRA_API_KEY` secret is set, ElevenLabs speaks instead (the `ELEVENLABS_API_KEYS` secret: several keys, one per line, each used in turn when the one before is out of characters or busy; `worker/eleven.ts`: `eleven_v3` with "Laura" and an `[Indian accent]` direction); setting the key switches her over, with no deploy. There is no browser or Groq voice. Without either key, or when the voice service fails (out of credit, say), Tara stays quiet, and the app reports why to the Worker's logs (`POST /api/voice-log`, "voice not played").
- **Gemini** (the `GEMINI_API_KEY` secret, `worker/gemini.ts`) is Tara's backup voice: when her main voice can't make a line (every ElevenLabs key used up, busy or down), `gemini-2.5-flash-preview-tts` says it instead, as a WAV file, with its own voices (Tara is "Leda", told to sound like a cheerful young Indian teacher; the family are Sulafat, Iapetus, Vindemiatrix and Algenib). Its lines are kept in D1 under their own key, so her main voice says them again once it's back. The newer `gemini-3.8-flash-tts` models read the style direction aloud and refuse a system instruction, so they aren't used. When Gemini sends no audio (it does for some mixes of words and direction), it's asked once more with a plain one. A used-up ElevenLabs key is skipped for an hour, so lines go straight to Gemini meanwhile.
- **Groq** (the `GROQ_API_KEY` secret, `worker/groq.ts`) does all the thinking:
  - `openai/gpt-oss-120b` (reasoning "low") chats, writes stories and game replies and gives Tara's feedback: about 0.5 to 1 s a reply (a story in about 1.3 s).
  - `qwen/qwen3.8-27b` looks at drawings (about 0.7 s).
  - `whisper-large-v3` turns what the child said into text. Only what it is sure it heard is kept: silence or noise it filled in with words, punctuation-only results and speech it turned into another language come back as nothing, and "Thank you" or "Bye" alone only when it is quite sure (turbo was dropped: it "hears" "Thank you." in silence and is sure of it). When the mic opened by itself and Tara can't make out the words, she says "Sorry, I didn't catch that" and listens once more.
  - **English only:** Whisper listens for any language. When a child speaks another language (Hindi, Telugu, Tamil and so on), `gpt-oss-120b` (thinking a little harder) works out what they meant and Tara says, everywhere the mic is: "Please speak in English only!", then the English step by step, from the key word to a short sentence to a proper full sentence ("Water. I want water. May I have some water, please? Now you say it!"). Her words stay on screen under the mic and the mic opens again for the child to try (3 times in a row at most). If it was really English in odd letters, it goes through as English; if she isn't sure what they meant, she only asks for English. Talk with Tara does the same for typed messages.
  - Groq can't make pictures: the Picture Puzzle draws its scene in the browser. Storybook pages are painted by Gemini (below).
- **Cost saving:** lines that come up again (lesson lines, storybook pages, the puzzle's opening and captions) are saved in D1 once they've all arrived, so they're only made once for every student; chat and game replies, which never repeat, aren't saved. Each student has daily limits.

## What's inside

**Students**
- For LKG, UKG and classes 1 to 4 (the sign-in page says "For Little Learners | KG to Grade 4"). Unit 1 "A Day at School" (Weeks 1–4) has 12 periods and 31 activities; Unit 2 "My Family and Me" (Weeks 5–7: my family, helping at home, how I feel) has 9 periods and 26 activities. There are eight activity types:
  - picture quiz
  - listening game
  - new words, where they say each word
  - listen & repeat, where each word is marked green as it's heard
  - speak ("At school, I ___.")
  - role-play with Tara
  - presentation with AI feedback
  - a skills checklist
- Stars (0–3) per activity, with the best result kept. Also points and levels, a daily streak, a 7-day practice strip and 13 badges.
- **Learn page** (`/kids`, `src/components/StudentHome.tsx`): Tara says hello, then a big "Today's lessons" card (the next lesson, the set's 8 lessons as little blocks, and a Start button), the play tiles, four progress cards (stars, streak with the last 7 days, activities done, level), a card per unit (weeks done, a progress ring, "You are here") and the badges (the ones won and the next 4 to win; "See all" shows the rest). Cards pop in one after another as the page opens, numbers count up and bars and rings fill; a badge won since the last visit gets a party. Hover lifts are for a mouse only, and reduced motion turns the movement off.
- **Tara by voice** (2026-12-04): she says hello by herself when the Learn page opens (at the first tap if the page was opened straight from a link), introduces every lesson by the child's name ("Hey Riya! Shall we start to learn today? …") before it starts, and in Speak, Listen & repeat and New words she says "Well done" or corrects the child out loud (the missed words and the right sentence), then the mic opens for another try. In Talk with Tara and the AI games her words appear as she starts saying them. Lines coming up next (the next sum, the next falling word, the next listening round) load ahead (`preload` in `src/speech.ts`) so she says them without a wait.
- **Hearing the child** (`worker/listen.ts`): Google Gemini (3.5 Flash-Lite, then 3.1 Flash-Lite; the `GEMINI_API_KEY` secret) writes down what the child said, told what Tara just said as context, and first decides whether anyone spoke at all; Whisper on Groq is the backup. Recordings with nothing louder than a whisper are never sent to an AI. The mic (`MicButton`) only counts real talking (louder than the room for a quarter of a second), waits up to a minute for the child when it opened by itself (20 s after a tap), and sends only the part from just before the child started.
- **Phonics: ABC & 123** (AI Studio, LKG and UKG only, `/studio/phonics`, `src/phonics.ts`): letter cards A–Z (tap: "B. B says buh. buh, buh, ball!") and number cards 1–20 (tap: Tara counts up to it), plus two 10-round games, Letter Sounds (tap the letter that makes the sound) and Number Hunt (to 10 in LKG, 20 in UKG); saved with the maths games (topic `phonics`).
- **Listening games** (Games tab, `/listen/:game`, `src/listening.ts`): Hear & Tap (tap the word Tara says), Rhyme Time (tap the picture that rhymes) and Follow Tara (tap the thing on the coloured card), 10 rounds each, fewer pictures for LKG and UKG; saved with the maths games (topic `listen`).
- **Lessons** (the 📖 tile and "Today's lessons", `/lessons`, `src/lessons.ts`): the next 8 activities the child hasn't finished, played one after another, with "Lesson 3 of 8" and a row of dots at the top. After the eighth, a pop-up asks "Do you want more lessons?": Yes starts the next 8, No goes home. An activity with at least 1 star is finished and never comes back in a set (or as "Next"); once all are, the page says so and offers the lesson path and games. The set is kept for the browser tab, so a reload carries on.
- **Lesson path** (`/unit/:id`): the unit's progress ring, stars, activities and weeks won, a Continue button and week shortcuts, then each week as a board-game trail across the whole width (5 stones a row on big screens, 4, 3 or 2 on smaller ones), going left to right then right to left and turning at the edges, with each stone's name under it, ending in the week's trophy and the unit's graduation cap. The stones, trophy, cap and unit pictures are 3D pictures made with Gemini 3 Pro Image (`public/path/`, about 10 KB each, white background cut out), not emojis; each stone is ringed in its activity type's colour. Done stones show a tick and their stars; the next one is bigger, pulses and says "Next". Finished stones can still be tapped there to go for 3 stars.
- Students can't make their own accounts. Their teacher makes them (see below) and gives each child a login slip. A student with no class, for example one removed by their teacher, only sees a "type your class code" screen until they join one. They type instead when there's no microphone.
- **Every child has a real photo** (compulsory since 2026-12-04; no cartoon pictures). After signing in, the parent (or child) sees only an "Add the photo" screen until one is added: take one with the front camera or choose one, then crop it (drag to move, zoom with the slider, mouse wheel or a pinch until the face fills the circle). The browser makes it a square and shrinks it to a small JPEG (`src/components/Photo.tsx`); the worker keeps it in D1 (`photos`, `worker/photo.ts`) and shows it only to that child's sign-in and their teacher. The teacher can add or change it on the student page. It shows wherever the child's picture does, and on the progress card.

**AI Studio** (for everyone, at `/studio`)
- **Talk with Tara:** a free voice chat. The child speaks or types, and Tara answers out loud in simple English: she answers what the child said first (and explains English when asked), stays on their topic with a question about it, never repeats a question, gently says mistakes back the right way ("You can say: ..."), says goodbye without a new question, and asks them to say it again when the words make no sense. Short answers ("Yes", "No!", "Cricket") count as answers; when a child says they're tired or sad she cares first. She talks like a playful, giggly big sister (funny comparisons, a bit of pretend, "Yay!", "Uh-oh!"), and no two replies follow the same pattern. Her words fit the child's class, read from the class name: LKG/UKG get tiny 3–6 word sentences, class 1–2 short ones, class 3–4 two short sentences. When the mic mishears a word as one that sounds close ("Maths" as "Max"), she takes the word that answers her question. When the child asks what she means, she says sorry and explains it more simply. She keeps "You can say: …" for real mistakes in a sentence, never for one-word answers or questions, and uses Indian school words and spelling (Maths, break time, favourite). **No bad words:** every AI answer in the app (chat, games, stories, drawing guesses, feedback) is told never to use a bad, rude or swear word in any language, and is checked against a list (`worker/clean.ts`: English plus Hindi, Telugu, Tamil, Kannada, Malayalam and Bengali, in English letters and their own scripts, including spellings like "f*ck" or "sh1t"). An answer with one is asked for again; if it still has one, it's never shown (in chat Tara says a kind line instead), and her voice refuses to say any line with one. When a child says a bad word, she doesn't repeat or explain it: she kindly says it isn't a nice word and talks about something fun. The app tells her whether the child spoke or typed: spoken words were already checked to be English, so she never asks for English then, and grown-ups talking near the mic get "I think I heard someone else talking" instead of an answer. Typed words in another language get the "Please speak in English only!" lesson. It runs hands-free: Tara says hello by herself, and each time she finishes talking the mic opens on its own, stops when the child goes quiet, and closes again if they say nothing for 12 s. It comes with topic ideas, and every chat turn is saved for the teacher.
- **Sentence Typing:** three levels (words, short sentences, long sentences) and a "listen and type" mode. A wrong key isn't typed, so there's nothing to rub out. "Hear it" and "Slowly" leave the focus in the typing box, and a key typed anywhere on the page still goes into the sentence, so a real keyboard keeps working after tapping them. The on-screen keyboard lights up the next key, shows which finger to use, and can be tapped.
- **Draw & Guess:** draw with the mouse or a finger, using colours, brush sizes, an eraser and undo. There are "draw this" ideas, or free drawing. Tara guesses the picture and says something kind. Pictures are kept in D1 as PNGs.
- **AI Games** (`/studio/games`), with Tara talking back:
  - **Picture Puzzle:** a new scene for each game (an animal, doing something, somewhere: 22 × 12 × 8 of them, avoiding the child's last 12 animals), drawn by the browser from emoji and cut into 6 pieces; tap two pieces to swap them. When it's whole, two party poppers go off across the whole screen with confetti and a "You did it!" card, then Tara says what it is and the child says it back.
  - **Guess My Secret:** the child asks up to 10 yes/no questions; the first letter comes after 5.
  - **Storybook:** pick a theme; Tara writes a 10 to 12 page picture book (older books have 8) (strict JSON mode) with its own characters, never the child or Tara (a different main character to start from each time, like a tiger cub, twin sisters or a talking mango tree), with what each character looks like and what to paint on each page. **Gemini paints the pages** (`worker/paint.ts`, the `GEMINI_API_KEY` secret): `gemini-3.1-flash-lite-image` (about 3 s a page; `gemini-3.1-flash-image` and `gemini-2.5-flash-image` as backups) in one soft watercolour picture-book style with no words in the picture, and every page after the first is given page 1's painting so the characters look the same all through. Pages are painted in order, two ahead of the reader, while "Tara is painting this page…" shows; each is painted once, kept in D1 (`story_pages`), then swapped for the smaller copy the browser sends back (about 70 KB). Up to 120 paintings per child a day. Tara reads the book a little slower than she talks (a "storytelling" pace: `&pace=story`, an ElevenLabs direction, a slower Gemini reading, ZONOS3 rate bucket 2) and waits a moment longer before turning the page. Pages turn with an animation, Tara reads each page aloud with the words lighting up, and turns the page by herself unless "I turn pages" is on. Finished books can be read again from the games page.
  - **Talking with Parents:** the child first picks who to talk to: Mummy, Papa, Grandma or Grandpa (7 everyday moments each, 5 per game). That person says each moment's line in their own ZONOS3-Mini voice (Indian voices: Sravya, Arjun, Sravya and Chaitanya; `SPEAKERS` in `worker/zonos.ts`). Tara then says whether the child's answer was a good way to talk, showing a good way and a not-good way for each. The mic opens after every line, even if a voice couldn't play, so the game never gets stuck.
  - When Zyphra is busy (429), the Worker waits as long as it says (or a moment) and asks again (up to 5 tries).
  - The puzzle's drawn picture (about 50 KB) is sent back and kept (`ai_games.image`), so teachers and parents see it; `story_pages` holds pictures from books painted earlier.
  - Secrets stay on the server (`ai_games` table). Wins (a finished storybook counts) go towards the "Game Champ" badge, and teachers and parents see the games, stories and answers.

**Maths & Typing Games** (the "Games" tab, at `/maths`; also linked from the home page and the AI games page). Each one is labelled "✨ AI game", and Tara reads every sum and word aloud. Sums and words fit the child's class (LKG, UKG, Class 1–4, read from the class name, e.g. "Class 2 A" or "Std IV"; Class 1 if it doesn't say), but the grade is never shown.
- **Maths topics** by class: LKG counting pictures, adding pictures to 5, one more; UKG counting to 20, adding and taking away pictures to 10, before & after; Class 1 adding and subtracting to 20, missing number; Class 2 2-digit sums, tables of 2, 3, 4, 5 and 10; Class 3 3-digit sums, tables to 10, dividing; Class 4 4-digit sums, 2-digit × 1-digit, dividing, tables to 12. Every class also has "Mixed". New sums every time, made in the browser (`src/maths.ts`), with no AI cost.
- **🎈 Balloon Pop:** 10 sums; pop the balloon with the right answer. First tries count, with up to 3 stars.
- **⏱️ Beat the Clock:** as many sums as you can in 60 seconds.
- **🏎️ Maths Race:** each right answer moves your car; get 10 right before Tara's car finishes.
- From Class 1 the timed games use a number pad (or the keyboard); LKG and UKG tap the answer.
- **🌧️ Word Rain** (typing): 20 words fall from the sky, slowly (14 to 17 s each, slowed down on 2026-12-04) and a little faster each time; type each one before it lands, and 3 on the ground ends the round. LKG types letters, UKG 3-letter words, and the words get longer up to Class 4.
- Every round is saved (`maths_results`), with best scores per game and the last rounds on the page. Teachers and parents see them too, and a round counts for the day's streak.

- **When Groq says no** (429): the free plan gives each model 8,000 tokens a minute and 1,000 requests a day, and a chat turn is about 1,500 tokens. When `gpt-oss-120b` is used up, the smaller `openai/gpt-oss-20b` (with its own allowance) answers instead; if both are, the Worker waits up to 6 s for the minute's allowance to come back (Whisper too). Only after that does Tara say "Tara is resting right now".
- **Tara's voice:** ZONOS3-Mini "Ananya" (female, Indian accent), nothing else. The app fetches each whole clip and plays it through Web Audio, which the first tap anywhere starts, so phones and Safari let Tara talk after an AI reply arrives (an `<audio>` player, also unlocked by that tap, is the backup; it loops silence while she talks so iPhones on silent still play her). "Slow" asks ZONOS3-Mini for its slow speaking rate.
- **Speed:** a long line's pieces are all asked for at once and sent as each is ready, so Tara starts talking once the first piece is made; saved lines play at once after the first time. The mic stops listening 1.6 s after the child stops talking in chat and games (1.4 s in the puzzle): children pause mid-sentence, and a shorter wait cut them off. When Whisper names a language no child here speaks (Tagalog or Norwegian for quiet English, or for a fan's hum), it counts as English, so noise it turned into words ("Thank you for watching.") is dropped like any other.

**Teachers**
- Teacher pages are plain white. The sign-in page and every page children and parents see have the same bright cartoon classroom behind them (`.classroom-scene`; it replaced the cartoon forest on 2026-12-04, so there are no trees anywhere).
- The Vins Spark logo (the user's own, `public/vins-spark-logo.webp`) is on the sign-in page, in the top bar, on a white tile in the teachers' sidebar and on the join-class page; its picture part (the book, the children and the star) is the browser-tab and phone home-screen icon (`public/favicon.png`, `public/apple-touch-icon.png`).
- **Dashboard** (`/`): a purple sidebar (Home, My class, Attendance, Marks, Lesson plans, Student view, AI Studio; My class, Attendance and Marks open the class last looked at). At the top: students, attendance today, how many students used the app today, and the latest exam average. Then, for one class (tabs when there are several): **Today's update**, the teacher's daily note to parents (saved per class per day in `class_notes`, edited in place) with the class's three newest AI Studio drawings; quick actions (write the note, mark attendance, enter marks, add students); today's attendance as a row of faces; and every class as a tile.
- Lesson plans from D1: the unit overview, the period allocation table, and each period's sections, resources, plan steps, lab notes and homework. They print cleanly.
- Teachers sign up with the teacher code (the `TEACHER_CODE` secret). Only teachers can make accounts.
- **Add students:** type each child's name and their parent's mobile number (both required; a 10-digit Indian mobile, with or without +91 or 0), or paste a "name, number" list. Each child gets a short username made from their first name and 2 digits (like `riya42`), and a 4-digit password (like `5831`), inside that class. The passwords are shown once, as printable login slips. The parent's number shows in the roster and on the student's page, where it can be changed.
- Classes with join codes (for moving a student between classes), today's attendance as a row of faces on the class overview, a roster with stars, points, attendance and last practice, and a progress grid by period.
- **Attendance** (`/class/:id/attendance`): pick a day and mark each student Present or Absent (each tap saves; "Mark everyone present" fills the rest), or mark the day a **Holiday** (with an optional name, like Diwali; it clears that day's marks, shows as H and doesn't count towards attendance). Below it is the month's register: dates across, P/A per student, each student's present/absent/% and each day's count. It prints. Each student's page lists their attendance and the days they were absent.
- **Marks** (`/class/:id/marks`, `/exam/:id`): make an exam (like "Unit Test 1") with its subjects and maximum marks; a new exam starts with the last exam's subjects. The marks sheet saves as you type (AB = absent; Enter moves down) and works out each student's total, %, grade (CBSE A1–E), rank and pass/fail (33% in every subject), plus each subject's class average and highest mark. Exams can be renamed, re-dated, have subjects added or removed, printed and deleted. Each student's page shows their marks in every exam.
- Per-student history: every try, with what they said or chose, plus their chats with Tara, typing results and drawings. Teachers can also set a new password, remove a student from a class, or delete a student for good (the account and all their work).
- Student view: teachers can try every activity (their tries aren't saved).

**Parents**
- The sign-in page has two tabs, **Parent** (first) and **Teacher**; children don't sign in on their own. Parents sign in with their child's username and the mobile number they gave the teacher. It follows the user's second mock-up (2026-12-04): a bright classroom, the Vins Spark logo (the user's own, `public/vins-spark-logo.webp`, with its background taken out), a tilted "Learn, Speak & Shine!" on one line with a purple "For Little Learners | KG to Grade 4" ribbon under it, two children and a robot at a table along the bottom of the screen, and a lavender glass card (Parent and Teacher pills, the labels inside the boxes, a Login button and "Forgot your login details?", which tells parents to contact their child's teacher). The pictures (`public/signin/`) were made with Gemini 3 Pro Image from the mock-up; the white background was taken out of the children's picture.
- The session is on the child's account, so the child learns from the parent's sign-in with no login of their own. The menu has **Overview** (the report), **Learn** (the child's home at `/kids`), **AI Studio** and **Games**. Everything done there saves to the child's stars and shows in the report.
- A parent can change their child's picture ("Change picture" on the report).
- The overview (`/`) is a progress report, with a "Start learning" card for the child at the top, then the teacher's latest daily note (from the last week): school attendance (%, a month calendar with present, absent and holiday days, and the days absent), the **progress card** (closed until the parent taps it open; laid out like a school report with lined tables: the child's photo and details, subjects down and exams across with total, %, grade, result and each subject's average, their learning in the app, and signature lines; **Download** saves it as an A4 PNG drawn on a canvas, `src/progressCard.ts`), app lessons and practice, skills, badges, progress per unit, and the lesson tries of the last 24 hours (when, which activity and the score; **History** shows the older ones too). "Last active" (here and on the teacher's pages) is the child's latest practice of any kind (lessons, chats, typing, drawings, AI games, maths, listening and phonics games), shown with the day and time. Since 2026-12-04 the child's words and sentences (what they said or chose, chats with Tara, typing, drawings and games) show only on the teacher's student page, not here.
- If the teacher changes the number, anyone signed in with the old one is signed out. A new student password doesn't sign the parent out.

The teacher plans for periods 1–3 come from the "Level B Week 1" lesson plan PDF. The student activities were written for this app.

## Commands

```sh
npm install
npm run db:migrate:local   # local D1 for development
npm run dev                # build + wrangler dev on http://localhost:8787
npm run typecheck

npm run db:migrate         # apply migrations to the real D1
npm run deploy             # build + deploy the Worker
npx wrangler secret put TEACHER_CODE   # the code teachers type to make an account
npx wrangler secret put GROQ_API_KEY   # the Groq key for all of Tara's AI
npx wrangler secret put ZYPHRA_API_KEY       # the Zyphra Cloud key for Tara's voice (ZONOS3-Mini)
npx wrangler secret put ELEVENLABS_API_KEYS  # ElevenLabs keys, one per line (her voice until the Zyphra key is set)
npx wrangler secret put GEMINI_API_KEY       # Google Gemini key for her backup voice
```

For local development, put `TEACHER_CODE="something"` and `GROQ_API_KEY="..."` in `.dev.vars`.

## Adding or changing lessons

Lessons live in D1. `scripts/seed-level-b-unit-1.mjs` generates `migrations/0002_level_b_unit_1.sql`, and `scripts/seed-level-b-unit-2.mjs` generates `migrations/0009_level_b_unit_2.sql` (its ids start after Unit 1's: weeks 5–7, periods 13–21, activities from 201). D1 never re-runs a migration it has applied, so make each change as a new migration, `migrations/0003_….sql`, then `npm run db:migrate`.

An activity's `kind` and `data` shapes are listed in `src/types.ts` (`ActivityData`).

## Files

```
worker/index.ts     API router + daily clean-up cron
worker/auth.ts      sign-up, sign-in, sessions (PBKDF2 passwords, httpOnly cookie)
worker/learn.ts     course, progress, attempts
worker/teacher.ts   classes, class progress, student history
worker/groq.ts      every Groq call: chat, drawings, hearing
worker/zonos.ts     Tara's voice through ZONOS3-Mini on Zyphra Cloud (MP3)
worker/eleven.ts    Tara's voice through ElevenLabs until the Zyphra key is set (MP3, several keys)
worker/gemini.ts    Tara's backup voice through Gemini (WAV)
worker/voice.ts     what the child said, Tara's voice (cached in D1), Tara's feedback
worker/studio.ts    AI Studio: chat, typing results, drawings + vision guess
worker/games.ts     AI games: picture puzzle, guess my secret, storybook, talking with parents
worker/maths.ts     maths & typing game results and best scores
src/maths.ts        the sums for each class and topic, and the Word Rain words
src/listening.ts    the listening games' words, rhymes and coloured cards
worker/listen.ts    hearing the child with Gemini
src/App.tsx         sign-in, loading, routes
src/components/     screens; activities/ has one file per activity type, studio/ the AI Studio, maths/ the maths & typing games
src/score.ts        how spoken answers are scored
src/stats.ts        stars, streaks, "up next", badges
src/lessons.ts      lesson sets: the next 8 unfinished activities
worker/clean.ts     the bad words Tara must never say or show
worker/paint.ts     storybook pages painted by Gemini
migrations/         D1 schema + Unit 1 content
```
