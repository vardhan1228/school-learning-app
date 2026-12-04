// The class a teacher is looking at, so the top bar can show it and its class teacher ("Lakshmi ·
// Class 2A") instead of the account's name, which can be a shared "admin" (the user asked,
// 2026-12-04). The dashboard and the class pages keep it up to date.
import { useEffect, useState } from "react";

export type ClassInfo = { id: string; name: string; teacherName: string | null };

const KEY = "vs-class-info";
const EVENT = "vs-class-info";

function read(): ClassInfo | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as ClassInfo | null;
  } catch {
    return null;
  }
}

let current: ClassInfo | null = read();

export function rememberClassInfo(info: ClassInfo) {
  current = info;
  try {
    localStorage.setItem(KEY, JSON.stringify(info));
  } catch {
    // Private mode: it lasts until the page reloads.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useClassInfo(): ClassInfo | null {
  const [info, setInfo] = useState(current);
  useEffect(() => {
    const changed = () => setInfo(current);
    window.addEventListener(EVENT, changed);
    return () => window.removeEventListener(EVENT, changed);
  }, []);
  return info;
}

// "2A" reads "Class 2A"; "Class Nur" stays as it is.
export const classLabel = (name: string) => (/^class\b/i.test(name.trim()) ? name : `Class ${name}`);
