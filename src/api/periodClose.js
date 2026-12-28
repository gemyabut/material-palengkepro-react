import apiClient from "./axios";

const BASE = "/finance/period-close";

export const listPeriodCloses = (params = {}) =>
  apiClient.get(`${BASE}/`, { params }).then((r) => r.data);

export const getPeriodClose = (id) =>
  apiClient.get(`${BASE}/${id}/`).then((r) => r.data);

export const signMarketAdmin = (id) =>
  apiClient.post(`${BASE}/${id}/sign-market-admin/`).then((r) => r.data);

export const signAR = (id) =>
  apiClient.post(`${BASE}/${id}/sign-ar/`).then((r) => r.data);

export const signOwner = (id) =>
  apiClient.post(`${BASE}/${id}/sign-owner/`).then((r) => r.data);

export const reopenPeriod = (id, reason) =>
  apiClient.post(`${BASE}/${id}/reopen/`, { reason }).then((r) => r.data);

export const closePeriodManually = (id) =>
  apiClient.post(`${BASE}/${id}/close-manually/`).then((r) => r.data);

// W-88 (MDU-091): the PDF of a closed month opens in a new tab with the login, as W-69 does for the statement. The
// tab is opened first, in the click itself: a tab opened after waiting is blocked by browsers. The object URL is not
// revoked: the open tab still needs it. The error carries the server's own text.
export async function openPeriodClosePdf(id) {
  const tab = window.open("", "_blank");
  if (!tab) {
    throw new Error("Your browser blocked the new tab. Allow pop-ups for this page.");
  }
  try {
    let res;
    try {
      res = await apiClient.get(`${BASE}/${id}/pdf/`, { responseType: "blob" });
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
    tab.location.href = window.URL.createObjectURL(res.data);
  } catch (e) {
    tab.close();
    throw e;
  }
}
