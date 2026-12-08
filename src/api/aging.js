import apiClient from "./axios";

// BUG-168: pastDueOnly asks the server to leave out invoices that are not yet past due (a flag; off = today's report).
export async function getAgingReport(asOf, pastDueOnly = false) {
  const params = {};
  if (asOf) params.as_of = asOf;
  if (pastDueOnly) params.past_due_only = 1;
  const { data } = await apiClient.get("/finance/aging/", { params });
  return data;
}
