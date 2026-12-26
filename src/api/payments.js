import apiClient from "./axios";

export async function getPayment(id) {
  const { data } = await apiClient.get(`/payments/${id}/`);
  return data;
}

export async function retryUnappliedPayments({ market_code, start_date, end_date, dry_run = false }) {
  const { data } = await apiClient.post("/finance/retry-unapplied-payments/", {
    market_code,
    start_date,
    end_date,
    dry_run,
  });
  return data;
}

// W-86 (MDU-066): "Use advances" on the Invoices page. Named advances…, not use…, so eslint doesn't take them for hooks.
export async function advancesList({ market_code, month }) {
  const { data } = await apiClient.post("/finance/use-advances/", {
    market_code,
    month,
    confirm: false,
  });
  return data;
}

export async function advancesConfirm({ market_code, month, check }) {
  const { data } = await apiClient.post("/finance/use-advances/", {
    market_code,
    month,
    confirm: true,
    check,
  });
  return data;
}
