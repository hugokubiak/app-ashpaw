// Écran de comparaison d'un fichier.
//
// Sections : Imports · Composant

// ─── Imports ───
import { useEffect } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Button } from "../../shared/ui/button";
import { Icon } from "../../shared/ui/icon";
import { fr } from "../../texts/fr";
import { PATHS } from "../navigation/screens";
import { downloadFile } from "../queue/downloads.service";
import { useComparison } from "../queue/queue.store";
import { openComparison } from "../queue/queue-runner.service";
import { chooseTrial, closeComparison } from "../queue/trials.service";
import { CompareSlider } from "./compare-slider";
import { DetailsPanel } from "./details-panel";
import styles from "./compare-page.module.css";

// ─── Composant ───
export function ComparePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const comparison = useComparison(id);

  // Le moteur essaie les autres modes tant que cette comparaison est ouverte.
  useEffect(() => {
    openComparison(id);
    return closeComparison;
  }, [id]);

  // La file vit en mémoire : après un rechargement, il n'y a plus rien à comparer.
  if (comparison === null) return <Navigate to={PATHS.compress} replace />;

  const { view, preview } = comparison;
  const { file, result, position, count, previousId, nextId } = view;
  const handleOpen = (target: string | null) => {
    if (target !== null) void navigate(`${PATHS.compress}/${target}`, { replace: true });
  };

  return (
    <div className={styles["page"]}>
      <Link to={PATHS.compress} className={styles["back"]}>
        <Icon name="back" />
        {fr.compare.back}
      </Link>
      <header className={styles["header"]}>
        <div className={styles["heading"]}>
          <h1 className={styles["title"]}>{file.name}</h1>
          <p className={styles["subtitle"]}>{fr.compare.subtitle(position, count)}</p>
        </div>
        <div className={styles["neighbours"]}>
          <Button
            isDisabled={previousId === null}
            onClick={() => {
              handleOpen(previousId);
            }}
          >
            {fr.compare.previous}
          </Button>
          <Button
            isDisabled={nextId === null}
            onClick={() => {
              handleOpen(nextId);
            }}
          >
            {fr.compare.next}
          </Button>
        </div>
      </header>
      <div className={styles["columns"]}>
        <div className={styles["mainColumn"]}>
          <CompareSlider
            key={id}
            beforeUrl={preview.before}
            afterUrl={preview.after}
            beforeLabel={`${fr.compare.original} · ${result.weight.before}`}
            afterLabel={`${fr.modes.names[file.mode]} · ${result.weight.after}`}
          />
        </div>
        <div className={styles["sideColumn"]}>
          <DetailsPanel
            view={view}
            onChoose={(mode) => {
              chooseTrial(id, mode);
            }}
            onDownload={() => {
              downloadFile(id);
            }}
          />
        </div>
      </div>
    </div>
  );
}
