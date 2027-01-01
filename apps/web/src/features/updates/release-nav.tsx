import { Link } from "react-router";
import { Icon } from "../../shared/ui/icon";
import { classNames } from "../../shared/lib/class-names";
import { fr } from "../../texts/fr";
import styles from "./release-nav.module.css";

type ReleaseNavProps = {
  readonly root: string;
  readonly previous: string | null;
  readonly next: string | null;
};

/** Version précédente et suivante : sur les côtés sur ordinateur, sous l'article sur téléphone. */
export function ReleaseNav({ root, previous, next }: ReleaseNavProps) {
  if (previous === null && next === null) return null;
  return (
    <nav aria-label={fr.updates.versions} className={styles["nav"]}>
      {previous === null ? null : (
        <Link
          to={`${root}/${previous}`}
          aria-label={fr.updates.previous(previous)}
          className={classNames(styles["link"], styles["previous"])}
        >
          <Icon name="back" size={20} strokeWidth={1.5} />
          {previous}
        </Link>
      )}
      {next === null ? null : (
        <Link
          to={`${root}/${next}`}
          aria-label={fr.updates.next(next)}
          className={classNames(styles["link"], styles["next"])}
        >
          {next}
          <Icon name="forward" size={20} strokeWidth={1.5} />
        </Link>
      )}
    </nav>
  );
}
