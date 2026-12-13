// W-39 (D218-2): the variance reason list (N: tests a new component).
import { useState } from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import VarianceReasonField, { varianceReasonError } from "./VarianceReasonField";

global.IS_REACT_ACT_ENVIRONMENT = true;

let latest;
// eslint-disable-next-line react/prop-types
function Wrap({ start }) {
  const [v, setV] = useState(start);
  latest = v;
  return <VarianceReasonField value={v} onChange={setV} />;
}
const roots = [];
function show(start = "") {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <Wrap start={start} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

const openList = () =>
  act(() => {
    document
      .querySelector('[role="combobox"], [role="button"][aria-haspopup="listbox"]')
      .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
const options = () => [...document.querySelectorAll('li[role="option"]')].map((o) => o.textContent);
const pick = (label) => {
  openList();
  act(() =>
    [...document.querySelectorAll('li[role="option"]')].find((o) => o.textContent === label).click()
  );
};
const typeNote = (text) =>
  act(() => {
    const el = document.querySelector("textarea");
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("VarianceReasonField", () => {
  it("offers the six choices", () => {
    show();
    openList();
    expect(options()).toEqual([
      "Cash short",
      "Cash over",
      "Wrong amount recorded",
      "Receipt missing",
      "No small change",
      "Other",
    ]);
  });

  it("gives the form one text: the picked reason", () => {
    show();
    pick("Receipt missing");
    expect(latest).toBe("Receipt missing");
    expect(varianceReasonError(latest)).toBe("");
  });

  it("Other asks for a note and the text is 'Other: <note>'", () => {
    const host = show();
    pick("Other");
    expect(host.textContent).toContain("Note");
    expect(varianceReasonError(latest)).not.toBe("");
    typeNote("wrong bill given");
    expect(latest).toBe("Other: wrong bill given");
    expect(varianceReasonError(latest)).toBe("");
    typeNote("   ");
    expect(varianceReasonError(latest)).not.toBe("");
  });

  it("an old text outside the list: the list starts empty and the old text shows as 'Earlier reason'", () => {
    const host = show("short by 500");
    expect(host.textContent).toContain("Earlier reason: short by 500");
    expect(document.querySelector("input.MuiSelect-nativeInput").value).toBe("");
    expect(varianceReasonError("short by 500")).toBe(
      "Pick a reason from the list. For Other, add a note."
    );
    expect(varianceReasonError("")).toBe("Reason is required when variance is not zero.");
  });
});
