// Dépôt de fichiers : glisser n'importe où sur l'écran, cliquer, ou coller.
//
// Sections : 1. Imports · 2. Props · 3. Composant

// ─── 1. Imports ───
import { MAX_FILES } from "../queue/limits";
import { Icon } from "../../shared/ui/icon";
import { fr } from "../../texts/fr";
import { classNames } from "../../shared/lib/class-names";
import { useEffect, useEffectEvent, useState, type ChangeEvent } from "react";
import styles from "./drop-zone.module.css";

// ─── 2. Props ───
type DropZoneProps = {
  /** Agrandie quand la file est vide. */
  readonly isLarge: boolean;
  readonly onFiles: (files: readonly File[]) => void;
};

// ─── 3. Composant ───
export function DropZone({ isLarge, onFiles }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = useEffectEvent((files: FileList | undefined) => {
    if (files !== undefined && files.length > 0) onFiles([...files]);
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const handleDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files") !== true) return;
      // Sans cela, le navigateur ouvrirait le fichier à la place du site.
      event.preventDefault();
      setIsDragging(true);
    };
    const handleDragLeave = (event: DragEvent) => {
      // `null` : la souris a quitté la fenêtre, pas seulement un élément.
      if (event.relatedTarget === null) setIsDragging(false);
    };
    const handleDrop = (event: DragEvent) => {
      event.preventDefault();
      setIsDragging(false);
      handleFiles(event.dataTransfer?.files);
    };
    const handlePaste = (event: ClipboardEvent) => {
      handleFiles(event.clipboardData?.files);
    };
    window.addEventListener("dragover", handleDragOver, { signal });
    window.addEventListener("dragleave", handleDragLeave, { signal });
    window.addEventListener("drop", handleDrop, { signal });
    window.addEventListener("paste", handlePaste, { signal });
    return () => {
      controller.abort();
    };
  }, []);

  const handleChange = ({ target }: ChangeEvent<HTMLInputElement>) => {
    if (target.files !== null && target.files.length > 0) onFiles([...target.files]);
    // Choisir deux fois le même fichier doit marcher.
    target.value = "";
  };

  return (
    <label
      className={classNames(
        styles["zone"],
        isLarge && styles["large"],
        isDragging && styles["dragging"],
      )}
    >
      <input
        type="file"
        multiple
        accept="image/*"
        aria-label={fr.compress.choose}
        className="visually-hidden"
        onChange={handleChange}
      />
      <span className={styles["icon"]}>
        <Icon name="upload" size={24} />
      </span>
      <span className={styles["text"]}>
        <span className={classNames(styles["title"], styles["mouse"])}>
          {fr.compress.dropTitle}
        </span>
        <span className={classNames(styles["hint"], styles["mouse"])}>
          {fr.compress.dropHint(MAX_FILES)}
        </span>
        <span className={classNames(styles["title"], styles["touch"])}>
          {fr.compress.dropTitleTouch}
        </span>
        <span className={classNames(styles["hint"], styles["touch"])}>
          {fr.compress.dropHintTouch(MAX_FILES)}
        </span>
      </span>
      <span aria-hidden="true" className={classNames(styles["choose"], styles["mouse"])}>
        {fr.compress.choose}
      </span>
    </label>
  );
}
