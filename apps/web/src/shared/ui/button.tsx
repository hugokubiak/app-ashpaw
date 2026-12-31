import type { ReactNode } from "react";
import { classNames } from "../../utils/class-names.utils";
import { Icon, type IconName } from "./icon";
import styles from "./button.module.css";

type ButtonProps = {
  readonly children: ReactNode;
  readonly onClick: () => void;
  readonly icon?: IconName;
  /** Action principale de l'écran, la plus contrastée. */
  readonly isInverted?: boolean;
  readonly isDisabled?: boolean;
};

export function Button({
  children,
  onClick,
  icon,
  isInverted = false,
  isDisabled = false,
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onClick}
      className={classNames(styles["button"], isInverted && styles["inverted"])}
    >
      {icon === undefined ? null : <Icon name={icon} />}
      {children}
    </button>
  );
}
