import { fr } from "../../texts/fr";
import { DefaultBanner } from "./default-banner";
import type { Release } from "./release";
import styles from "./release-article.module.css";

type ReleaseArticleProps = {
  readonly release: Release;
  /** Date de la version, mise en forme. */
  readonly date: string;
};

/** Le HTML vient des articles du dépôt, transformés au build : rien n'est saisi par un visiteur. */
export function ReleaseArticle({ release, date }: ReleaseArticleProps) {
  const { version, title, banner, html, changesHtml } = release;
  return (
    <article className={styles["article"]}>
      <div className={styles["meta"]}>
        <span className={styles["version"]}>{version}</span>
        <time dateTime={release.date} className={styles["date"]}>
          {date}
        </time>
      </div>
      <h2 className={styles["title"]}>{title}</h2>
      {banner === null ? (
        <DefaultBanner />
      ) : (
        <img src={banner} alt="" className={styles["banner"]} />
      )}
      <div className={styles["body"]} dangerouslySetInnerHTML={{ __html: html }} />
      {changesHtml === null ? null : (
        <details key={version} className={styles["changes"]}>
          <summary className={styles["summary"]}>{fr.updates.allChanges}</summary>
          <div className={styles["body"]} dangerouslySetInnerHTML={{ __html: changesHtml }} />
        </details>
      )}
    </article>
  );
}
