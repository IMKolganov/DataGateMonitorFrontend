import { Fragment, type ReactNode } from "react";
import CountryFlag from "./CountryFlag";

// A flag emoji is two regional-indicator symbols (U+1F1E6..U+1F1FF).
const FLAG_EMOJI_RE = /([\u{1F1E6}-\u{1F1FF}]{2})/u;

function emojiToIso(pair: string): string {
  return Array.from(pair)
    .map((ch) => String.fromCharCode((ch.codePointAt(0) as number) - 0x1f1e6 + 97))
    .join("");
}

let emojiFlagsSupported: boolean | null = null;

/**
 * True when the browser draws emoji flags as real flags. Windows has no flag glyphs and
 * shows two letters ("CY"), which are drawn in the text colour, so a coloured pixel means a real flag.
 * Falls back to a Windows user-agent check when canvas is unavailable.
 */
export function supportsEmojiFlags(): boolean {
  if (emojiFlagsSupported !== null) return emojiFlagsSupported;
  let result = !(typeof navigator !== "undefined" && /Windows/i.test(navigator.userAgent));
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 40;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.textBaseline = "top";
      ctx.font = "32px sans-serif";
      ctx.fillStyle = "#000";
      ctx.fillText("\u{1F1F7}\u{1F1FA}", 0, 0);
      const { data } = ctx.getImageData(0, 0, 64, 40);
      result = false;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 0 && (data[i] !== data[i + 1] || data[i + 1] !== data[i + 2])) {
          result = true;
          break;
        }
      }
    }
  } catch {
    // keep the user-agent based guess
  }
  emojiFlagsSupported = result;
  return result;
}

/**
 * Renders text, replacing emoji flags (e.g. in server or group names) with SVG flags.
 * Only swaps when the platform cannot draw them (Windows shows "CY", "FI", ...); elsewhere the native emoji is kept.
 */
export function FlagText({ text }: { text?: string | null }): ReactNode {
  if (!text) return text ?? null;
  if (!FLAG_EMOJI_RE.test(text) || supportsEmojiFlags()) return text;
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
