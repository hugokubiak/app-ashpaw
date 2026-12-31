import { classNames } from "../../utils/class-names.utils";
import { Icon } from "./icon";
import styles from "./status-dot.module.css";

export type StatusTone = "neutral" | "success" | "warning" | "danger";

type StatusDotProps = {
  readonly tone: StatusTone;
  readonly children: string;
};

/** État d'un fichier. Une erreur a toujours une icône, jamais la couleur seule. */
export function StatusDot({ tone, children }: StatusDotProps) {
  return (
    <span className={classNames(styles["status"], styles[tone])}>
      {tone === "danger" ? <Icon name="alert" size={15} strokeWidth={1.6} /> : null}
      {children}
    </span>
  );
}
