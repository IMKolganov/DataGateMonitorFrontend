/**
 * Windows does not draw emoji flags (it shows two letters such as "RU"), so only there
 * we fall back to SVG flags. Linux, macOS, Android and iOS keep native emoji.
 */
export function needsFlagImages(): boolean {
  if (typeof navigator === "undefined") return false;
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  const platform = uaData?.platform || navigator.platform || "";
  if (/win/i.test(platform)) return true;
  return /Windows/i.test(navigator.userAgent || "");
}

/** ISO 3166-1 alpha-2 code ("es") -> flag emoji. */
export function isoToFlagEmoji(code: string): string {
  return Array.from(code.toUpperCase())
    .map((ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65))
    .join("");
}
