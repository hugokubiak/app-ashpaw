import { fr } from "../../texts/fr";
import styles from "./placeholder-page.module.css";

type PlaceholderPageProps = { readonly title: string };

/** Écran prévu, pas encore construit. */
export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <div className={styles["page"]}>
      <h1 className={styles["title"]}>{title}</h1>
      <p className={styles["note"]}>{fr.placeholder}</p>
    </div>
  );
}
