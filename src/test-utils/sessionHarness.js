// Shared helpers for the BUG-177/178 session tests. Not a test file.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import instance from "api/axios";

const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "");
export const jwt = (payload) => `${b64({ alg: "none" })}.${b64(payload)}.sig`;
export const validToken = (role = "market_administrator") =>
  jwt({ role, exp: Math.floor(Date.now() / 1000) + 3600 });
export const expiredToken = (role = "market_administrator") => jwt({ role, exp: 1 });

const roots = [];

export async function mount(ui, path = "/") {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[typeof path === "string" ? path : path]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>{ui}</ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

export async function unmountAll() {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
}

// Browser-ish defaults every test starts from: empty storages, a stub location, the axios client
// answering 200 {} (tests that need a 401 install their own adapter), and jsdom's missing scrollingElement.
export function installBrowser() {
  Object.defineProperty(document, "scrollingElement", {
    value: document.documentElement,
    configurable: true,
  });
  delete instance.defaults.headers.common.Authorization;
  const calls = [];
  instance.defaults.adapter = (config) => {
    calls.push(config.url);
    return Promise.resolve({ data: {}, status: 200, statusText: "OK", headers: {}, config });
  };
  localStorage.clear();
  sessionStorage.clear();
  delete window.location;
  window.location = {
    protocol: "http:",
    hostname: "localhost",
    pathname: "/",
    search: "",
    reload: jest.fn(),
    set href(v) {}, // eslint-disable-line
    get href() {
      return "http://localhost/";
    },
  };
  return calls; // URLs the axios client was asked for
}
