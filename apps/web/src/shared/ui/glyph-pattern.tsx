import { useId } from "react";
import styles from "./glyph-pattern.module.css";

const GLYPH = ">|<";

/** Le logo répété en fond, une ligne sur deux décalée. Décoratif. */
export function GlyphPattern() {
  const id = useId();
  return (
    <svg aria-hidden="true" className={styles["pattern"]}>
      <pattern id={id} width="58" height="92" patternUnits="userSpaceOnUse">
        <text x="0" y="26">
          {GLYPH}
        </text>
        <text x="29" y="72">
          {GLYPH}
        </text>
        <text x="-29" y="72">
          {GLYPH}
        </text>
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
