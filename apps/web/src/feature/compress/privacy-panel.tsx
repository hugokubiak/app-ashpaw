import { Card } from "../../shared/ui/card";
import { Icon } from "../../shared/ui/icon";
import { fr } from "../../texts/fr";
import styles from "./privacy-panel.module.css";

export function PrivacyPanel() {
  return (
    <Card title={fr.compress.whereTitle}>
      <p className={styles["line"]}>
        <Icon name="image" size={20} />
        <span>
          <strong className={styles["subject"]}>{fr.compress.whereSubject}</strong> ·{" "}
          {fr.compress.whereText}
        </span>
      </p>
    </Card>
  );
}
