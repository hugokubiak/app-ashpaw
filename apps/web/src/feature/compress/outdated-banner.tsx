import type { Mode } from "@ashpaw/core";
import { Button } from "../../shared/ui/button";
import { fr } from "../../texts/fr";
import styles from "./outdated-banner.module.css";

type OutdatedBannerProps = {
  readonly count: number;
  readonly mode: Mode;
  readonly onRecompress: () => void;
};

/** Proposition après un changement de mode. Rien n'est recompressé sans ce clic. */
export function OutdatedBanner({ count, mode, onRecompress }: OutdatedBannerProps) {
  return (
    <div role="status" className={styles["banner"]}>
      <span>{fr.compress.outdated(count)}</span>
      <Button onClick={onRecompress}>{fr.compress.recompress(mode)}</Button>
    </div>
  );
}
