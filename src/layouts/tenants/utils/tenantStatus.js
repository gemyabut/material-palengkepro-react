// BUG-157: the Off button used to save the lowercase "inactive" (tenants migration 0001's value),
// and rows saved that way are still in the database until fix_tenant_status repairs them.
// A tenant is inactive when its status, trimmed and compared case-insensitively, is INACTIVE.
export const isInactiveStatus = (status) =>
  typeof status === "string" && status.trim().toUpperCase() === "INACTIVE";

// BUG-165 item 5: the status to look a chip up by. A known status (trimmed, any case) gives its
// canonical uppercase form, so a legacy "inactive" shows the Inactive chip; anything else is
// returned as it is, so an unknown value still shows its raw text.
export const KNOWN_TENANT_STATUSES = ["ACTIVE", "INACTIVE", "DELINQUENT", "BLACKLISTED"];
export const canonicalTenantStatus = (status) => {
  if (typeof status !== "string") return status;
  const canon = status.trim().toUpperCase();
  return KNOWN_TENANT_STATUSES.includes(canon) ? canon : status;
};
