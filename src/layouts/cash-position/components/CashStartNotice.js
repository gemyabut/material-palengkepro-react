import React from "react";
import PropTypes from "prop-types";
import Alert from "@mui/material/Alert";

const peso = (v) => `₱${Number(v ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

// BUG-151 Part 2 (D151-7): shown on the cash screens when the market has a cash start date.
// Nothing is shown for a market without one (the API returns no start date).
function CashStartNotice({ start, undated }) {
  if (!start) return null;
  const count = undated?.count ?? 0;
  return (
    <>
      <Alert severity="info" sx={{ mb: 2 }}>
        Cash figures start on {start}
      </Alert>
      {count > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {count} cash movements have no business date ({peso(undated.total_in)} in,{" "}
          {peso(undated.total_out)} out) and are not included.
        </Alert>
      )}
    </>
  );
}

CashStartNotice.propTypes = {
  start: PropTypes.string,
  undated: PropTypes.shape({
    count: PropTypes.number,
    total: PropTypes.string,
    total_in: PropTypes.string,
    total_out: PropTypes.string,
  }),
};

CashStartNotice.defaultProps = {
  start: null,
  undated: null,
};

export default CashStartNotice;
