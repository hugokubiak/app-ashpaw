import { classNames } from "../../utils/class-names.utils";
import { Icon, type IconName } from "./icon";
import styles from "./icon-button.module.css";

type IconButtonProps = {
  readonly icon: IconName;
  /** Lu par les lecteurs d'écran, et affiché au survol. */
  readonly label: string;
  readonly onClick: () => void;
  readonly isQuiet?: boolean;
};

export function IconButton({ icon, label, onClick, isQuiet = false }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={classNames(styles["button"], isQuiet && styles["quiet"])}
    >
      <Icon name={icon} />
    </button>
  );
}
