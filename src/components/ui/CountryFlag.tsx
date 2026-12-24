import "flag-icons/css/flag-icons.min.css";
import { isoToFlagEmoji, needsFlagImages } from "../../utils/needsFlagImages";

const USE_IMAGES = needsFlagImages();

/**
 * Country flag rendered as SVG (flag-icons) from an ISO 3166-1 alpha-2 code.
 * Emoji flags are not drawn on Windows (they fall back to two letters like "RU"),
 * so SVG is used only there; other platforms render the native emoji.
 * Renders nothing for non-ISO values (e.g. "Internet", empty).
 */
export function CountryFlag({ code, className }: { code?: string | null; className?: string }) {
  const c = code?.trim().toLowerCase();
  if (!c || !/^[a-z]{2}$/.test(c)) return null;
  if (!USE_IMAGES) {
    return (
      <span
        className={className}
        style={{ marginRight: 6 }}
        role="img"
        aria-label={c.toUpperCase()}
        title={c.toUpperCase()}
      >
        {isoToFlagEmoji(c)}
      </span>
    );
  }
  return (
    <span
      className={`fi fi-${c}${className ? ` ${className}` : ""}`}
      style={{ marginRight: 6, verticalAlign: "middle" }}
      role="img"
      aria-label={c.toUpperCase()}
      title={c.toUpperCase()}
    />
  );
}

export default CountryFlag;
