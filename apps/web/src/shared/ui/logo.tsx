import { fr } from "../../texts/fr";
import styles from "./logo.module.css";

export function Logo() {
  return (
    <span role="img" aria-label={fr.appName} className={styles["logo"]}>
      {">|<"}
    </span>
  );
}
