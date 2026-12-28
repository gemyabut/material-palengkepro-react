// W-90 (MDU-093): the queue of deductions waiting for approval has a menu entry under Treasury, for Executive,
// Finance Head and Market Administrator. The real routes, the sidebar rule of RoleWelcome.
import routes from "routes";
import { sidebarLinksForRole } from "layouts/dashboard/RoleWelcome";

jest.mock("axios", () => require("axios/dist/node/axios.cjs")); // CRA's jest can't load axios' ESM build
jest.mock("react-github-btn", () => () => null); // ESM-only, not needed here

const ENTRY = { name: "Deduction Approvals", route: "/deposit-batches/deductions/pending" };
const entryFor = (role) => sidebarLinksForRole(routes, role).filter((l) => l.route === ENTRY.route);

test("s1 Executive, Finance Head and Market Administrator have the entry, after Deposit Batches", () => {
  ["executive", "finance_head", "market_administrator"].forEach((role) => {
    expect(entryFor(role)).toEqual([ENTRY]);
  });
  const names = sidebarLinksForRole(routes, "finance_head").map((l) => l.name);
  expect(names.indexOf("Deduction Approvals")).toBe(names.indexOf("Deposit Batches") + 1);
  expect(routes.find((r) => r.key === "deduction-approval-queue").sidenavGroup).toBe("Treasury");
});

test("s2 Accounts Receivable, Cashier and Collector don't", () => {
  ["accounts_receivable", "cashier", "collector"].forEach((role) => {
    expect(entryFor(role)).toEqual([]);
  });
});
