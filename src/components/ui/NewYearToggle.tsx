import { FaSnowflake } from "react-icons/fa";
import { useTheme } from "../../contexts/useTheme";

export function NewYearToggle({ login, onToggle }: { login?: boolean; onToggle?: () => void }) {
  const { newYear, toggleNewYear } = useTheme();
  if (newYear == null) return null;

  return (
    <button
      type="button"
      className={login ? "login-theme-toggle winter-toggle" : "btn secondary header-icon-btn theme-toggle winter-toggle"}
      aria-label="New Year theme"
      aria-pressed={newYear}
      title={newYear ? "Disable New Year theme" : "Enable New Year theme"}
      onClick={() => {
        toggleNewYear();
        onToggle?.();
      }}
    >
      <FaSnowflake className="icon" aria-hidden="true" />
      <span className={login ? undefined : "header-btn-label"}>New Year</span>
    </button>
  );
}
