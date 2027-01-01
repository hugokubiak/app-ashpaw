// Écran Compresser.
//
// Sections : 1. Imports · 2. Composant

// ─── 1. Imports ───
import { downloadAll, downloadFile } from "../queue/downloads.service";
import {
  addFiles,
  answerAnimations,
  clearAll,
  recompressAll,
  removeFile,
} from "../queue/files.service";
import { useAnimationNames, useOutdatedCount, useQueueView } from "../queue/queue.store";
import { chooseMode, useMode } from "../settings/mode.store";
import { Button } from "../../shared/ui/button";
import { fr } from "../../texts/fr";
import { AnimationDialog } from "./animation-dialog";
import { DropZone } from "./drop-zone";
import { FileList } from "./file-list";
import { ModeSwitcher } from "./mode-switcher";
import { OutdatedBanner } from "./outdated-banner";
import { PrivacyPanel } from "./privacy-panel";
import { TotalsPanel } from "./totals-panel";
import styles from "./compress-page.module.css";

// ─── 2. Composant ───
export function CompressPage() {
  const queue = useQueueView();
  const mode = useMode();
  const outdatedCount = useOutdatedCount();
  const animationNames = useAnimationNames();
  const isEmpty = queue.totalCount === 0;

  const handleFiles = (files: readonly File[]) => {
    void addFiles(files);
  };

  const downloadButton = (
    <Button
      icon="download"
      isInverted
      onClick={() => {
        void downloadAll();
      }}
    >
      {fr.compress.downloadAll}
    </Button>
  );

  return (
    <div className={styles["page"]}>
      <header className={styles["header"]}>
        <div>
          <h1 className={styles["title"]}>{fr.compress.title}</h1>
          <p role="status" className={styles["subtitle"]}>
            {fr.compress.privacy}
            {isEmpty ? null : ` · ${fr.compress.counts(queue.totalCount, queue.doneCount)}`}
          </p>
        </div>
        <div className={styles["actions"]}>
          {isEmpty ? null : <Button onClick={clearAll}>{fr.compress.clear}</Button>}
          {queue.total === null ? null : (
            <div className={styles["onComputer"]}>{downloadButton}</div>
          )}
        </div>
      </header>
      <ModeSwitcher mode={mode} onChange={chooseMode} />
      {outdatedCount === 0 ? null : (
        <OutdatedBanner count={outdatedCount} mode={mode} onRecompress={recompressAll} />
      )}
      <div className={styles["columns"]}>
        <div className={styles["mainColumn"]}>
          <DropZone isLarge={isEmpty} onFiles={handleFiles} />
          {isEmpty ? null : (
            <div className={styles["files"]}>
              <FileList queue={queue} onDownload={downloadFile} onRemove={removeFile} />
            </div>
          )}
        </div>
        <div className={styles["sideColumn"]}>
          {queue.total === null ? null : <TotalsPanel total={queue.total} towers={queue.towers} />}
          <div className={styles["privacy"]}>
            <PrivacyPanel />
          </div>
        </div>
      </div>
      {queue.total === null ? null : <div className={styles["onPhone"]}>{downloadButton}</div>}
      {animationNames.length === 0 ? null : (
        <AnimationDialog names={animationNames} onAnswer={answerAnimations} />
      )}
    </div>
  );
}
