import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import { downloadResultsWorkbook, getImportJob } from "api/csvImport";

// BUG-171 (D171-5, D171-6): the details of one import job. Everyone who can open the job sees all of it; no password is shown.

const SAVE_MODE_TEXT = {
  commit: "Save the rows that pass",
  all_or_nothing: "All or nothing",
  all_with_warnings: "Save with an approver's OK",
};

export function saveModeText(job) {
  if (job.check_only === true) return "Check only, nothing saved";
  if (!job.save_mode) return "Save mode: not recorded";
  return SAVE_MODE_TEXT[job.save_mode] || job.save_mode;
}

// The stop reason in plain words. The two engine texts (csv_import/importers.py) become sentences; any other text is
// shown as "Stopped. Reason: <text>". "Nothing was saved." is added once, only for an all-or-nothing upload.
const CHUNK_STOP =
  /^Chunk at rows (\d+)[–-](\d+): (\d+)\/(\d+) rejected \([\d.]+% > 5%\)\. Import aborted\.$/;
const ALL_OR_NOTHING_STOP =
  /^all_or_nothing: (\d+) row\(s\) rejected across the workbook\. Entire import rolled back\.$/;

export function statusText(job) {
  if (job.status === "RUNNING") return "Still running";
  if (job.status === "FAILED") return "Failed";
  if (job.check_only === true) return "Check finished. Nothing was saved.";
  if (job.status === "ABORTED") {
    const reason = (job.abort_reason || "").trim();
    let sentence;
    const chunk = CHUNK_STOP.exec(reason);
    const whole = ALL_OR_NOTHING_STOP.exec(reason);
    if (chunk) {
      sentence = `Stopped: too many rows were rejected in rows ${chunk[1]}–${chunk[2]} (${chunk[3]} of ${chunk[4]}, more than 5%).`;
    } else if (whole) {
      sentence = `Stopped: ${whole[1]} row(s) were rejected, so the whole upload was rolled back.`;
    } else if (reason) {
      sentence = `Stopped. Reason: ${reason}`;
    } else {
      sentence = "Stopped. No reason was recorded.";
    }
    return job.save_mode === "all_or_nothing" ? `${sentence} Nothing was saved.` : sentence;
  }
  return "Finished";
}

const when = (v) => (v ? new Date(v).toLocaleString() : "—");

function Field({ label, children }) {
  return (
    <MDBox mb={1}>
      <MDTypography variant="caption" color="secondary" display="block">
        {label}
      </MDTypography>
      <MDTypography variant="body2">{children || "—"}</MDTypography>
    </MDBox>
  );
}
Field.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

// BUG-258: the table of rejected rows (row, field, reason), also used by the result after Save.
export function RejectedRowsTable({ rows }) {
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Row</TableCell>
          <TableCell>Field</TableCell>
          <TableCell>Reason</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <TableRow key={`${r.row}-${i}`}>
            <TableCell>{r.row ?? "—"}</TableCell>
            <TableCell>{r.field || "—"}</TableCell>
            <TableCell>{r.message}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
RejectedRowsTable.propTypes = { rows: PropTypes.arrayOf(PropTypes.object).isRequired }; // eslint-disable-line react/forbid-prop-types

function ImportJobDetails({ jobId, onClose }) {
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [downloadError, setDownloadError] = useState(null);

  useEffect(() => {
    let live = true;
    setJob(null);
    setError(null);
    getImportJob(jobId)
      .then((data) => live && setJob(data))
      .catch(
        (e) =>
          live && setError(e?.response?.data?.error || e?.message || "Could not load this job.")
      );
    return () => {
      live = false;
    };
  }, [jobId]);

  const download = async () => {
    setDownloadError(null);
    try {
      await downloadResultsWorkbook(jobId);
    } catch (e) {
      setDownloadError("The results workbook could not be downloaded.");
    }
  };

  const rejected = job?.rejected_rows || [];

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-label={`Import job ${jobId}`}>
      <DialogTitle>Import job #{jobId}</DialogTitle>
      <DialogContent>
        {!job && !error && <LinearProgress />}
        {error && <Alert severity="error">{String(error)}</Alert>}
        {job && (
          <>
            <Field label="File">{job.filename}</Field>
            <Field label="Upload type">{job.domain}</Field>
            <Field label="Market">{job.market}</Field>
            <Field label="Uploaded by">{job.uploader}</Field>
            <Field label="Started">{when(job.started_at)}</Field>
            <Field label="Finished">{when(job.completed_at)}</Field>
            <Field label="Save mode">{saveModeText(job)}</Field>
            <Field label="Status">{statusText(job)}</Field>
            <MDTypography variant="body2" mb={2}>
              Rows in the file: <strong>{job.total_rows}</strong> · Saved:{" "}
              <strong>{job.rows_saved ?? 0}</strong> · Rejected:{" "}
              <strong>{job.rows_rejected}</strong>
            </MDTypography>

            <MDTypography variant="h6" gutterBottom>
              Rejected rows
            </MDTypography>
            {rejected.length === 0 ? (
              <MDTypography variant="caption" color="text">
                No rejected rows.
              </MDTypography>
            ) : (
              <RejectedRowsTable rows={rejected} />
            )}
            {job.rejected_rows_cut && (
              <MDTypography variant="caption" color="text" display="block" mt={1}>
                Showing the first {rejected.length} of {job.rows_rejected} rejected rows.
              </MDTypography>
            )}
            {downloadError && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {downloadError}
              </Alert>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        {job?.can_download_results && (
          <Button onClick={download} variant="outlined">
            Download results workbook
          </Button>
        )}
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

ImportJobDetails.propTypes = {
  jobId: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default ImportJobDetails;
