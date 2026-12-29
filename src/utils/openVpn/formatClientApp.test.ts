import { describe, expect, it } from "vitest";
import { formatClientApp } from "./formatClientApp";

describe("formatClientApp", () => {
  it.each([
    ["3.11.8_datagate_android_1.0.18", "DataGate Android 1.0.18"],
    ["3.12_git:master", "OpenVPN 3.12_git:master"],
    ["2.6.14", "OpenVPN 2.6.14"],
    ["OCWindows_3.4.4-3412", "OpenVPN Connect (Windows) 3.4.4-3412"],
    ["", ""],
  ])("formats %s", (raw, label) => {
    expect(formatClientApp(raw)).toBe(label);
  });
});
