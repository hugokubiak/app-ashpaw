import { useId } from "react";
import styles from "./toggle.module.css";

type ToggleProps = {
  readonly label: string;
  readonly hint?: string;
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
};

export function Toggle({ label, hint, isOn, onChange }: ToggleProps) {
  const hintId = useId();
  return (
    <label className={styles["toggle"]}>
      <span>
        {label}
        {hint === undefined ? null : (
          <span id={hintId} className={styles["hint"]}>
            {hint}
          </span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-describedby={hint === undefined ? undefined : hintId}
        className={styles["switch"]}
        checked={isOn}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
    </label>
  );
}
