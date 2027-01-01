import type { CSSProperties } from "react";
import { Card } from "../../shared/ui/card";
import { WeightBar } from "../../shared/ui/weight-bar";
import { fr } from "../../texts/fr";
import type { QueueView } from "../queue/view";
import styles from "./totals-panel.module.css";

type TotalsPanelProps = {
  readonly total: NonNullable<QueueView["total"]>;
  readonly towers: QueueView["towers"];
};

const heightOf = (value: number): CSSProperties & { "--height": string } => ({
  "--height": `${String(value * 100)}%`,
});

export function TotalsPanel({ total, towers }: TotalsPanelProps) {
  return (
    <Card title={fr.compress.gain} note={fr.compress.gainNote}>
      <p className={styles["saved"]}>
        <span className={styles["amount"]}>{total.saved}</span>
        <span className={styles["muted"]}>{fr.compress.saved}</span>
      </p>
      <div className={styles["weights"]}>
        <span className={styles["muted"]}>
          {total.before} → {total.after}
        </span>
        <WeightBar ratio={total.ratio} isLarge />
        <span className={styles["gain"]}>{total.gain}</span>
      </div>
      {/* Les mêmes poids sont écrits dans la liste. */}
      <div aria-hidden="true" className={styles["chart"]}>
        <div className={styles["towers"]}>
          {towers.map(({ id, name, before, after }) => (
            <div key={id} className={styles["tower"]}>
              <div className={styles["bars"]}>
                <span className={styles["before"]} style={heightOf(before)} />
                {after === null ? null : (
                  <span className={styles["after"]} style={heightOf(after)} />
                )}
              </div>
              <span className={styles["name"]}>{name}</span>
            </div>
          ))}
        </div>
        <div className={styles["legend"]}>
          <span className={styles["legendBefore"]}>{fr.compress.before}</span>
          <span className={styles["legendAfter"]}>{fr.compress.after}</span>
        </div>
      </div>
    </Card>
  );
}
