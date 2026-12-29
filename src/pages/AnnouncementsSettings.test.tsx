import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { createMutate, deleteMutate, refetch } = vi.hoisted(() => ({
  createMutate: vi.fn(),
  deleteMutate: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("../api/orval/announcements/announcements", () => ({
  useGetApiAnnouncements: () => ({
    data: { items: [{ id: 7, title: "Old news", message: "Body", createdAt: "2026-01-01T00:00:00Z", readCount: 3 }] },
    isPending: false,
    isFetching: false,
    isError: false,
    refetch,
  }),
  usePostApiAnnouncements: () => ({ mutateAsync: createMutate, isPending: false }),
  useDeleteApiAnnouncementsId: () => ({ mutateAsync: deleteMutate, isPending: false }),
}));

import AnnouncementsSettings from "./AnnouncementsSettings";

describe("AnnouncementsSettings", () => {
  beforeEach(() => {
    createMutate.mockReset();
    deleteMutate.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("publishes trimmed text and clears the form", async () => {
    const user = userEvent.setup();
    render(<AnnouncementsSettings />);
    const publish = screen.getByRole("button", { name: /publish/i });
    expect(publish).toBeDisabled();

    await user.type(screen.getByLabelText("Title"), "  Maintenance ");
    await user.type(screen.getByLabelText("Message"), "Tonight");
    await user.click(publish);

    expect(createMutate).toHaveBeenCalledWith({ data: { title: "Maintenance", message: "Tonight" } });
    expect(screen.getByLabelText("Title")).toHaveValue("");
  });

  it("does nothing when the confirmation is declined", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<AnnouncementsSettings />);

    await user.type(screen.getByLabelText("Title"), "T");
    await user.type(screen.getByLabelText("Message"), "M");
    await user.click(screen.getByRole("button", { name: /publish/i }));
    await user.click(screen.getByRole("button", { name: "Withdraw Old news" }));

    expect(createMutate).not.toHaveBeenCalled();
    expect(deleteMutate).not.toHaveBeenCalled();
  });

  it("shows how many users read an announcement", () => {
    render(<AnnouncementsSettings />);

    expect(screen.getByText(/Read by 3/)).toBeInTheDocument();
  });

  it("withdraws a published announcement", async () => {
    const user = userEvent.setup();
    render(<AnnouncementsSettings />);

    await user.click(screen.getByRole("button", { name: "Withdraw Old news" }));

    expect(deleteMutate).toHaveBeenCalledWith({ id: 7 });
  });
});
