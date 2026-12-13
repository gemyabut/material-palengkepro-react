import apiClient from "./axios";

// W-33 step 2 (D153): the statement on the screen as the market's PDF or Excel file, saved with the server's name.
export async function downloadStatementFile(tenantId, stallId, month, type) {
  let res;
  try {
    res = await apiClient.get("/finance/statements/stall-month-file/", {
      params: { tenant: tenantId, stall: stallId, month, type },
      responseType: "blob",
    });
  } catch (e) {
    const body = e?.response?.data;
    if (body instanceof Blob) {
      try {
        e.message = JSON.parse(await body.text()).error || e.message;
      } catch (parseError) {
        // not JSON: keep the original message
      }
    }
    throw e;
  }
  const name =
    /filename="?([^";]+)"?/.exec(res.headers?.["content-disposition"] || "")?.[1] ||
    `SOA_${tenantId}_${stallId}_${month}.${type}`;
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export async function searchTenants(q) {
  const { data } = await apiClient.get("/finance/tenant-inquiry/", { params: { q } });
  return data.results || [];
}

// BUG-152: one stall's statement for one month. Read-only on the server.
export async function getTenantStalls(tenantId) {
  const { data } = await apiClient.get("/finance/statements/stalls/", {
    params: { tenant: tenantId },
  });
  return data.results || [];
}

export async function getStallStatement(tenantId, stallId, month) {
  const { data } = await apiClient.get("/finance/statements/stall-month/", {
    params: { tenant: tenantId, stall: stallId, month },
  });
  return data;
}
