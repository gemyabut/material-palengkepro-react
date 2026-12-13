import apiClient from "api/axios";

// Unit 51 Stage F — the 3 download helpers below all previously ignored the
// server's actual Content-Disposition filename, synthesizing their own
// client-side name instead (e.g. downloadResultsWorkbook hardcoded
// `import_${jobId}_results.xlsx`, silently discarding the date-stamped name
// the backend generates). Now used everywhere a filename fallback is needed.
function extractFilenameFromResponse(response, fallback) {
  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename="([^"]+)"/);
  return match ? match[1] : fallback;
}

// MDU-014 (Lead decision 2026-09-26) — one market per upload. Tells the
// Upload screen's Step 1 whether to show a fixed label (mode: "fixed", one
// accessible market) or a required dropdown (mode: "choose").
export async function getMyUploadMarkets() {
  const { data } = await apiClient.get("/csv-import/my-markets/");
  return data;
}

// Tier 1 role alignment — the upload domains the server accepts from the
// signed-in user (DOMAIN_ALLOWED_ROLES). Rejects on error; useUploadDomains
// turns that into an empty list.
export async function getMyUploadDomains() {
  const { data } = await apiClient.get("/csv-import/my-domains/");
  return Array.isArray(data?.domains) ? data.domains : [];
}

