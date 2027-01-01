/** Construit par build/updates.ts à partir de src/content/updates. */
declare module "virtual:updates" {
  // Un import en tête serait ignoré ici : un module déclaré refuse les chemins relatifs.
  /** La plus récente d'abord. */
  export const releases: readonly import("./release").Release[];
}
