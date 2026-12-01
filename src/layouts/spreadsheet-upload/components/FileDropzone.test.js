// BUG-149: the upload screen takes .xlsx only. A picked or dropped .csv/.xls
// shows the message and sends nothing (onChange is never called).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import FileDropzone, { ONLY_XLSX_MESSAGE } from "./FileDropzone";

global.IS_REACT_ACT_ENVIRONMENT = true;

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function mount(onChange) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <FileDropzone onChange={onChange} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return { host, root };
}

function drop(host, file) {
  const zone = host.querySelector(".dropzone");
  const event = new Event("drop", { bubbles: true, cancelable: true });
  event.dataTransfer = { files: [file] };
  act(() => {
    zone.dispatchEvent(event);
  });
}

function pick(host, file) {
  const input = host.querySelector('input[type="file"]');
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("FileDropzone (BUG-149)", () => {
  it("offers .xlsx only", () => {
    const { host } = mount(jest.fn());
    expect(host.querySelector('input[type="file"]').getAttribute("accept")).toBe(".xlsx");
    expect(host.textContent).toContain("Supported: Excel workbook (.xlsx) · max 25 MB");
    expect(host.textContent).not.toMatch(/\.csv|\.xls\b/);
  });

  it.each(["stalls.csv", "old.xls", "doc.pdf", "STALLS.CSV"])(
    "refuses %s (dropped and picked) and sends nothing",
    (name) => {
      const onChange = jest.fn();
      const { host } = mount(onChange);
      drop(host, new File(["a,b"], name));
      expect(host.textContent).toContain(ONLY_XLSX_MESSAGE);
      pick(host, new File(["a,b"], name));
      expect(host.textContent).toContain(ONLY_XLSX_MESSAGE);
      expect(onChange).not.toHaveBeenCalled();
    }
  );

  it("accepts an .xlsx and clears the message", () => {
    const onChange = jest.fn();
    const { host } = mount(onChange);
    drop(host, new File(["a"], "x.csv"));
    expect(host.textContent).toContain(ONLY_XLSX_MESSAGE);
    const ok = new File(["PK"], "Stalls.XLSX", { type: XLSX_TYPE });
    drop(host, ok);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(ok);
    expect(host.textContent).not.toContain(ONLY_XLSX_MESSAGE);
  });

  it("shows the exact message text", () => {
    expect(ONLY_XLSX_MESSAGE).toBe(
      "Only Excel workbooks (.xlsx) can be uploaded. Save the file as .xlsx and try again."
    );
  });
});
