// BUG-162 (D162-4): the confirm step's warning and its two buttons (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import SavePanel, { CONFIRM_WARNING } from "./SavePanel";

global.IS_REACT_ACT_ENVIRONMENT = true;

const roots = [];
function show(props = {}) {
  const calls = { save: 0, cancel: 0 };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <SavePanel
            saveMode="commit"
            onSaveModeChange={() => {}}
            approverId=""
            onApproverIdChange={() => {}}
            onSave={() => {
              calls.save += 1;
            }}
            onCancel={() => {
              calls.cancel += 1;
            }}
            marketCode="ECM"
            {...props}
          />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  const button = (label) =>
    [...host.querySelectorAll("button")].find((b) => b.textContent.includes(label));
  return { host, calls, button };
}
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
});

describe("SavePanel confirm step", () => {
  test("shows the exact warning text", () => {
    expect(CONFIRM_WARNING).toBe(
      "This action will affect financial records. Please review before confirming."
    );
    expect(show().host.textContent).toContain(CONFIRM_WARNING);
  });

  test("has Confirm and Import and Cancel Upload buttons", () => {
    const { button } = show();
    expect(button("Confirm and Import")).toBeTruthy();
    expect(button("Cancel Upload")).toBeTruthy();
  });

  test("Confirm and Import saves; Cancel Upload cancels", () => {
    const { calls, button } = show();
    act(() => {
      button("Confirm and Import").click();
    });
    expect(calls).toEqual({ save: 1, cancel: 0 });
    act(() => {
      button("Cancel Upload").click();
    });
    expect(calls).toEqual({ save: 1, cancel: 1 });
  });

  test("while saving both buttons are disabled", () => {
    const { button } = show({ saving: true });
    expect(button("Saving...").disabled).toBe(true);
    expect(button("Cancel Upload").disabled).toBe(true);
  });

  test("the save-mode options are still there", () => {
    expect(show().host.textContent).toContain("All or nothing");
  });
});
