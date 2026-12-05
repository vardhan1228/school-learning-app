// Small shared pieces: stars, bars, rings, counting numbers, icons, the menus, loading and error boxes.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { classLabel, useClassInfo } from "../classInfo";
import { Link, usePath } from "../router";
import { APP_NAME, useApp } from "../state";
import { Avatar } from "./Avatar";
import { Tara } from "./Tara";

export function Stars({ count, size = "md", label }: { count: number; size?: "sm" | "md" | "lg"; label?: string }) {
  return (
    <span className={`stars stars-${size}`} role="img" aria-label={label ?? `${count} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < count ? "star on" : "star"} style={{ animationDelay: `${i * 160}ms` }}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Bar({ value, tone = "primary", label }: { value: number; tone?: "primary" | "sun" | "accent" | "good"; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={`bar bar-${tone}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

// Paper confetti for a win (CSS animation; hidden from screen readers).
const CONFETTI_COLORS = ["#ffc83d", "#ff7a59", "#0f9d8a", "#7c5cff", "#3fa9f5", "#ff5fa2"];

export function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 40 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 10) * 0.07}s`,
            animationDuration: `${1.6 + (i % 5) * 0.25}s`,
            transform: `rotate(${i * 29}deg)`,
          }}
        />
      ))}
    </div>
  );
}

// A full-screen party for a big win: two party poppers burst confetti from the bottom corners,
// more confetti rains down, and a big message pops up. Tap anywhere, press a key, or wait.
const POP_PIECES = 34;
export function PartyPop({
  emoji = "🏆",
  title,
  message,
  onDone,
  ms = 4500,
}: {
  emoji?: string;
  title: string;
  message: string;
  onDone: () => void;
  ms?: number;
}) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const close = () => done.current();
    const timer = setTimeout(close, ms);
    window.addEventListener("keydown", close);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", close);
    };
  }, [ms]);
  // Each piece flies out at its own angle and distance; the same every render.
  const pieces = (side: 1 | -1) =>
    Array.from({ length: POP_PIECES }, (_, i) => {
      const angle = ((18 + ((i * 37) % 64)) * Math.PI) / 180;
      const distance = 45 + ((i * 53) % 50);
      return (
        <i
          key={i}
          style={
            {
              "--x": `${side * Math.cos(angle) * distance}vw`,
              "--y": `${-Math.sin(angle) * distance}vh`,
              "--r": `${side * (180 + ((i * 97) % 540))}deg`,
              "--delay": `${(i % 6) * 0.03}s`,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              borderRadius: i % 3 === 0 ? "50%" : "2px",
            } as CSSProperties
          }
        />
      );
    });
  return (
    <div className="party" role="status" aria-live="assertive" onClick={() => done.current()}>
      <Confetti />
      <div className="popper popper-left" aria-hidden>
        <span className="popper-cone">🎉</span>
        {pieces(1)}
      </div>
      <div className="popper popper-right" aria-hidden>
        <span className="popper-cone">🎉</span>
        {pieces(-1)}
      </div>
      <div className="party-card">
        <span className="party-emoji" aria-hidden>
          {emoji}
        </span>
        <h2>{title}</h2>
        <p>{message}</p>
        <span className="party-tap">Tap anywhere to keep going</span>
      </div>
    </div>
  );
}

// The Vins Spark logo, with "Havins Technologies" under the name (the user's own logo, put in
// everywhere on 2026-12-04).
export function BrandLogo() {
  return <img className="brand-logo" src="/vins-spark-logo.webp" width={1100} height={310} alt={APP_NAME} />;
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="center-box" role="status">
      <span className="spinner" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A number that counts up from 0 when it first shows (straight to the value with reduced motion).
export function CountUp({ value, ms = 700 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0));
  useEffect(() => {
    if (reducedMotion() || value === 0) return setShown(value);
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return <span>{shown}</span>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-box" role="alert">
      <span aria-hidden>😕</span>
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-soft" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

// Line icons, drawn on a 24px grid like SF Symbols.
const ICONS = {
  home: (
    <>
      <path d="M3.5 11 12 4l8.5 7" />
      <path d="M5.5 9.5v10h13v-10" />
      <path d="M10 19.5v-5h4v5" />
    </>
  ),
  // Plus, minus, times and divide.
  maths: (
    <>
      <path d="M7.5 4.5v6M4.5 7.5h6" />
      <path d="M13.5 7.5h6" />
      <path d="M5.2 14.7l4.6 4.6M9.8 14.7l-4.6 4.6" />
      <path d="M13.5 17h6" />
      <circle cx="16.5" cy="14.2" r="0.4" />
      <circle cx="16.5" cy="19.8" r="0.4" />
    </>
  ),
  sparkles: (
    <>
      <path d="M11 3.5 12.9 8.6 18 10.5l-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z" />
      <path d="M18.5 15.5 19.3 17.7 21.5 18.5l-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c1.4-3.8 4.2-5.8 7.5-5.8s6.1 2 7.5 5.8" />
    </>
  ),
  classes: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 19.5c1-3.4 3.5-5.4 6.5-5.4s5.5 2 6.5 5.4" />
      <path d="M15.5 5.3a3.5 3.5 0 0 1 0 6.4" />
      <path d="M18 14.4c1.7.8 2.9 2.5 3.5 5.1" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5C10.3 5 7.8 4.5 4 4.8v13.5c3.8-.3 6.3.2 8 1.7" />
      <path d="M12 6.5c1.7-1.5 4.2-2 8-1.7v13.5c-3.8-.3-6.3.2-8 1.7z" />
    </>
  ),
  cap: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14z" />
      <path d="M6.5 11.5v4.5c3 2.3 8 2.3 11 0v-4.5" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.8" />
      <rect x="13" y="4" width="7" height="7" rx="1.8" />
      <rect x="4" y="13" width="7" height="7" rx="1.8" />
      <rect x="13" y="13" width="7" height="7" rx="1.8" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5.5" y="4.5" width="13" height="16" rx="2.5" />
      <path d="M9.5 3.5h5v2.5h-5zM9 11h6M9 14.5h6M9 18h3.5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />
      <path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18h3" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.8 12.2 8.7-8.7M16.5 6.5l2.5 2.5M14 9l2 2" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.8 3.6M6.2 6.9C3.8 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.4-.6 4.7-1.4" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  pencil: (
    <>
      <path d="M4.5 19.5 5.4 15 15.8 4.6a2.1 2.1 0 0 1 3 3L8.4 18z" />
      <path d="m13.8 6.6 3 3" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.7" />
      <path d="m4 17.5 5-4.5 3.5 3 3-2.5 4.5 4" />
    </>
  ),
  chart: <path d="M6 19.5v-6M12 19.5v-11M18 19.5v-15" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="m8.6 13.3-1.6 7.2 5-2.6 5 2.6-1.6-7.2" />
    </>
  ),
  activity: <path d="M3 12h4l2.5-6.5 5 13 2.5-6.5h4" />,
  chat: (
    <>
      <path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 1-1.5 1.5h-8l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V6.5A1.5 1.5 0 0 1 5 5z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  sound: (
    <>
      <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  puzzle: <path d="M5 8.5h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4V19H5v-3.5a2 2 0 1 0 0-4z" />,
  keyboard: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r="0.6" />
      <circle cx="12" cy="12" r="0.6" />
      <circle cx="15" cy="15" r="0.6" />
    </>
  ),
  userCheck: (
    <>
      <circle cx="9.5" cy="8" r="4" />
      <path d="M2.5 20c1.2-3.6 3.8-5.6 7-5.6 1.6 0 3 .5 4.2 1.4" />
      <path d="m15.5 17.5 2 2 4-4.5" />
    </>
  ),
};
export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONS[name]}
    </svg>
  );
}

// Apple Watch-style rings: each one fills to its value (0 to 1), outermost first.
export function Rings({ rings, size = 116 }: { rings: { value: number; color: string; label: string }[]; size?: number }) {
  const stroke = 12;
  const gap = 3;
  const c = size / 2;
  return (
    <svg className="rings" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={rings.map((r) => r.label).join(", ")}>
      {rings.map((r, i) => {
        const radius = c - stroke / 2 - i * (stroke + gap);
        const len = 2 * Math.PI * radius;
        const off = len * (1 - Math.max(0, Math.min(1, r.value)));
        return (
          <g key={r.label} style={{ "--ring": r.color } as CSSProperties}>
            <circle className="ring-track" cx={c} cy={c} r={radius} strokeWidth={stroke} />
            <circle
              className="ring-fill"
              cx={c}
              cy={c}
              r={radius}
              strokeWidth={stroke}
              strokeDasharray={len}
              strokeDashoffset={off}
              style={{ "--len": `${len}px`, animationDelay: `${200 + i * 140}ms` } as CSSProperties}
            />
          </g>
        );
      })}
    </svg>
  );
}

// `also`: paths in the same section. `on`: the exact pages this item is for, which wins over a
// section match. `side`: in the teacher's sidebar only, not the top bar or the phone tab bar.
// `tab`: in the phone tab bar only, not the top bar.
type NavItem = { to: string; also?: string[]; on?: RegExp; side?: true; tab?: true; label: string; short?: string; icon: IconName };
// Tara's pages are for learning only (the user asked, 2026-12-05): class management (attendance,
// marks, leave, notes, lesson plans) is on the school portal (public/teacher.html, parent.html).
const TEACHER_NAV: NavItem[] = [
  { to: "/", also: ["/unit/", "/activity/"], label: "Lessons", icon: "cap" },
  { to: "/studio", also: ["/studio/"], label: "AI Studio", icon: "sparkles" },
  { to: "/maths", also: ["/maths/", "/listen/"], label: "Games", icon: "maths" },
];
// AI Studio and Games are off the top bar (the user asked on 2026-12-04; the Learn page's menu has
// them), but stay in the phone tab bar.
const STUDENT_NAV: NavItem[] = [
  { to: "/", also: ["/unit/", "/activity/"], label: "Home", icon: "home" },
  { to: "/studio", also: ["/studio/"], tab: true, label: "AI Studio", icon: "sparkles" },
  { to: "/maths", also: ["/maths/"], tab: true, label: "Games", icon: "maths" },
  { to: "/me", label: "My profile", short: "Me", icon: "user" },
];
// A parent's menu: what their child can do from the same sign-in. The report (attendance, leave,
// marks) is on the school portal (public/parent.html).
const PARENT_NAV: NavItem[] = [
  { to: "/kids", also: ["/unit/", "/activity/", "/lessons"], label: "Learn", icon: "book" },
  { to: "/studio", also: ["/studio/"], label: "AI Studio", short: "Studio", icon: "sparkles" },
  { to: "/maths", also: ["/maths/", "/listen/"], label: "Games", icon: "maths" },
];

// The menu item for the page you're on.
const currentItem = (items: NavItem[], path: string) =>
  items.find((i) => i.on?.test(path)) ?? items.find((i) => path === i.to || (i.also ?? []).some((p) => path.startsWith(p)));

// A glass pill behind the current link that slides to the new one when the page changes.
function useNavPill(path: string) {
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const place = () => {
      const current = nav.current?.querySelector<HTMLElement>('a[aria-current="page"]');
      const p = pill.current;
      if (!p) return;
      p.style.opacity = current?.offsetWidth ? "1" : "0";
      if (current) {
        p.style.width = `${current.offsetWidth}px`;
        p.style.height = `${current.offsetHeight}px`;
        p.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`;
      }
    };
    // The first time, jump straight there; after that it slides.
    if (!placed.current && pill.current) {
      pill.current.style.transition = "none";
      place();
      void pill.current.offsetWidth;
      pill.current.style.transition = "";
      placed.current = true;
    }
    place();
    const resize = new ResizeObserver(place);
    if (nav.current) resize.observe(nav.current);
    return () => resize.disconnect();
  }, [path]);
  return { nav, pill };
}

