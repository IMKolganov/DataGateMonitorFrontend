import { parseIvGuiVer } from "./parseIvGuiVer";

/** One-line "app + version" label for a grid cell. */
export function formatClientApp(raw: string | null | undefined): string {
  const value = raw?.trim() ?? "";
  if (!value) return "";
  // A bare core version ("2.6.14", "3.12_git:master") names no application.
  if (/^\d+(\.\d+)+(_git:.*)?$/i.test(value)) return `OpenVPN ${value}`;
  const parsed = parseIvGuiVer(value);
  return parsed.appVersion === "—" ? parsed.clientLabel : `${parsed.clientLabel} ${parsed.appVersion}`;
}
