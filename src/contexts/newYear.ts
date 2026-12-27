const storageKey = "app-new-year-disabled";

export function newYearSeason(date: Date): number | null {
  const month = date.getMonth();
  if (month === 11 && date.getDate() >= 15) return date.getFullYear() + 1;
  if (month === 0 && date.getDate() <= 14) return date.getFullYear();
  return null;
}

export function readDisabledSeason() {
  try {
    return Number(localStorage.getItem(storageKey));
  } catch {
    return 0;
  }
}

export function saveDisabledSeason(year: number) {
  try {
    if (year) localStorage.setItem(storageKey, String(year));
    else localStorage.removeItem(storageKey);
  } catch {
    // The in-memory preference still works when storage is disabled.
  }
}