// The menu, as links in the top bar on wide screens and as a floating tab bar on phones. The link
// for the section you're in gets aria-current.
function NavBar({ items: all, tabbar }: { items: NavItem[]; tabbar?: boolean }) {
  const path = usePath();
  const { nav, pill } = useNavPill(path);
  const items = all.filter((i) => !i.side && (tabbar || !i.tab));
  const current = currentItem(items, path);
  return (
    <nav className={tabbar ? "tabbar" : "topnav"} aria-label="Main" ref={nav}>
      <span className="nav-pill" ref={pill} aria-hidden />
      {items.map((item) => {
        const here = item === current;
        return (
          <Link key={item.to} to={item.to} aria-current={here ? "page" : undefined}>
            <Icon name={item.icon} />
            <span>{tabbar ? (item.short ?? item.label) : item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// The school portal's page for this account.
export const portalPage = (user: { role: string; isAdmin?: boolean }) =>
  user.role === "parent" ? "/parent.html" : user.isAdmin ? "/admin.html" : "/teacher.html";

export function TopBar() {
  const { user, signOut } = useApp();
  const items = user.role === "teacher" ? TEACHER_NAV : user.role === "parent" ? PARENT_NAV : STUDENT_NAV;
  const teacher = user.role === "teacher";
  // A teacher sees the class they're on and its class teacher, not the account's name ("admin").
  const classInfo = useClassInfo();
  // Once the page scrolls under the bar, the bar's shadow deepens to separate it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Panels that stay put under the bar (the Overview menu, the Learn page's left panel) need its
  // height, which is shorter on a phone: --bar-h.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--bar-h", `${el.offsetHeight}px`);
    set();
    const watch = new ResizeObserver(set);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <>
      {teacher && <SideBar items={TEACHER_NAV} />}
      <header ref={bar} className={scrolled ? "topbar scrolled" : "topbar"}>
        <div className="topbar-inner">
          <Link to="/" className="brand" aria-label={`${APP_NAME} home`}>
            <BrandLogo />
          </Link>
          {/* Teachers on wide screens use the sidebar instead (CSS hides this). */}
          <NavBar items={items} />
          <div className="topbar-user">
            <Avatar value={user.avatar} size="sm" />
            <span className="topbar-name">
              {user.role === "parent" ? `${user.name.split(" ")[0]}'s parent` : user.role === "teacher" ? classInfo?.teacherName || "Class teacher" : user.name}
              {user.role === "teacher" && classInfo && <small>{classLabel(classInfo.name)}</small>}
            </span>
            {/* Back to the school portal (public/*.html), where this account's other pages are. */}
            {user.role !== "student" && (
              <a className="btn btn-soft btn-sm" href={portalPage(user)}>
                School portal
              </a>
            )}
            <button className="btn btn-ghost btn-sm" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <NavBar items={items} tabbar />
    </>
  );
}

// The teacher's menu down the left on wide screens: the logo, the links, and Tara reading.
function SideBar({ items }: { items: NavItem[] }) {
  const path = usePath();
  const current = currentItem(items, path);
  return (
    <aside className="sidebar">
      <Link to="/" className="sidebar-brand" aria-label={`${APP_NAME} home`}>
        <span className="sidebar-logo">
          <BrandLogo />
        </span>
        <span className="sidebar-role">Learning with Tara</span>
      </Link>
      <nav aria-label="Main">
        {items.map((item) => {
          const here = item === current;
          return (
            <Link key={item.to} to={item.to} aria-current={here ? "page" : undefined}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-tara" aria-hidden>
        <Tara size={110} full />
      </div>
    </aside>
  );
}

// A ring that fills to a percentage, with the number in the middle (the lesson path's header and
// the Learn page's units). `small` is the units' size.
export function Ring({ value, label, small }: { value: number; label: string; small?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const r = 42;
  const around = 2 * Math.PI * r;
  return (
    <div className={small ? "path-ring small" : "path-ring"} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r={r} className="path-ring-track" />
        {/* Nothing at 0%: a round line end would still draw a dot. */}
        {pct > 0 && <circle cx="50" cy="50" r={r} className="path-ring-fill" strokeDasharray={`${(around * pct) / 100} ${around}`} />}
      </svg>
      <span>
        <strong>{pct}%</strong>
        {!small && <small>done</small>}
      </span>
    </div>
  );
}

// `wide` for report pages; `full` uses the whole screen width (the lesson path).
export function Page({ children, wide, full }: { children: ReactNode; wide?: boolean; full?: boolean }) {
  return <main className={full ? "page page-full" : wide ? "page page-wide" : "page"}>{children}</main>;
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="back-link">
      ← {label}
    </Link>
  );
}

// "3 minutes ago", "yesterday", "12 Nov".
export function timeAgo(iso: string | null): string {
  if (!iso) return "Not yet";
  const then = new Date(iso);
  const min = Math.floor((Date.now() - then.getTime()) / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  // Whole calendar days, so 11 pm last night is "Yesterday", not "2 days ago".
  const days = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(then).setHours(12, 0, 0, 0)) / 86_400_000);
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

// "Last active" exactly: minutes for the last hour, then the day and the time ("Today, 4:35 pm",
// "Yesterday, 6:10 pm", "2 Dec, 9:15 am").
export function activeAt(iso: string | null): string {
  if (!iso) return "Not yet";
  const then = new Date(iso);
  const min = Math.floor((Date.now() - then.getTime()) / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const time = then.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const days = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(then).setHours(12, 0, 0, 0)) / 86_400_000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${then.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(days > 300 ? { year: "numeric" } : {}) })}, ${time}`;
}
