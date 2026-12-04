// src/layouts/tenants/hooks/useTenants.js
//
// BUG-67/MDU-002 follow-up — Tenant list previously hand-rolled its own
// page/page_size fetch inline in MasterTenantList.js (and sent the wrong
// param names entirely, the original bug). Now built on the same shared
// core as useStalls/useLeases, matching that pattern for consistency.
import { useCallback, useRef } from "react";
import { getTenants } from "../api/tenants";
import usePaginatedResource from "../../../hooks/usePaginatedResource";

const NEVER = () => new Promise(() => {});

export default function useTenants({ initialPageSize = 20, initialOrdering = "full_name" } = {}) {
  // BUG-172: only the latest request may update the list. A slower reply to an older
  // search is parked (never settles), so it can neither replace the newer results nor
  // clear the newer request's loading flag.
  const latestRequest = useRef(0);
  const getLatestTenants = useCallback((params) => {
    const mine = ++latestRequest.current;
    return getTenants(params).then(
      (result) => (mine === latestRequest.current ? result : NEVER()),
      (err) => (mine === latestRequest.current ? Promise.reject(err) : NEVER())
    );
  }, []);

  const {
    items: tenants,
    total: totalCount,
    loading,
    error,
    page,
    pageSize: rowsPerPage,
    filters,
    setPage,
    setPageSize: setRowsPerPage,
    updateFilters,
    refresh: fetchTenants,
  } = usePaginatedResource(getLatestTenants, {
    initialPageSize,
    initialFilters: { ordering: initialOrdering },
  });

  const search = filters.search || "";
  const ordering = filters.ordering || initialOrdering;
  // MDU-015 (Heart QA 2026-09-26, BUG-114): "Incomplete contact" — blank
  // mobile_phone AND blank email_address — filter, worked out server-side
  // from the data (no stored field). undefined (not false) when off, same
  // "drop the key rather than send a falsy value" convention as search.
  const incompleteContact = filters.incomplete_contact === "true";

  // Original only sent `search` when truthy — clearing it drops the key
  // (axios omits undefined params) rather than sending an empty string.
  const setSearch = useCallback(
    (val) => updateFilters({ search: val || undefined }),
    [updateFilters]
  );
  const setOrdering = useCallback((val) => updateFilters({ ordering: val }), [updateFilters]);
  const setIncompleteContact = useCallback(
    (val) => updateFilters({ incomplete_contact: val ? "true" : undefined }),
    [updateFilters]
  );

  return {
    tenants,
    totalCount,
    loading,
    error,
    page,
    rowsPerPage,
    search,
    ordering,
    incompleteContact,
    filters,
    setPage,
    setRowsPerPage,
    setSearch,
    setOrdering,
    setIncompleteContact,
    fetchTenants,
  };
}
