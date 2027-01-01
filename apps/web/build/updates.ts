// Plugin Vite : construit le module virtual:updates à partir des articles et du journal.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizePath, type Plugin } from "vite";
import { findChanges, prepareReleaseSource, sortReleases } from "../src/features/updates/release";
import { renderMarkdown } from "./markdown.ts";

const NAME = "virtual:updates";
const ID = `\0${NAME}`;

type UpdatesOptions = {
  /** Dossier des articles, un fichier `<version>.md` chacun. */
  readonly directory: string;
  readonly changelog: string;
};

/** Code du module. Un article mal écrit arrête le build, avec son nom. */
export function buildUpdates({ directory, changelog }: UpdatesOptions): string {
  const journal = readFileSync(changelog, "utf8");
  const versions = readdirSync(directory)
    .filter((name) => name.endsWith(".md"))
    .map((name) => ({ version: name.slice(0, -".md".length) }));
  const imports: string[] = [];
  const releases = sortReleases(versions).map(({ version }, index) => {
    const source = prepareReleaseSource(readFileSync(join(directory, `${version}.md`), "utf8"));
    if (!source.ok) throw new Error(`${version}.md: ${source.error.kind}`);
    const { date, title, banner, markdown } = source.value;
    const changes = findChanges(journal, version);
    const fields = JSON.stringify({
      version,
      date,
      title,
      html: renderMarkdown(markdown),
      changesHtml: changes === null ? null : renderMarkdown(changes),
    });
    if (banner === null) return `{ ...${fields}, banner: null }`;
    // Importée, l'image reçoit une adresse versionnée, et le build échoue si elle manque.
    const path = normalizePath(join(directory, banner));
    imports.push(`import banner${String(index)} from ${JSON.stringify(path)};`);
    return `{ ...${fields}, banner: banner${String(index)} }`;
  });
  return `${imports.join("\n")}\nexport const releases = [${releases.join(",\n")}];\n`;
}

export function updates(options: UpdatesOptions): Plugin {
  const isSource = (file: string): boolean =>
    normalizePath(file).startsWith(`${normalizePath(options.directory)}/`) ||
    normalizePath(file) === normalizePath(options.changelog);
  return {
    name: "ashpaw:updates",
    resolveId: (id) => (id === NAME ? ID : null),
    load: (id) => (id === ID ? buildUpdates(options) : null),
    // Un article ajouté, modifié ou retiré recharge la page.
    configureServer(server) {
      server.watcher.add([options.directory, options.changelog]);
      server.watcher.on("all", (_event, file) => {
        if (!isSource(file)) return;
        const module = server.moduleGraph.getModuleById(ID);
        if (module !== undefined) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}
