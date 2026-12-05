// The Worker: /api/* is handled here. The school portal (public/*.html: landing, login, parent,
// teacher, admin, student, hub) is served as files; every other path is the React app (app.html).
//
//   GET  /api/school        the portal's shared data (notices, exam dates, notes, subjects, students,
//                           leave, absences): only what this user may see (worker/school.ts)
//   POST /api/school/sync   save the portal's changes, each checked against the user's role
//
//   POST /api/auth/signup (teachers only) | /api/auth/login | /api/auth/logout     GET /api/auth/me
//   POST /api/auth/parent   a parent signs in with their child's username and their mobile
//   GET  /api/parent        the parent's look at their child: class, teacher and everything they did
//   POST /api/classes/:id/students   a teacher makes student accounts (with a parent mobile) in their class
//   POST /api/students/:id/parent    a teacher changes a student's parent mobile
//   GET|POST /api/classes/:id/attendance   a month's register (?month=YYYY-MM) | mark a day present or absent
//   POST /api/classes/:id/holiday    make a day a holiday for the class, or a school day again
//   POST /api/classes/:id   change a class's name and its class teacher's name
//   POST /api/classes/:id/note       the teacher's note to parents for a day ("Today's update")
//   GET|POST /api/leave   leave requests (a parent's, or one class's: ?class=) | a parent asks for leave
//   POST /api/leave/:id/cancel   the parent takes back a waiting one   POST /api/leave/:id/decide   the teacher answers
//   GET|POST /api/classes/:id/exams        a class's exams | a new exam with its subjects and maximum marks
//   GET|POST /api/exams/:id   an exam's marks sheet | change its name, date and subjects
//   POST /api/exams/:id/marks   save marks (or AB for absent)      POST /api/exams/:id/delete
//   POST /api/me/class   join a class by code      POST /api/me/avatar (teachers)
//   GET  /api/photos/:id   a student's photo      POST /api/students/:id/photo   the teacher adds or changes it (JPEG)
//   GET  /api/course     units > weeks > periods > activities (teachers also get lesson plans)
//   GET  /api/progress   the student's stars per activity and practice days
//   POST /api/attempts   save a try at an activity
//   POST /api/transcribe what the student said      GET /api/speak?text=  Tara's voice (MP3)
//   POST /api/tutor      Tara's feedback on a presentation   POST /api/voice-log  a line that didn't play
//   POST /api/talk       chat with Tara         POST /api/typing  a typed sentence's result
//   GET  /api/studio     typing records, drawings, chat count
//   GET|POST /api/games  finished games | start Picture Puzzle, Guess My Secret, Storybook or Talking with Parents
//   GET  /api/games/:id  a game as it stands (to read a storybook again)
//   GET  /api/games/:id/image   a Picture Puzzle's picture    GET /api/games/:id/page?n=  a storybook page's picture
//   POST /api/games/:id/play   a guess, question or story line (or giveUp), and Tara's answer
//   POST /api/drawings   save a drawing, Tara guesses it    GET /api/drawings/:id  the PNG
//   POST /api/drawings/:id/delete
//   GET|POST /api/classes, GET /api/classes/:id, GET /api/students/:id,
//   POST /api/students/:id/password, POST /api/students/:id/remove,
//   POST /api/students/:id/delete   (teachers; delete takes the account and all its work)
import { currentUser, joinClass, login, logout, parentLogin, requireUser, signup, updateAvatar } from "./auth";
import { classAttendance, saveAttendance, setHoliday } from "./attendance";
import { HttpError, json, type Env } from "./http";
import { course, progress, saveAttempt } from "./learn";
import { createExam, deleteExam, examDetail, listExams, saveMarks, updateExam } from "./marks";
import { listMaths, saveMaths } from "./maths";
import { askLeave, cancelLeave, decideLeave, listLeave } from "./leave";
import { parentHome } from "./parent";
import { bookPage, gameImage, getGame, keepPicture, listGames, playGame, startGame } from "./games";
import { deleteDrawing, drawingImage, saveDrawing, saveTyping, studio, talk } from "./studio";
import {
  addStudents,
  classDetail,
  createClass,
  deleteStudent,
  listClasses,
  removeStudent,
  resetStudentPassword,
  saveNote,
  setParentPhone,
  studentDetail,
  updateClass,
} from "./teacher";
import { speak, transcribe, tutor, voiceLog } from "./voice";
import { photoImage, studentPhoto } from "./photo";
import { schoolData, schoolSync } from "./school";

