// src/layouts/tenants/pages/CashierTenantList.js

import React, { useState, useEffect } from "react";
import {
  Typography,
  Box,
  Stack,
  Pagination,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import { useNavigate } from "react-router-dom";

import TenantTable from "../components/TenantTable";
import BulkActionBar from "../components/BulkActionBar";
import CommunicationDialog from "../components/CommunicationDialog";

import { sendBulkSMS, sendBulkEmail } from "../api/tenants";
import useTenants from "../hooks/useTenants";
import { debugLog } from "../utils/debug";
import { useAuth } from "../../../context/AuthContext";
import { canBulk } from "../../leases/utils/roleUtils"; // cashier => false

export default function CashierTenantList() {
  const { userProfile: user } = useAuth();
  const navigate = useNavigate();

  // W-54 (MDU-002, D67-2): pages like All Tenants (same hook and page switcher), not just the first 20.
  const {
    tenants,
    totalCount,
    loading,
    error,
    page,
    rowsPerPage,
    search,
    ordering,
    setPage,
    setRowsPerPage,
    setSearch,
    setOrdering,
  } = useTenants();
  const [selectedIds, setSelectedIds] = useState([]);

  const [commOpen, setCommOpen] = useState(false);
  const [commLoading, setCommLoading] = useState(false);
  const [commError, setCommError] = useState(null);

  const allowBulk = canBulk(user);

  useEffect(() => {
    if (error) debugLog("Cashier fetch tenants error:", error);
  }, [error]);

  const handleView = (id) => navigate(`/tenants/${id}`);

  const handleOpenComm = () => {
    if (!allowBulk || !selectedIds.length) return;
    setCommError(null);
    setCommOpen(true);
  };

  const handleSendSMS = async (message) => {
    setCommLoading(true);
    setCommError(null);
    try {
      await sendBulkSMS(selectedIds, message);
      setCommOpen(false);
      alert("SMS sent successfully.");
    } catch (err) {
      debugLog("Cashier bulk SMS error:", err);
      setCommError("Failed to send SMS.");
    } finally {
      setCommLoading(false);
    }
  };

  const handleSendEmail = async (subject, body) => {
    setCommLoading(true);
    setCommError(null);
    try {
      await sendBulkEmail(selectedIds, subject, body);
      setCommOpen(false);
      alert("Email sent successfully.");
    } catch (err) {
      debugLog("Cashier bulk Email error:", err);
      setCommError("Failed to send Email.");
    } finally {
      setCommLoading(false);
    }
  };

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" gutterBottom>
        Tenants (Cashier)
      </Typography>

      <BulkActionBar
        selectedIds={selectedIds}
        user={user}
        onBulkDeactivate={() => {}}
        onOpenComm={handleOpenComm}
        loading={loading}
      />

      <TenantTable
        tenants={tenants}
        user={user}
        selectedIds={selectedIds}
        onSelect={setSelectedIds}
        onSelectAll={() => {}}
        onEdit={null}
        onView={handleView}
        onDeactivate={null}
        showCheckbox={false}
        search={search}
        onSearchChange={(val) => setSearch(val)}
        ordering={ordering}
        onOrderingChange={(val) => setOrdering(val)}
      />
      <Stack direction="row" justifyContent="space-between" alignItems="center" p={2}>
        <FormControl sx={{ minWidth: 120 }} size="small">
          <InputLabel>Rows per page</InputLabel>
          <Select
            value={rowsPerPage}
            label="Rows per page"
            onChange={(e) => {
              setPage(1);
              setRowsPerPage(parseInt(e.target.value, 10));
            }}
          >
            {[20, 50, 100].map((val) => (
              <MenuItem key={val} value={val}>
                {val}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Pagination
          count={Math.ceil(totalCount / rowsPerPage)}
          page={page}
          onChange={(e, val) => setPage(val)}
          color="primary"
        />
      </Stack>

      <CommunicationDialog
        open={commOpen}
        onClose={() => setCommOpen(false)}
        onSendSMS={handleSendSMS}
        onSendEmail={handleSendEmail}
        loading={commLoading}
        error={commError}
      />
    </Box>
  );
}
