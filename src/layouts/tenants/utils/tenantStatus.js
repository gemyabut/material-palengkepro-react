// BUG-157: the Off button used to save the lowercase "inactive" (tenants migration 0001's value),
// and rows saved that way are still in the database until fix_tenant_status repairs them.
// A tenant is inactive when its status, trimmed and compared case-insensitively, is INACTIVE.
export const isInactiveStatus = (status) =>
  typeof status === "string" && status.trim().toUpperCase() === "INACTIVE";
