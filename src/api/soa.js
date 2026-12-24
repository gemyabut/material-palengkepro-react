import apiClient from "./axios";

// W-33 step 2 (D153): the file of the statement on the screen. The error carries the server's own text.
async function fetchStatementFile(tenantId, stallId, month, type) {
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
  return res;
}

// W-33 step 2 (D153): the statement on the screen as the market's PDF or Excel file, saved with the server's name.
export async function downloadStatementFile(tenantId, stallId, month, type) {
  const res = await fetchStatementFile(tenantId, stallId, month, type);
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

// W-69: Print opens the market's PDF in a new tab. The tab is opened first, in the click itself: a tab opened after
// waiting is blocked by browsers. The object URL is not revoked: the open tab still needs it.
export async function openStatementPdf(tenantId, stallId, month) {
  const tab = window.open("", "_blank");
  if (!tab) {
    throw new Error(
      "Your browser blocked the new tab. Allow pop-ups for this page, or use the PDF button."
    );
  }
  try {
    const res = await fetchStatementFile(tenantId, stallId, month, "pdf");
    tab.location.href = window.URL.createObjectURL(res.data);
  } catch (e) {
    tab.close();
    throw e;
  }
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
