import type { QueueView } from "../queue/view";
import { Card } from "../../shared/ui/card";
import { fr } from "../../texts/fr";
import { FileRow } from "./file-row";
import styles from "./file-list.module.css";

type FileListProps = {
  readonly queue: QueueView;
  readonly onDownload: (id: string) => void;
  readonly onRemove: (id: string) => void;
};

export function FileList({ queue, onDownload, onRemove }: FileListProps) {
  return (
    <Card title={fr.compress.files} note={fr.compress.progress(queue.doneCount, queue.totalCount)}>
      <ul className={styles["list"]}>
        {queue.files.map((file) => (
          <FileRow key={file.id} file={file} onDownload={onDownload} onRemove={onRemove} />
        ))}
      </ul>
    </Card>
  );
}
