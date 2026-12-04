// BUG-167 / BUG-169 (Heart MDU-045, MDU-047): per-bucket tenant counts and the past-due share.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import AgingKPICards from "./AgingKPICards";
import { pastDueShare, tenantsInBucket } from "layouts/aging/utils/agingCards";

global.IS_REACT_ACT_ENVIRONMENT = true;

const row = (id, current, d31_60, d61_90, d90_plus) => ({
  tenant_id: id,
  current,
  d31_60,
  d61_90,
  d90_plus,
});

const BUCKET = {
  current: "450.00",
  d31_60: "0.00",
  d61_90: "0.00",
  d90_plus: "189624.20",
  past_due_over_30: "189624.20",
  total: "190074.20",
  tenant_count: 21,
  invoice_count: 30,
};

const roots = [];
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

function render(ui) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>{ui}</ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}

const cardOf = (host, title) =>
  [...host.querySelectorAll(".MuiCard-root")].find((c) => c.textContent.includes(title));

describe("per-bucket tenant counts", () => {
  const byTenant = [
    row(1, "100.00", "0.00", "0.00", "50.00"), // two buckets: counts in both
    row(2, "350.00", "0.00", "0.00", "0.00"),
    row(3, "0.00", "0.00", "0.00", "189574.20"),
  ];

  it("each card shows its own count; a ₱0.00 card shows 0 tenants; singular for one", () => {
    const host = render(<AgingKPICards byBucket={BUCKET} byTenant={byTenant} />);
    expect(cardOf(host, "Current").textContent).toContain("2 tenants");
    expect(cardOf(host, "31–60 Days").textContent).toContain("0 tenants");
    expect(cardOf(host, "61–90 Days").textContent).toContain("0 tenants");
    expect(cardOf(host, "90+ Days").textContent).toContain("2 tenants");
    // none of the bucket cards shows the overall 21
    expect(host.textContent).not.toContain("21 tenants");
    const single = render(
      <AgingKPICards byBucket={BUCKET} byTenant={[row(9, "0.00", "5.00", "0.00", "0.00")]} />
    );
    expect(cardOf(single, "31–60 Days").textContent).toMatch(/1 tenant\s+with outstanding/);
  });

  it("counts helper treats missing data as zero", () => {
    expect(tenantsInBucket(undefined, "current")).toBe(0);
    expect(tenantsInBucket([], "current")).toBe(0);
  });
});

describe("Past Due > 30 Days share", () => {
  it("Heart's case shows 99.76% of AR", () => {
    const host = render(<AgingKPICards byBucket={BUCKET} byTenant={[]} />);
    expect(cardOf(host, "Past Due > 30 Days").textContent).toContain("99.76% of AR");
  });

  it("edges", () => {
    expect(pastDueShare("100.00", "100.00")).toBe("100.00");
    expect(pastDueShare("99999.99", "100000.00")).toBe("99.99");
    expect(pastDueShare("0.01", "100000.00")).toBe("0.01");
    expect(pastDueShare("0.00", "100.00")).toBe("0.00");
    expect(pastDueShare("0.00", "0.00")).toBe("0.00");
    expect(pastDueShare(undefined, undefined)).toBe("0.00");
    expect(pastDueShare("189624.20", "190074.20")).toBe("99.76");
    expect(pastDueShare("50.00", "100.00")).toBe("50.00");
  });

  it("no AR shows 0.00% of AR on the card", () => {
    const host = render(
      <AgingKPICards
        byBucket={{
          ...BUCKET,
          current: "0.00",
          d90_plus: "0.00",
          past_due_over_30: "0.00",
          total: "0.00",
        }}
        byTenant={[]}
      />
    );
    expect(cardOf(host, "Past Due > 30 Days").textContent).toContain("0.00% of AR");
  });
});