// Unit 51 Stage F — read-only preview: validates every row, never commits,
// never creates an ImportJob (csv_import Stage C.2). marketCode (MDU-014) is
// only actually required server-side for a multi/no-market user — harmless
// to always send when known.
export async function inspectWorkbook(file, marketCode) {
  const form = new FormData();
  form.append("file", file);
  if (marketCode) form.append("market_code", marketCode);
  const { data } = await apiClient.post("/csv-import/inspect/", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// BUG-151 Part 1: post the DRAFT payments already uploaded for a market, inside its historical window.
// previewHistoricalPosting posts nothing; confirmHistoricalPosting posts and writes one audit entry.
export async function previewHistoricalPosting(marketCode) {
  const { data } = await apiClient.post("/csv-import/historical/preview/", {
    market_code: marketCode,
  });
  return data;
}

export async function confirmHistoricalPosting(marketCode) {
  const { data } = await apiClient.post("/csv-import/historical/confirm/", {
    market_code: marketCode,
  });
  return data;
}

// BUG-162 (D162-4): the Cancel Upload button. Saves nothing; the server writes one audit entry with the file name,
// market and the review screen's per-sheet summary (only those fields are sent).
export async function cancelUpload({ fileName, marketCode, sheets } = {}) {
  const { data } = await apiClient.post("/csv-import/cancel/", {
    file_name: fileName,
    market_code: marketCode || "",
    sheets: (sheets || []).map((s) => ({
      domain: s.domain,
      total: s.total,
      valid: s.valid,
      rejected: s.rejected,
      total_amount: s.total_amount,
    })),
  });
  return data;
}

// Unit 51 Stage F — commits a workbook. perSheetActions is a plain object
// {domain: "upsert"|"create"|"skip-existing"|"skip"}, reshaped here into the
// backend's {domain: {action: ...}} contract (csv_import Stage D). marketCode
// (MDU-014) must be the SAME one sent to inspectWorkbook for this file.
export async function commitWorkbook(
  file,
  { perSheetActions, saveMode = "commit", approverId, attachment, marketCode, postHistorical } = {}
) {
  const form = new FormData();
  form.append("file", file);
  if (marketCode) form.append("market_code", marketCode);
  if (perSheetActions && Object.keys(perSheetActions).length) {
    const shaped = {};
    Object.entries(perSheetActions).forEach(([domain, action]) => {
      shaped[domain] = { action };
    });
    form.append("per_sheet_actions", JSON.stringify(shaped));
  }
  if (saveMode) form.append("save_mode", saveMode);
  if (approverId) form.append("approver_id", approverId);
  if (attachment) form.append("attachment", attachment);
  // BUG-151 Part 1: "Historical collections — post on save" (All or nothing only; the server checks the role)
  if (postHistorical) form.append("post_historical", "1");
  const { data } = await apiClient.post("/imports/workbook/", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// Unit 51 Stage E — downloads the original workbook annotated with a
// "PalengkePro Results" sheet. Only available for .xlsx-sourced jobs.
export async function downloadResultsWorkbook(jobId) {
  const res = await apiClient.get(`/csv-import/jobs/${jobId}/results-workbook/`, {
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = extractFilenameFromResponse(res, `import_${jobId}_results.xlsx`);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// Unit 51 Track A — JSON inventory of per-domain upload templates.
export async function listTemplates() {
  const { data } = await apiClient.get("/csv-import/templates/");
  return data;
}

// Unit 51 Track A — downloads one domain's primary upload template. `filename`
// is only the CLIENT-SIDE fallback if the server's Content-Disposition is
// somehow missing; the server itself now names it "{MARKET}_{Template}.xlsx"
// (MDU-014, Lead decision 2026-09-26) when marketCode is known/resolvable.
export async function downloadDomainTemplate(domain, filename, marketCode) {
  const res = await apiClient.get(`/csv-import/templates/${domain}/`, {
    responseType: "blob",
    params: marketCode ? { market: marketCode } : undefined,
  });
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = extractFilenameFromResponse(res, filename || `${domain}_template.xlsx`);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// Backend Phase 5 — staff roster export. marketCode is the Market.code (e.g.
// "ECM"), not a numeric id; the endpoint requires it as a query param.
// MDU-021 B: `ids` follows the Market Users screen — undefined = whole roster
// (parameter not sent), "" = header only, "1,2,3" = just those staff. The old
// separate role picker is gone; `role` stays supported for other callers.
export async function downloadStaffRosterExport(
  marketCode,
  { role = "", isActive = "all", ids } = {}
) {
  const res = await apiClient.get("/csv-import/staff/roster/export/", {
    // MDU-023: optional role filter; "all" includes inactive staff (the file has a status column)
    params: {
      market: marketCode,
      ...(role ? { role } : {}),
      is_active: isActive,
      ...(ids !== undefined ? { ids } : {}),
    },
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = extractFilenameFromResponse(res, `${marketCode}_staff_roster.xlsx`);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// BUG-171: one job with everything the Import History details show.
export async function getImportJob(jobId) {
  const { data } = await apiClient.get(`/csv-import/jobs/${jobId}/`);
  return data;
}

export async function getImportJobs({ page = 1, page_size = 50 } = {}) {
  const { data } = await apiClient.get("/csv-import/jobs/", { params: { page, page_size } });
  return data;
}

// Unit 27: scope selects which pack of sheets/columns the master workbook contains.
//   "full"       — Tenants/Stalls/Leases/Collections (default; legacy behavior)
//   "crm-golive" — Stalls/Tenants/Leases, no action column (one-shot bulk load)
//   "crm-crud"   — Stalls/Tenants/Leases, action column kept (day-to-day changes)
const MASTER_SCOPES = {
  full:           "palengkepro_master_template.xlsx",
  "crm-golive":   "palengkepro_crm_golive_template.xlsx",
  "crm-crud":     "palengkepro_crm_crud_template.xlsx",
};

// marketCode (MDU-016 follow-up, Lead decision 2026-09-26): passed through
// to the server so it can build the workbook with the resolved market
// (not the hardcoded "ECM" default) and name the file
// "{MARKET}_<name>.xlsx", same as downloadDomainTemplate.
export async function downloadMasterTemplate(scope = "full", marketCode) {
  const params = {};
  if (scope && scope !== "full") params.scope = scope;
  if (marketCode) params.market = marketCode;
  const res = await apiClient.get("/templates/master/", { responseType: "blob", params });
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = extractFilenameFromResponse(res, MASTER_SCOPES[scope] || MASTER_SCOPES.full);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
