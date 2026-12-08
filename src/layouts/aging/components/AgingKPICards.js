import React from "react";
import Grid from "@mui/material/Grid";
import PropTypes from "prop-types";
import ComplexStatisticsCard from "examples/Cards/StatisticsCards/ComplexStatisticsCard";
import { tenantsInBucket, tenantsLabel, pastDueShare } from "layouts/aging/utils/agingCards";

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

const BUCKET_CONFIG = [
  { key: "current",  label: "Current",     icon: "check_circle", color: "success" },
  { key: "d31_60",   label: "31–60 Days",  icon: "schedule",     color: "warning" },
  { key: "d61_90",   label: "61–90 Days",  icon: "warning",      color: "error"   },
  { key: "d90_plus", label: "90+ Days",    icon: "error",        color: "error"   },
];

// BUG-168 (D168-4): with "Past due only" on, the first bucket holds only invoices already past due (1–30 days).
const PAST_DUE_CURRENT_LABEL = "1–30 Days Past Due";

export default function AgingKPICards({ byBucket, byTenant, pastDueOnly }) {
  if (!byBucket) return null;

  const pastDueShareText = pastDueShare(byBucket.past_due_over_30, byBucket.total);

  return (
    <Grid container spacing={3} mb={3}>
      {BUCKET_CONFIG.map(({ key, label, icon, color }) => (
        <Grid item xs={12} sm={6} xl={3} key={key}>
          <ComplexStatisticsCard
            color={color}
            icon={icon}
            title={pastDueOnly && key === "current" ? PAST_DUE_CURRENT_LABEL : label}
            count={peso(byBucket[key])}
            percentage={{
              color: "text",
              amount: tenantsLabel(tenantsInBucket(byTenant, key)),
              label: "with outstanding balance",
            }}
          />
        </Grid>
      ))}
      {/* Hero card — Past Due > 30 */}
      <Grid item xs={12} sm={6} xl={3}>
        <ComplexStatisticsCard
          color="error"
          icon="report_problem"
          title="Past Due > 30 Days"
          count={peso(byBucket.past_due_over_30)}
          percentage={{
            color: "error",
            amount: `${pastDueShareText}% of AR`,
            label: "overdue beyond 30 days",
          }}
        />
      </Grid>
    </Grid>
  );
}

AgingKPICards.propTypes = {
  byBucket: PropTypes.object,
  byTenant: PropTypes.array,
  pastDueOnly: PropTypes.bool,
};
