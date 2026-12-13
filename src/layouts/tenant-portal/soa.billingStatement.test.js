// W-33 step 2 (D153-2): the tenant's SOA page says the PDF is the Billing Statement of the month of Period End (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantSOA from "./soa";

global.IS_REACT_ACT_ENVIRONMENT = true;

const res = (body) =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
    headers: { get: () => null },
  });

test("the page has one line saying the PDF is the Billing Statement for the last finished month", async () => {
  localStorage.setItem("tenant_access_token", "T");
  global.fetch = jest.fn((url) =>
    String(url).includes("/market-admin-contact/")
      ? res({ contact: null })
      : res({ sections: [], totals: {}, balance_forward: "0.00" })
  );
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/tenant/soa"]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <TenantSOA />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  const line = "The PDF is your Billing Statement for the last finished month up to Period End.";
  expect(host.textContent.split(line).length - 1).toBe(1);
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  localStorage.clear();
});
