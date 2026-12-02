// "My class", "Attendance" and "Marks" in the teacher's menu open the class they last looked at, or
// their first class; with no class yet, the dashboard, where they make one.
import { useEffect, useState } from "react";

import { api } from "../../api";
import { navigate } from "../../router";
import { ErrorBox, Spinner } from "../ui";

const KEY = "bc-last-class";

export function lastClass(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberClass(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Private mode: the menu opens the first class instead.
  }
}

export function OpenClass({ page }: { page: "" | "/attendance" | "/marks" }) {
  const [error, setError] = useState("");
  useEffect(() => {
    api.classes().then(
      ({ classes }) => {
        const id = classes.find((c) => c.id === lastClass())?.id ?? classes[0]?.id;
        navigate(id ? `/class/${id}${page}` : "/", { replace: true });
      },
      (e: Error) => setError(e.message),
    );
  }, [page]);
  return error ? <ErrorBox message={error} /> : <Spinner />;
}
