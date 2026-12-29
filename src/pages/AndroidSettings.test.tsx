import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AndroidSettings from "./AndroidSettings";

describe("AndroidSettings", () => {
  it("switches between the crashes and installed apps sections", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/android/crashes"]}>
        <Routes>
          <Route path="/android" element={<AndroidSettings />}>
            <Route path="crashes" element={<p>crashes page</p>} />
            <Route path="apps" element={<p>apps page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Crashes" })).toHaveClass("active-tab");
    await user.click(screen.getByRole("link", { name: "Installed apps" }));

    expect(screen.getByText("apps page")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Installed apps" })).toHaveClass("active-tab");
    expect(screen.getByRole("link", { name: "VPN bypass" })).toHaveAttribute("href", "/android/bypass");
  });
});
