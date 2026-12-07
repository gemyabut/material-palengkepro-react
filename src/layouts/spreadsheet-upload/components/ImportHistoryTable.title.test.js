// BUG-164: the Import History title no longer says "Your" (a role below the top tier now sees its markets' jobs).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ImportHistoryTable from "./ImportHistoryTable";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("api/csvImport", () => ({
  getImportJobs: () => Promise.resolve({ count: 0, results: [] }),
}));

async function render(canSeeAll) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ImportHistoryTable canSeeAll={canSeeAll} refreshKey={0} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Import History title", () => {
  it("is 'Import History' when the user is not canSeeAll", async () => {
    const host = await render(false);
    expect(host.textContent).toContain("Import History");
    expect(host.textContent).not.toContain("Your Import History");
    expect(host.textContent).not.toContain("All Import History");
  });

  it("stays 'All Import History' for canSeeAll", async () => {
    const host = await render(true);
    expect(host.textContent).toContain("All Import History");
  });
});
