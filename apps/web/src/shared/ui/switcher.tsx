import { useId } from "react";
import styles from "./switcher.module.css";

type SwitcherProps<T extends string> = {
  readonly label: string;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
};

/** Des boutons radio : les flèches du clavier passent d'un choix à l'autre. */
export function Switcher<T extends string>({ label, options, value, onChange }: SwitcherProps<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={styles["switcher"]}>
      {options.map((option) => (
        <label key={option.value} className={styles["option"]}>
          <input
            type="radio"
            name={name}
            className="visually-hidden"
            checked={option.value === value}
            onChange={() => {
              onChange(option.value);
            }}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
