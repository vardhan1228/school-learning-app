// A tiny router: real paths (the Worker serves the app for any of them) and history.
import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";

// "/" is the school portal's landing page (public/index.html), so the app's own home, which the
// app still calls "/", is at /app in the address bar.
export const APP_HOME = "/app";
export const toUrl = (path: string) => (path === "/" ? APP_HOME : path.startsWith("/?") || path.startsWith("/#") ? APP_HOME + path.slice(1) : path);
const fromUrl = (pathname: string) => (pathname === APP_HOME || pathname === `${APP_HOME}/` ? "/" : pathname);

export function navigate(path: string, { replace = false } = {}): void {
  path = toUrl(path);
  if (replace) history.replaceState(null, "", path);
  else history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0 });
}

export function usePath(): string {
  const [path, setPath] = useState(() => fromUrl(location.pathname));
  useEffect(() => {
    const onChange = () => setPath(fromUrl(location.pathname));
    window.addEventListener("popstate", onChange);
    return () => window.removeEventListener("popstate", onChange);
  }, []);
  return path;
}

// "/unit/:id" against "/unit/3" -> { id: "3" }, or null.
export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split("/").filter(Boolean);
  const s = path.split("/").filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}

export function Link({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={toUrl(to)} onClick={go} {...rest} />;
}