async function route(request: Request, env: Env, url: URL, ctx: ExecutionContext): Promise<Response> {
  const path = url.pathname.replace(/^\/api\//, "").replace(/\/$/, "");
  const [section, id, action] = path.split("/");
  const method = request.method;

  // Cookies are SameSite=Lax already; this also turns away cross-site form posts outright.
  if (method !== "GET" && method !== "HEAD") {
    const origin = request.headers.get("Origin");
    if (origin && new URL(origin).host !== url.host) throw new HttpError(403, "Not allowed from another site.");
  }

  switch (`${method} ${section}${id ? "/:id" : ""}${action ? `/${action}` : ""}`) {
    case "POST auth/:id":
      if (id === "signup") return signup(request, env);
      if (id === "login") return login(request, env);
      if (id === "parent") return parentLogin(request, env);
      if (id === "logout") return logout(request, env);
      break;
    case "GET auth/:id":
      if (id === "me") return json({ user: await currentUser(request, env) });
      break;
    case "POST me/:id":
      if (id === "class") return joinClass(request, env, await requireUser(request, env, "student", { classless: true }));
      if (id === "avatar") return updateAvatar(request, env, await requireUser(request, env, undefined, { classless: true }));
      break;
    case "GET school":
      return schoolData(env, await requireUser(request, env, undefined, { classless: true }));
    case "POST school/:id":
      if (id === "sync") return schoolSync(request, env, await requireUser(request, env, undefined, { classless: true }));
      break;
    case "GET course":
      return course(env, await requireUser(request, env));
    case "GET progress":
      return progress(env, await requireUser(request, env), url);
    case "POST attempts":
      return saveAttempt(request, env, await requireUser(request, env));
    case "POST transcribe":
      return transcribe(request, env, await requireUser(request, env));
    case "GET speak":
      return speak(env, await requireUser(request, env), url, ctx);
    case "POST voice-log":
      return voiceLog(request, await requireUser(request, env));
    case "POST tutor":
      return tutor(request, env, await requireUser(request, env));
    case "POST talk":
      return talk(request, env, await requireUser(request, env));
    case "POST typing":
      return saveTyping(request, env, await requireUser(request, env));
    case "GET maths":
      return listMaths(env, await requireUser(request, env));
    case "POST maths":
      return saveMaths(request, env, await requireUser(request, env));
    case "GET games":
      return listGames(env, await requireUser(request, env));
    case "POST games":
      return startGame(request, env, await requireUser(request, env));
    case "POST games/:id/play":
      return playGame(request, env, await requireUser(request, env), id);
    case "GET games/:id":
      return getGame(env, await requireUser(request, env), id);
    case "GET games/:id/page":
      return bookPage(env, await requireUser(request, env), id, url);
    case "POST games/:id/image":
    case "POST games/:id/page":
      return keepPicture(request, env, await requireUser(request, env), id, url);
    case "GET games/:id/image":
      return gameImage(env, await requireUser(request, env), id);
    case "GET studio":
      return studio(env, await requireUser(request, env));
    case "POST drawings":
      return saveDrawing(request, env, await requireUser(request, env));
    case "GET drawings/:id":
      return drawingImage(env, await requireUser(request, env), id);
    case "GET photos/:id":
      return photoImage(env, await requireUser(request, env, undefined, { classless: true }), id);
    case "POST drawings/:id/delete":
      return deleteDrawing(env, await requireUser(request, env), id);
    case "GET parent":
      return parentHome(env, await requireUser(request, env, "parent"));
    case "GET leave":
      return listLeave(env, await requireUser(request, env), url);
    case "POST leave":
      return askLeave(request, env, await requireUser(request, env, "parent"));
    case "POST leave/:id/cancel":
      return cancelLeave(env, await requireUser(request, env, "parent"), id);
    case "POST leave/:id/decide":
      return decideLeave(request, env, await requireUser(request, env, "teacher"), id);
    case "GET classes":
      return listClasses(env, await requireUser(request, env, "teacher"), url);
    case "POST classes":
      return createClass(request, env, await requireUser(request, env, "teacher"));
    case "GET classes/:id":
      return classDetail(env, await requireUser(request, env, "teacher"), id, url);
    case "POST classes/:id":
      return updateClass(request, env, await requireUser(request, env, "teacher"), id);
    case "GET classes/:id/attendance":
      return classAttendance(env, await requireUser(request, env, "teacher"), id, url);
    case "POST classes/:id/attendance":
      return saveAttendance(request, env, await requireUser(request, env, "teacher"), id);
    case "POST classes/:id/holiday":
      return setHoliday(request, env, await requireUser(request, env, "teacher"), id);
    case "POST classes/:id/note":
      return saveNote(request, env, await requireUser(request, env, "teacher"), id);
    case "GET classes/:id/exams":
      return listExams(env, await requireUser(request, env, "teacher"), id);
    case "POST classes/:id/exams":
      return createExam(request, env, await requireUser(request, env, "teacher"), id);
    case "GET exams/:id":
      return examDetail(env, await requireUser(request, env, "teacher"), id);
    case "POST exams/:id":
      return updateExam(request, env, await requireUser(request, env, "teacher"), id);
    case "POST exams/:id/marks":
      return saveMarks(request, env, await requireUser(request, env, "teacher"), id);
    case "POST exams/:id/delete":
      return deleteExam(env, await requireUser(request, env, "teacher"), id);
    case "POST classes/:id/students":
      return addStudents(request, env, await requireUser(request, env, "teacher"), id);
    case "GET students/:id":
      return studentDetail(env, await requireUser(request, env, "teacher"), id);
    case "POST students/:id/photo":
      return studentPhoto(request, env, await requireUser(request, env, "teacher"), id);
    case "POST students/:id/password":
      return resetStudentPassword(request, env, await requireUser(request, env, "teacher"), id);
    case "POST students/:id/parent":
      return setParentPhone(request, env, await requireUser(request, env, "teacher"), id);
    case "POST students/:id/remove":
      return removeStudent(env, await requireUser(request, env, "teacher"), id);
    case "POST students/:id/delete":
      return deleteStudent(env, await requireUser(request, env, "teacher"), id);
  }
  throw new HttpError(404, "Not found.");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/assets/")) {
      // A file from an older version isn't there any more. Say so, rather than sending the app's
      // page as a script (which the browser would keep for a year and show as a blank page).
      const res = await env.ASSETS.fetch(request);
      if (res.status === 200 && res.headers.get("Content-Type")?.includes("text/html"))
        return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
      return res;
    }
    if (!url.pathname.startsWith("/api/")) {
      // A portal page or a file in dist/ (served at its exact name: html_handling is "none"), the
      // landing page at /, or one of the React app's own pages (app.html) for any other path.
      if (url.pathname === "/") return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
      const res = await env.ASSETS.fetch(request);
      if (res.status !== 404 || !["GET", "HEAD"].includes(request.method)) return res;
      if (/\.[a-z0-9]+$/i.test(url.pathname)) return res;
      // Old links without .html (/parent, /login…) go to the page.
      const page = url.pathname.match(/^\/(index|login|parent|teacher|admin)\/?$/);
      if (page) return Response.redirect(new URL(`/${page[1]}.html${url.search}`, url).href, 301);
      return env.ASSETS.fetch(new Request(new URL("/app.html", url), request));
    }
    try {
      return await route(request, env, url, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json(e.code ? { error: e.message, code: e.code } : { error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  },

  // Daily tidy-up: expired sessions and old rate-limit counters.
  async scheduled(_controller, env) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?1").bind(new Date().toISOString()),
      env.DB.prepare("DELETE FROM rate_limits WHERE day < date('now', '-3 days')"),
    ]);
  },
} satisfies ExportedHandler<Env>;
