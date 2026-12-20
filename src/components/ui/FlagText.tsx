import { Fragment, type ReactNode } from "react";
import CountryFlag from "./CountryFlag";

// A flag emoji is two regional-indicator symbols (U+1F1E6..U+1F1FF).
const FLAG_EMOJI_RE = /([\u{1F1E6}-\u{1F1FF}]{2})/u;

function emojiToIso(pair: string): string {
  return Array.from(pair)
    .map((ch) => String.fromCharCode((ch.codePointAt(0) as number) - 0x1f1e6 + 97))
    .join("");
}

/**
 * Renders text, replacing emoji flags (e.g. in server or group names) with SVG flags.
 * Windows does not draw emoji flags (shows "CY", "FI", ...), so this keeps them visible on every OS.
 */
export function FlagText({ text }: { text?: string | null }): ReactNode {
  if (!text) return text ?? null;
  if (!FLAG_EMOJI_RE.test(text)) return text;
  return (
    <>
      {text.split(FLAG_EMOJI_RE).map((part, i) =>
        i % 2 === 1 ? (
          <CountryFlag key={i} code={emojiToIso(part)} />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export default FlagText;
