import type { CSSProperties } from "react";
import { classNames } from "../../utils/class-names.utils";
import styles from "./gauge.module.css";

type WeightBarProps = {
  /** Poids du résultat rapporté à celui de l'original, de 0 à 1. */
  readonly ratio: number;
  readonly isLarge?: boolean;
};

/** La piste est l'original, la partie pleine le résultat. Décorative : les poids sont écrits. */
export function WeightBar({ ratio, isLarge = false }: WeightBarProps) {
  const style: CSSProperties & { "--ratio": string } = { "--ratio": String(ratio) };
  return (
    <span
      aria-hidden="true"
      className={classNames(styles["track"], isLarge && styles["large"])}
      style={style}
    />
  );
}
