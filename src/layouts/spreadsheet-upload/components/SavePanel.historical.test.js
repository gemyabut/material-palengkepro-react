// BUG-151 Part 1: the "Historical collections — post on save" option (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import SavePanel from "./SavePanel";

global.IS_REACT_ACT_ENVIRONMENT = true;

const roots = [];
function show(props = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  const changes = [];
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <SavePanel
            saveMode="all_or_nothing"
            onSaveModeChange={() => {}}
            approverId=""
            onApproverIdChange={() => {}}
            onSave={() => {}}
            onCancel={() => {}}
            canPostHistorical
            postHistorical={false}
            onPostHistoricalChange={(v) => changes.push(v)}
            {...props}
          />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return {
    host,
    changes,
    box: () => host.querySelector('[data-testid="historical-option"] input'),
  };
}
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
});

describe("SavePanel historical option", () => {
  test("is shown with the exact label for the allowed roles", () => {
    expect(show().host.textContent).toContain("Historical collections — post on save");
  });

  test("is hidden when the role may not post historical collections", () => {
    const { host } = show({ canPostHistorical: false });
    expect(host.querySelector('[data-testid="historical-option"]')).toBeNull();
    expect(host.textContent).not.toContain("Historical collections");
  });

  test("can be ticked with All or nothing", () => {
    const { box, changes } = show();
    expect(box().disabled).toBe(false);
    act(() => {
      box().click();
    });
    expect(changes).toEqual([true]);
  });

  test("is disabled and unticked with any other save mode", () => {
    const { box } = show({ saveMode: "commit", postHistorical: true });
    expect(box().disabled).toBe(true);
    expect(box().checked).toBe(false);
  });
});
