import { useEffect, useRef } from "react";
import { Button } from "../../shared/ui/button";
import { fr } from "../../texts/fr";
import styles from "./animation-dialog.module.css";

type AnimationDialogProps = {
  readonly names: readonly string[];
  readonly onAnswer: (isAccepted: boolean) => void;
};

/** Demande avant de perdre l'animation d'un GIF. */
export function AnimationDialog({ names, onAnswer }: AnimationDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Une vraie fenêtre modale : le reste de la page n'est plus atteignable au clavier.
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="animation-title"
      className={styles["dialog"]}
      onCancel={(event) => {
        event.preventDefault();
        onAnswer(false);
      }}
    >
      <h2 id="animation-title" className={styles["title"]}>
        {fr.compress.animationTitle}
      </h2>
      <p>{fr.compress.animationText(names)}</p>
      <div className={styles["actions"]}>
        <Button
          onClick={() => {
            onAnswer(false);
          }}
        >
          {fr.compress.animationRefuse}
        </Button>
        <Button
          isInverted
          onClick={() => {
            onAnswer(true);
          }}
        >
          {fr.compress.animationAccept}
        </Button>
      </div>
    </dialog>
  );
}
