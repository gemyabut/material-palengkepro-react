import React from "react";
import PropTypes from "prop-types";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";
import MDTypography from "components/MDTypography";

// BUG-181 (D181-1): a role with no Dashboard branch of its own gets a plain welcome with links to the screens its
// sidebar already shows. No figures, no new access.
export const ROLES_WITH_OWN_DASHBOARD = [
  "admin",
  "executive",
  "market_manager",
  "finance_head",
  "collector",
  "cashier",
  "tenant",
  "guest",
];

// The sidebar entries this role sees (the same rule the Sidenav uses), without the Dashboard itself.
export function sidebarLinksForRole(routes, role) {
  return (routes || [])
    .filter(
      (r) =>
        r.type === "collapse" &&
        r.sidenavGroup !== undefined &&
        r.route !== "/dashboard" &&
        (!r.allowedRoles || r.allowedRoles.includes(role))
    )
    .map((r) => ({ name: r.name, route: r.route }));
}

export default function RoleWelcome({ name, links, onOpen }) {
  return (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Card>
          <CardContent>
            <MDTypography variant="h5" gutterBottom>
              {name ? `Welcome, ${name}` : "Welcome"}
            </MDTypography>
            {links.length > 0 && (
              <MDTypography variant="body2" color="secondary" gutterBottom>
                Open a screen:
              </MDTypography>
            )}
            <Grid container spacing={1}>
              {links.map((l) => (
                <Grid item key={l.route}>
                  <Button variant="outlined" size="small" onClick={() => onOpen(l.route)}>
                    {l.name}
                  </Button>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
}

RoleWelcome.propTypes = {
  name: PropTypes.string,
  links: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string, route: PropTypes.string })),
  onOpen: PropTypes.func.isRequired,
};
RoleWelcome.defaultProps = { name: "", links: [] };
