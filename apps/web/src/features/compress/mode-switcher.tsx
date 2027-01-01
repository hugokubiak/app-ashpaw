import { MODES, type Mode } from "@ashpaw/core";
import { Switcher } from "../../shared/ui/switcher";
import { fr } from "../../texts/fr";
import styles from "./mode-switcher.module.css";

type ModeSwitcherProps = {
  readonly mode: Mode;
  readonly onChange: (mode: Mode) => void;
};

const OPTIONS = MODES.map((mode) => ({ value: mode, label: fr.modes.names[mode] }));

export function ModeSwitcher({ mode, onChange }: ModeSwitcherProps) {
  return (
    <div className={styles["row"]}>
      <div className={styles["switcher"]}>
        <Switcher label={fr.modes.label} options={OPTIONS} value={mode} onChange={onChange} />
      </div>
      <p className={styles["description"]}>
        {fr.modes.names[mode]} · {fr.modes.descriptions[mode]}
      </p>
    </div>
  );
}
