import styles from "./field.module.css";

type FieldProps = {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Message d'erreur, `null` si la saisie est bonne. */
  readonly error?: string | null;
};

export function Field({ label, value, onChange, error = null }: FieldProps) {
  return (
    <label className={styles["field"]}>
      <span className={styles["label"]}>{label}</span>
      <input
        className={styles["input"]}
        value={value}
        aria-invalid={error !== null}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      {error === null ? null : (
        <span role="alert" className={styles["error"]}>
          {error}
        </span>
      )}
    </label>
  );
}
