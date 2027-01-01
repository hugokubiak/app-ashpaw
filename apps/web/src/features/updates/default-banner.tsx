import type { CSSProperties } from "react";
import { formatBytes } from "@ashpaw/core";
import { GlyphPattern } from "../../shared/ui/glyph-pattern";
import { LOCALE } from "../../texts/fr";
import styles from "./default-banner.module.css";

/** Poids de la maquette, sans lien avec un vrai fichier. */
const BEFORE = 10_700_000;
const AFTER = 1_300_000;

const ratio: CSSProperties & { "--ratio": string } = { "--ratio": String(AFTER / BEFORE) };

/** Le logo et deux barres de poids, pour un article sans image. Décorative. */
export function DefaultBanner() {
  return (
    <div aria-hidden="true" className={styles["frame"]}>
      <div className={styles["banner"]}>
        <GlyphPattern />
        <span className={styles["logo"]}>{">|<"}</span>
        <div className={styles["bars"]}>
          <span className={styles["before"]} />
          <span className={styles["muted"]}>{formatBytes(BEFORE, LOCALE)}</span>
          <span className={styles["after"]} style={ratio} />
          <span>{formatBytes(AFTER, LOCALE)}</span>
        </div>
      </div>
    </div>
  );
}
