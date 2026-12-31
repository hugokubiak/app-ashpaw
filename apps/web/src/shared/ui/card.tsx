import type { ReactNode } from "react";
import styles from "./card.module.css";

type CardProps = {
  readonly title: string;
  /** Précision à droite du titre. */
  readonly note?: string;
  readonly children: ReactNode;
};

export function Card({ title, note, children }: CardProps) {
  return (
    <section className={styles["card"]}>
      <header className={styles["header"]}>
        <h2 className={styles["title"]}>{title}</h2>
        {note === undefined ? null : <span className={styles["note"]}>{note}</span>}
      </header>
      {children}
    </section>
  );
}
