import { Link } from "react-router";
import { classNames } from "../../shared/lib/class-names";
import { Badge } from "../../shared/ui/badge";
import { Gauge } from "../../shared/ui/gauge";
import { IconButton } from "../../shared/ui/icon-button";
import { StatusDot } from "../../shared/ui/status-dot";
import { WeightBar } from "../../shared/ui/weight-bar";
import { codeToMessage, fr, statusToText } from "../../texts/fr";
import { PATHS } from "../navigation/screens";
import type { FileView } from "../queue/view";
import { statusTone } from "./status-tone";
import styles from "./file-row.module.css";

type FileRowProps = {
  readonly file: FileView;
  readonly onDownload: (id: string) => void;
  readonly onRemove: (id: string) => void;
};

export function FileRow({ file, onDownload, onRemove }: FileRowProps) {
  const { id, name, status, conversion, weight, result, progress, error } = file;
  return (
    <li className={styles["row"]}>
      <div className={styles["heading"]}>
        {result === null ? (
          <span className={styles["name"]} title={name}>
            {name}
          </span>
        ) : (
          <Link
            to={`${PATHS.compress}/${id}`}
            className={classNames(styles["name"], styles["link"])}
          >
            {name}
          </Link>
        )}
        <Badge>{conversion}</Badge>
      </div>
      <div className={styles["status"]}>
        <StatusDot tone={statusTone(status)}>{statusToText(status)}</StatusDot>
      </div>
      <div className={styles["details"]}>
        <span className={styles["weight"]}>{error === null ? weight : codeToMessage(error)}</span>
        {status === "done" && result !== null ? (
          <>
            <span className={styles["gain"]}>{result.weight.gain}</span>
            <WeightBar ratio={result.weight.ratio} />
          </>
        ) : null}
        {status === "running" ? <Gauge label={name} value={progress} /> : null}
      </div>
      <div className={styles["action"]}>
        {result === null ? (
          <IconButton
            icon="close"
            label={status === "running" ? fr.compress.cancel(name) : fr.compress.remove(name)}
            isQuiet
            onClick={() => {
              onRemove(id);
            }}
          />
        ) : (
          <IconButton
            icon="download"
            label={fr.compress.download(result.name)}
            onClick={() => {
              onDownload(id);
            }}
          />
        )}
      </div>
    </li>
  );
}
