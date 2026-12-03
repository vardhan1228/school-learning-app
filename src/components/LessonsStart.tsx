// /lessons: starts a lesson set (the next 8 unfinished activities, see lessons.ts) and goes to its
// first activity. When every activity is finished, there's nothing to repeat: Tara says so, and
// offers the lesson path and the games instead.
import { useEffect, useState } from "react";

import { startSet } from "../lessons";
import { Link, navigate } from "../router";
import { useApp } from "../state";
import { Tara } from "./Tara";
import { Page } from "./ui";

export function LessonsStart() {
  const { course, progress, user } = useApp();
  const [allDone, setAllDone] = useState(false);

  useEffect(() => {
    const ids = startSet(course, progress);
    if (ids.length) navigate(`/activity/${ids[0]}`, { replace: true });
    else setAllDone(true);
    // Only when the page opens: a new set each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!allDone) return <Page>{null}</Page>;
  const lastUnit = course.units.at(-1);
  return (
    <Page>
      <section className="lessons-done card">
        <Tara size={150} full />
        <div>
          <p className="eyebrow">Every lesson finished</p>
          <h1>You did them all! 🎓</h1>
          <p className="muted">
            {user.name.split(" ")[0]}, you finished every lesson. Go for 3 stars on your lesson path, or play a game with Tara.
          </p>
          <div className="lessons-done-actions">
            {lastUnit && (
              <Link to={`/unit/${lastUnit.id}`} className="btn btn-primary btn-lg">
                My lesson path
              </Link>
            )}
            <Link to="/maths" className="btn btn-soft btn-lg">
              🎈 Games
            </Link>
            <Link to="/studio/talk" className="btn btn-soft btn-lg">
              💬 Talk to Tara
            </Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
