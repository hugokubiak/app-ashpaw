import type { ReactNode } from "react";
import styles from "./setting.module.css";

type SettingProps = {
  readonly title: string;
  readonly note?: string;
  readonly children: ReactNode;
};

export function Setting({ title, note, children }: SettingProps) {
  return (
    <section className={styles["setting"]}>
      <div>
        <h3 className={styles["title"]}>{title}</h3>
        {note === undefined ? null : <p className={styles["note"]}>{note}</p>}
      </div>
      {children}
    </section>
  );
}
