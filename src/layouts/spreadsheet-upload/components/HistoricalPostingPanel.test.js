// BUG-151 Part 1: the "Post historical collections" panel: preview list, then Confirm (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import HistoricalPostingPanel, { canPostHistorical } from "./HistoricalPostingPanel";

global.IS_REACT_ACT_ENVIRONMENT = true;

const mockCalls = [];
let mockPreview;
let mockConfirm;
jest.mock("api/csvImport", () => ({
  previewHistoricalPosting: (code) => {
    mockCalls.push(["preview", code]);
    return mockPreview instanceof Error
      ? Promise.reject(mockPreview)
      : Promise.resolve(mockPreview);
  },
  confirmHistoricalPosting: (code) => {
    mockCalls.push(["confirm", code]);
    return Promise.resolve(mockConfirm);
  },
}));

const PREVIEW = {
  market: "ECM",
  window: ["2026-01-01", "2026-12-31"],
  count: 2,
  total: "350.50",
  payments: [
    { id: 2, payment_date: "2026-01-05", tenant: "Ana Reyes", amount: "250.50", receipt: "OR 2" },
    { id: 1, payment_date: "2026-02-01", tenant: "Ben Cruz", amount: "100.00", receipt: "OR 1" },
  ],
};

const roots = [];
async function show(marketCode = "ECM") {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <HistoricalPostingPanel marketCode={marketCode} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  const button = (label) =>
    [...host.querySelectorAll("button")].find((b) => b.textContent.includes(label));
  return { host, button };
}
beforeEach(() => {
  mockCalls.length = 0;
  mockPreview = PREVIEW;
  mockConfirm = { count: 2, total: "350.50" };
});
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
});

describe("HistoricalPostingPanel", () => {
  test("only the four roles may see it", () => {
    ["accounts_receivable", "finance_head", "executive", "market_administrator"].forEach((role) =>
      expect(canPostHistorical(role)).toBe(true)
    );
    ["collector", "cashier", "admin_staff", "", undefined].forEach((role) =>
      expect(canPostHistorical(role)).toBe(false)
    );
  });

  test("preview lists the count, total and each payment, and posts nothing", async () => {
    const { host, button } = await show();
    await act(async () => {
      button("Preview payments to post").click();
    });
    const text = host.querySelector('[data-testid="historical-preview"]').textContent;
    expect(text).toContain("2 payment(s) to post");
    expect(text).toContain("₱350.50");
    expect(text).toContain("Ana Reyes");
    expect(text).toContain("Ben Cruz");
    expect(mockCalls).toEqual([["preview", "ECM"]]);
    expect(button("Confirm and post")).toBeTruthy();
  });

  test("Confirm posts and shows the result", async () => {
    const { host, button } = await show();
    await act(async () => {
      button("Preview payments to post").click();
    });
    await act(async () => {
      button("Confirm and post").click();
    });
    expect(mockCalls).toEqual([
      ["preview", "ECM"],
      ["confirm", "ECM"],
    ]);
    expect(host.querySelector('[data-testid="historical-result"]').textContent).toContain(
      "Posted 2 payment(s), total ₱350.50."
    );
    expect(host.querySelector('[data-testid="historical-preview"]')).toBeNull();
  });

  test("a refusal from the server is shown and nothing can be confirmed", async () => {
    mockPreview = Object.assign(new Error("403"), {
      response: { data: { error: "Only an Accounts Receivable can post." } },
    });
    const { host, button } = await show();
    await act(async () => {
      button("Preview payments to post").click();
    });
    expect(host.textContent).toContain("Only an Accounts Receivable can post.");
    expect(button("Confirm and post")).toBeUndefined();
  });

  test("with nothing to post there is no Confirm button", async () => {
    mockPreview = { ...PREVIEW, count: 0, total: "0.00", payments: [] };
    const { button } = await show();
    await act(async () => {
      button("Preview payments to post").click();
    });
    expect(button("Confirm and post")).toBeUndefined();
  });

  test("the preview button is disabled without a market", async () => {
    const { button } = await show("");
    expect(button("Preview payments to post").disabled).toBe(true);
  });
});
