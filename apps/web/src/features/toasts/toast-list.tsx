import { IconButton } from "../../shared/ui/icon-button";
import { fr } from "../../texts/fr";
import styles from "./toast-list.module.css";

type ToastListProps = {
  readonly toasts: readonly { readonly id: number; readonly text: string }[];
  readonly onDismiss: (id: number) => void;
};

export function ToastList({ toasts, onDismiss }: ToastListProps) {
  return (
    <div role="status" aria-label={fr.toasts.label} className={styles["list"]}>
      {toasts.map(({ id, text }) => (
        <div key={id} className={styles["toast"]}>
          <span>{text}</span>
          <IconButton
            icon="close"
            label={fr.toasts.dismiss}
            isQuiet
            onClick={() => {
              onDismiss(id);
            }}
          />
        </div>
      ))}
    </div>
  );
}
