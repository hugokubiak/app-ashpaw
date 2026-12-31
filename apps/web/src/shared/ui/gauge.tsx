import type { CSSProperties } from "react";
import { classNames } from "../../utils/class-names.utils";
import styles from "./gauge.module.css";

type GaugeProps = {
  readonly label: string;
  /** De 0 à 1, `null` quand l'avancement est inconnu : la barre est alors animée. */
  readonly value: number | null;
};

export function Gauge({ label, value }: GaugeProps) {
  const style: CSSProperties & { "--ratio": string } = { "--ratio": String(value ?? 0.38) };
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === null ? undefined : Math.round(value * 100)}
      className={classNames(styles["track"], value === null && styles["unknown"])}
      style={style}
    />
  );
}
