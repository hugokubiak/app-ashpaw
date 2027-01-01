// Écran Nouveautés : un article par version, le plus récent d'abord.
//
// Sections : Imports · Constantes · Composant

// ─── Imports ───
import { useEffect, useEffectEvent } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { releases } from "virtual:updates";
import { fr, LOCALE } from "../../texts/fr";
import { PATHS } from "../navigation/screens";
import { findRelease, formatDate } from "./release";
import { ReleaseArticle } from "./release-article";
import { ReleaseNav } from "./release-nav";
import styles from "./updates-page.module.css";

// ─── Constantes ───
const ROOT = PATHS.updates;

// ─── Composant ───
export function UpdatesPage() {
  const { version } = useParams();
  const navigate = useNavigate();
  const found = findRelease(releases, version);
  const shown = found?.release.version;

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const targets: Readonly<Record<string, string | null | undefined>> = {
      ArrowLeft: found?.previous,
      ArrowRight: found?.next,
    };
    const target = targets[event.key];
    if (target !== undefined && target !== null) void navigate(`${ROOT}/${target}`);
  });

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      handleKeyDown(event);
    };
    window.addEventListener("keydown", listen);
    return () => {
      window.removeEventListener("keydown", listen);
    };
  }, []);

  // Un autre article se lit depuis son début.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [shown]);

  if (found === null && version !== undefined) return <Navigate to={ROOT} replace />;

  return (
    <div className={styles["page"]}>
      <h1 className={found === null ? styles["title"] : "visually-hidden"}>
        {fr.navigation.updates}
      </h1>
      {found === null ? (
        <p className={styles["empty"]}>{fr.updates.empty}</p>
      ) : (
        <div className={styles["layout"]}>
          <ReleaseArticle release={found.release} date={formatDate(found.release.date, LOCALE)} />
          <ReleaseNav root={ROOT} previous={found.previous} next={found.next} />
        </div>
      )}
    </div>
  );
}
