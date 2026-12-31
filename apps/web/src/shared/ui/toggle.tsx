import styles from "./toggle.module.css";

type ToggleProps = {
  readonly label: string;
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
};

export function Toggle({ label, isOn, onChange }: ToggleProps) {
  return (
    <label className={styles["toggle"]}>
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        className={styles["switch"]}
        checked={isOn}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
    </label>
  );
}
