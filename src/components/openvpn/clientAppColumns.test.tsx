import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { GridRenderCellParams } from "@mui/x-data-grid";
import { clientAppColumns, clientAppRowFields } from "./clientAppColumns";

const app = (raw: string, isOutdated = false) => ({ raw, isOutdated, latestVersion: "1.0.21" });

function renderClientCell(clientApps: ReturnType<typeof app>[]) {
  const column = clientAppColumns.find((c) => c.field === "clientApp")!;
  const row = clientAppRowFields({ clientApps });
  return render(<>{column.renderCell!({ row } as unknown as GridRenderCellParams)}</>);
}

describe("clientAppColumns", () => {
  it("builds export values with dashes when nothing is known", () => {
    expect(clientAppRowFields({})).toEqual({ clientApps: [], clientApp: "—", quotaPlan: "—" });
  });

  it("builds labels and the plan name", () => {
    const fields = clientAppRowFields({
      clientApps: [app("datagate_android_1.0.21"), app("datagate_windows_1.0.26")],
      quotaPlanName: "Pro",
    });
    expect(fields.clientApp).toBe("DataGate Android 1.0.21, DataGate Windows 1.0.26");
    expect(fields.quotaPlan).toBe("Pro");
  });

  it("marks an outdated app with a warning", () => {
    renderClientCell([app("datagate_android_1.0.14", true)]);
    expect(screen.getByRole("img", { name: /latest is 1\.0\.21/ })).toBeTruthy();
  });

  it("shows no warning for a current app", () => {
    renderClientCell([app("datagate_android_1.0.21")]);
    expect(screen.queryByRole("img")).toBeNull();
  });
});
