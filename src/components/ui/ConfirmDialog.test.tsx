import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmProvider, useConfirm } from "./ConfirmDialog";

function Harness({ onResult }: { onResult: (v: boolean) => void }) {
  const confirm = useConfirm();
  return (
    <button
      type="button"
      onClick={async () =>
        onResult(await confirm({ title: "Delete tag", message: "Remove it?", tone: "danger", confirmLabel: "Delete" }))
      }
    >
      open
    </button>
  );
}

describe("ConfirmDialog", () => {
  it("resolves true on confirm and false on Cancel / ✕ / Escape", async () => {
    const results: boolean[] = [];
    const user = userEvent.setup();
    render(
      <ConfirmProvider>
        <Harness onResult={(v) => results.push(v)} />
      </ConfirmProvider>,
    );

    await user.click(screen.getByText("open"));
    expect(screen.getByRole("alertdialog", { name: "Delete tag" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    await user.click(screen.getByText("open"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByText("open"));
    await user.click(screen.getByRole("button", { name: "Close" }));

    await user.click(screen.getByText("open"));
    await user.keyboard("{Escape}");

    expect(results).toEqual([true, false, false, false]);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
