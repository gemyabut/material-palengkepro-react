// src/layouts/tenants/pages/OfficerTenantList.js

import React, { useState, useEffect } from "react";
import {
  Stack,
  Box,
  Button,
  Paper,
  Typography,
  Pagination,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from "@mui/material";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

import TenantTable from "../components/TenantTable";
import BulkActionBar from "../components/BulkActionBar";
import TenantForm from "../components/TenantForm";
import CommunicationDialog from "../components/CommunicationDialog";
import ReactivateTenantDialog from "../components/ReactivateTenantDialog";

import {
  getTenants,
  addTenant,
  updateTenant,
  deactivateTenant,
  sendBulkSMS,
  sendBulkEmail,
} from "../api/tenants";

import { useAuth } from "context/AuthContext";
import { debugLog } from "../utils/debug";
import { canBulk } from "../../leases/utils/roleUtils";

export default function OfficerTenantList() {
  const { userProfile: user } = useAuth();
  const navigate = useNavigate();
  const allowBulk = canBulk(user);

  const [tenants, setTenants] = useState([]);
  const [reactivateTarget, setReactivateTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editTenant, setEditTenant] = useState(null);
  const [commOpen, setCommOpen] = useState(false);
  const [commLoading, setCommLoading] = useState(false);
  const [commError, setCommError] = useState(null);
  const [search, setSearch] = useState("");
  const [ordering, setOrdering] = useState("full_name");
  // W-54 (MDU-002, D67-2): pages like All Tenants (same page switcher), not just the first 20.
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    // BUG-172: a newer search makes this effect's cleanup run, so a slower reply to the
    // older search can't replace the newer results or clear the newer loading flag.
    let stale = false;
    setLoading(true);
    const params = { assigned_to: user?.id, ordering, page, page_size: rowsPerPage };
    if (search) params.search = search;
    getTenants(params)
      .then((data) => {
        if (stale) return;
        const rows = data.results || data;
        setTenants(rows);
        setTotalCount(data.count ?? rows.length);
      })
      .catch((err) => {
        if (!stale) debugLog("Officer fetch tenants error:", err);
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [user?.id, search, ordering, page, rowsPerPage]);

  const handleAdd = () => {
    setEditTenant(null);
    setShowForm(true);
  };

  const handleEdit = (id) => {
    const tenant = tenants.find((t) => t.id === id);
    setEditTenant(tenant || null);
    setShowForm(true);
  };

  const handleView = (id) => navigate(`/tenants/${id}`);

  const handleDeactivate = (id) => {
    if (!window.confirm("Are you sure you want to deactivate this tenant?")) return;
    setLoading(true);
    deactivateTenant(id)
      .then(() => {
        setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, status: "INACTIVE" } : t)));
        setSelectedIds((prev) => prev.filter((tid) => tid !== id));
        toast.success("Tenant deactivated.");
      })
      .catch((err) => {
        debugLog("Deactivate error:", err);
        toast.error("Failed to deactivate tenant.");
      })
      .finally(() => setLoading(false));
  };

  const handleBulkDeactivate = () => {
    if (!allowBulk || !selectedIds.length) return;
    if (!window.confirm("Deactivate selected tenants?")) return;

    setLoading(true);
    Promise.all(selectedIds.map((id) => deactivateTenant(id)))
      .then(() => {
        setTenants((prev) =>
          prev.map((t) => (selectedIds.includes(t.id) ? { ...t, status: "INACTIVE" } : t))
        );
        setSelectedIds([]);
        toast.success("Selected tenants deactivated.");
      })
      .catch((err) => {
        debugLog("Bulk deactivate error:", err);
        toast.error("Failed to deactivate some tenants.");
      })
      .finally(() => setLoading(false));
  };

  const handleFormSubmit = (form) => {
    setLoading(true);
    const apiCall = form.id ? updateTenant(form.id, form) : addTenant(form);
    apiCall
      .then((saved) => {
        setTenants((prev) => {
          if (form.id) return prev.map((t) => (t.id === saved.id ? saved : t));
          return [saved, ...prev];
        });
        setShowForm(false);
        setEditTenant(null);
        toast.success("Tenant saved.");
      })
      .catch((err) => {
        debugLog("Form submit error:", err);
        toast.error("Failed to save tenant.");
      })
      .finally(() => setLoading(false));
  };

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
      toast.success("SMS sent successfully.");
    } catch (err) {
      debugLog("Officer bulk SMS error:", err);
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
      toast.success("Email sent successfully.");
    } catch (err) {
      debugLog("Officer bulk Email error:", err);
      setCommError("Failed to send Email.");
    } finally {
      setCommLoading(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5">Assigned Tenants (Leasing Officer)</Typography>
        <Button variant="contained" onClick={handleAdd}>
          + Add Tenant
        </Button>
      </Stack>

      <BulkActionBar
        selectedIds={selectedIds}
        user={user}
        onBulkDeactivate={handleBulkDeactivate}
        onOpenComm={handleOpenComm}
        loading={loading}
      />

      <Paper sx={{ p: 0 }}>
        <TenantTable
          tenants={tenants}
          user={user}
          loading={loading}
          selectedIds={selectedIds}
          onSelect={setSelectedIds}
          onSelectAll={(checked) => setSelectedIds(checked ? tenants.map((t) => t.id) : [])}
          onEdit={handleEdit}
          onView={handleView}
          onDeactivate={handleDeactivate}
          onReactivate={setReactivateTarget}
          showCheckbox={allowBulk}
          search={search}
          onSearchChange={(val) => {
            setPage(1);
            setSearch(val);
          }}
          ordering={ordering}
          onOrderingChange={(val) => {
            setPage(1);
            setOrdering(val);
          }}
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
      </Paper>

      <TenantForm
        open={showForm}
        initialValues={editTenant}
        onSubmit={handleFormSubmit}
        onClose={() => setShowForm(false)}
        user={user}
        loading={loading}
      />

      <ReactivateTenantDialog
        tenant={reactivateTarget}
        onClose={() => setReactivateTarget(null)}
        onReactivated={(t) => {
          setTenants((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: "ACTIVE" } : x)));
          toast.success("Tenant reactivated.");
        }}
        onError={(err) =>
          toast.error(err?.response?.data?.detail || "Failed to reactivate tenant.")
        }
      />

      <CommunicationDialog
        open={commOpen}
        onClose={() => setCommOpen(false)}
        onSendSMS={handleSendSMS}
        onSendEmail={handleSendEmail}
        loading={commLoading}
        error={commError}
      />
    </Stack>
  );
}
