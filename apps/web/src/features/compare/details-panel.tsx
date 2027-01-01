import type { Mode } from "@ashpaw/core";
import { classNames } from "../../shared/lib/class-names";
import { Button } from "../../shared/ui/button";
import { Card } from "../../shared/ui/card";
import { Icon } from "../../shared/ui/icon";
import { fr, metadataToText } from "../../texts/fr";
import type { ComparisonView } from "../queue/view";
import styles from "./details-panel.module.css";

type DetailsPanelProps = {
  readonly view: ComparisonView;
  readonly onChoose: (mode: Mode) => void;
  readonly onDownload: () => void;
};

export function DetailsPanel({ view, onChoose, onDownload }: DetailsPanelProps) {
  const { file, result, choices } = view;
  const facts = [
    [fr.compare.dimensions, `${result.dimensionsBefore} → ${result.dimensionsAfter}`],
    [fr.compare.weight, `${result.weight.before} → ${result.weight.after}`],
    [fr.compare.gain, result.weight.gain],
    [fr.compare.mode, fr.modes.names[file.mode]],
    [fr.compare.format, file.conversion],
  ] as const;

  return (
    <Card title={fr.compare.details}>
      <dl className={styles["facts"]}>
        {facts.map(([name, value]) => (
          <div key={name} className={styles["fact"]}>
            <dt className={styles["muted"]}>{name}</dt>
            <dd className={styles["value"]}>{value}</dd>
          </div>
        ))}
      </dl>

      <h3 className={styles["heading"]}>{fr.compare.removed}</h3>
      {result.removedMetadata.length === 0 ? (
        <p className={styles["muted"]}>{fr.compare.nothingRemoved}</p>
      ) : (
        <ul className={styles["removed"]}>
          {result.removedMetadata.map((kind) => (
            <li key={kind}>
              <Icon name="check" size={14} strokeWidth={2} />
              {metadataToText(kind)}
            </li>
          ))}
        </ul>
      )}

      <h3 className={styles["heading"]}>{fr.compare.otherModes}</h3>
      <ul className={styles["choices"]}>
        {choices.map(({ mode, status, weight, gain }) => (
          <li
            key={mode}
            className={classNames(styles["choice"], status === "current" && styles["current"])}
          >
            <span>{fr.modes.names[mode]}</span>
            <span className={styles["strong"]}>{weight}</span>
            <span className={styles["gain"]}>{gain}</span>
            {status === "ready" ? (
              <button
                type="button"
                aria-label={fr.compare.tryMode(mode)}
                className={styles["try"]}
                onClick={() => {
                  onChoose(mode);
                }}
              >
                {fr.compare.try}
              </button>
            ) : (
              <span className={styles["muted"]}>{fr.compare[status]}</span>
            )}
          </li>
        ))}
      </ul>
      <p className={styles["muted"]}>{fr.compare.onlyThisFile}</p>

      <div className={styles["download"]}>
        <Button icon="download" isInverted onClick={onDownload}>
          <span className={styles["fileName"]}>{fr.compress.download(result.name)}</span>
        </Button>
      </div>
    </Card>
  );
}
