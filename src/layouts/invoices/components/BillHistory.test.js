// W-91 (MDU-065): the bill history on the invoice page. Three entries are listed in the order given, with "—" for an
// empty By or File; an empty list shows only the sentence. The words are written out in full.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import BillHistory from "./BillHistory";

global.IS_REACT_ACT_ENVIRONMENT = true;

const NOTE =
  "Changes of an amount are recorded from this version on. For older bills you see when each charge was added.";
const roots = [];
async function show(history) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <BillHistory history={history} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

describe("the bill history", () => {
  it("t1 lists three entries, newest first, with a dash for an empty By or File", async () => {
    await show([
      {
        at: "2026-05-20T02:00:00+00:00",
        text: "Electricity: 500.00 to 600.00",
        by: "ana",
        source: "may.xlsx",
      },
      {
        at: "2026-05-10T02:00:00+00:00",
        text: "Electricity: added, 500.00",
        by: "ana",
        source: "may.xlsx",
      },
      { at: "2026-05-01T00:00:00+00:00", text: "Rent: added", by: "", source: "" },
    ]);
    const rows = [...document.body.querySelectorAll("tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent)
    );
    expect(rows.map((r) => r.slice(1))).toEqual([
      ["Electricity: 500.00 to 600.00", "ana", "may.xlsx"],
      ["Electricity: added, 500.00", "ana", "may.xlsx"],
      ["Rent: added", "—", "—"],
    ]);
    expect(rows[2][0]).toContain("2026");
    expect(document.body.textContent).toContain(NOTE);
  });

  it("t2 shows only the sentence when there are no entries", async () => {
    await show([]);
    expect(document.body.querySelectorAll("table").length).toBe(0);
    expect(document.body.textContent).toBe(NOTE);
  });
});
