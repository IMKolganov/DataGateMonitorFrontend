import { fireEvent, render, screen, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NewYearToggle } from "../components/ui/NewYearToggle";
import { ThemeProvider } from "./ThemeContext";
import { newYearSeason } from "./newYear";

describe("New Year theme", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 28));
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.removeItem("app-new-year-disabled");
  });

  it("uses the same season on both sides of local midnight", () => {
    expect(newYearSeason(new Date(2026, 11, 14, 23, 59))).toBeNull();
    expect(newYearSeason(new Date(2026, 11, 15))).toBe(2027);
    expect(newYearSeason(new Date(2027, 0, 14, 23, 59))).toBe(2027);
    expect(newYearSeason(new Date(2027, 0, 15))).toBeNull();
  });

  it("shares the opt-out between login and header for just one season", () => {
    const login = render(<ThemeProvider><NewYearToggle login /></ThemeProvider>);
    const button = () => screen.getByRole("button", { name: "New Year theme" });
    expect(button()).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button());
    login.unmount();
    vi.setSystemTime(new Date(2027, 0, 1));
    const header = render(<ThemeProvider><NewYearToggle /></ThemeProvider>);
    expect(button()).toHaveAttribute("aria-pressed", "false");
    header.unmount();
    vi.setSystemTime(new Date(2027, 11, 25));
    render(<ThemeProvider><NewYearToggle /></ThemeProvider>);
    expect(button()).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button());
    fireEvent.click(button());
    expect(localStorage.getItem("app-new-year-disabled")).toBeNull();
  });

  it("removes the switch on an open dashboard when the season ends", () => {
    vi.setSystemTime(new Date(2027, 0, 14, 23, 59));
    render(<ThemeProvider><NewYearToggle /></ThemeProvider>);
    act(() => vi.advanceTimersByTime(60000));
    expect(screen.queryByRole("button")).toBeNull();
  });
});
