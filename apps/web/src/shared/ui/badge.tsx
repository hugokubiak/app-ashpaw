import styles from "./badge.module.css";

type BadgeProps = { readonly children: string };

export function Badge({ children }: BadgeProps) {
  return <span className={styles["badge"]}>{children}</span>;
}
