// BUG-165 item 5 (new helper): canonicalTenantStatus.
import { canonicalTenantStatus } from "./tenantStatus";

describe("canonicalTenantStatus", () => {
  it.each([
    ["ACTIVE", "ACTIVE"],
    ["inactive", "INACTIVE"],
    [" Active ", "ACTIVE"],
    ["delinquent", "DELINQUENT"],
    ["Blacklisted", "BLACKLISTED"],
  ])("%j -> %s", (input, expected) => {
    expect(canonicalTenantStatus(input)).toBe(expected);
  });

  it.each(["PAUSED", "", "  ", "active-ish"])("returns an unknown value %j as it is", (input) => {
    expect(canonicalTenantStatus(input)).toBe(input);
  });

  it("returns a non-string as it is", () => {
    expect(canonicalTenantStatus(undefined)).toBeUndefined();
    expect(canonicalTenantStatus(null)).toBeNull();
  });
});
