/** `ashpaw-2026-12-31.zip`, à la date locale de l'utilisateur. */
export function archiveName(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `ashpaw-${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.zip`;
}
