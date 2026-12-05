// BUG-184 (Heart MDU-060): every tenant-portal password field has a show/hide (eye) toggle.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import TenantLogin from "./login";
import TenantChangePassword from "./change-password";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the mocks are plain functions delegating to an object the tests fill in.
let mockApi;
jest.mock("api/tenantPortal", () => ({
  tenantPortalApi: {
    login: (...a) => mockApi.login(...a),
    changePassword: (...a) => mockApi.changePassword(...a),
    marketAdminContact: () => Promise.resolve({ contact: null }),
  },
}));
let mockToken = null;
jest.mock("utils/tenantPortalAuth", () => ({
  // Only what these screens need is replaced; everything else stays real, so this test keeps working when
  // other branches add exports to the module (e.g. the login notice helpers).
  ...jest.requireActual("utils/tenantPortalAuth"),
  getTenantToken: () => mockToken,
  getTenantSession: () => ({ tenantName: "JALILA DIMA" }),
  setTenantSession: () => {},
  clearTenantSession: () => {},
}));

const roots = [];
async function render(Page, token) {
  mockToken = token;
  mockApi = {
    login: jest.fn(() => Promise.resolve({ must_change_password: false })),
    changePassword: jest.fn(() => Promise.resolve({})),
  };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Page />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach((r) => r.unmount());
  });
  document.body.innerHTML = "";
});

const click = async (el) => {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};
const toggles = (host) => [...host.querySelectorAll('button[aria-label$="password"]')];
function setValue(input, value) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("tenant sign-in", () => {
  it("has one eye toggle: hidden at first, shows and hides the text, label follows", async () => {
    const host = await render(TenantLogin, null);
    const pw = host.querySelector('input[autocomplete="current-password"]');
    expect(pw.type).toBe("password");
    expect(toggles(host)).toHaveLength(1);
    expect(toggles(host)[0].getAttribute("aria-label")).toBe("Show password");
    await click(toggles(host)[0]);
    expect(pw.type).toBe("text");
    expect(toggles(host)[0].getAttribute("aria-label")).toBe("Hide password");
    await click(toggles(host)[0]);
    expect(pw.type).toBe("password");
    expect(toggles(host)[0].getAttribute("aria-label")).toBe("Show password");
  });

  it("the toggle is a non-submit button and the form still submits the same values", async () => {
    const host = await render(TenantLogin, null);
    expect(toggles(host)[0].getAttribute("type")).toBe("button");
    const [id] = host.querySelectorAll("input");
    setValue(id, " TEN-0001 ");
    setValue(host.querySelector('input[autocomplete="current-password"]'), "Secret-123");
    await click(toggles(host)[0]); // showing the password must not submit
    expect(mockApi.login).not.toHaveBeenCalled();
    await act(async () => {
      host
        .querySelector("form")
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mockApi.login).toHaveBeenCalledWith("TEN-0001", "Secret-123");
  });
});

describe("Set a New Password", () => {
  const fields = (host) => [...host.querySelectorAll("form input")];

  it("has three independent eye toggles, one per field", async () => {
    const host = await render(TenantChangePassword, "tok");
    const inputs = fields(host);
    expect(inputs).toHaveLength(3);
    expect(inputs.every((i) => i.type === "password")).toBe(true);
    expect(toggles(host)).toHaveLength(3);
    for (let n = 0; n < 3; n += 1) {
      await click(toggles(host)[n]);
      expect(fields(host).map((i) => i.type)).toEqual(
        [0, 1, 2].map((k) => (k === n ? "text" : "password"))
      );
      expect(toggles(host)[n].getAttribute("aria-label")).toBe("Hide password");
      await click(toggles(host)[n]);
      expect(fields(host).every((i) => i.type === "password")).toBe(true);
      expect(toggles(host)[n].getAttribute("aria-label")).toBe("Show password");
    }
  });

  it("still submits the same values and the toggle does not submit", async () => {
    const host = await render(TenantChangePassword, "tok");
    const [a, b, c] = fields(host);
    setValue(a, "Temp-pass-1");
    setValue(b, "New-pass-123");
    setValue(c, "New-pass-123");
    await click(toggles(host)[1]);
    expect(mockApi.changePassword).not.toHaveBeenCalled();
    await act(async () => {
      host
        .querySelector("form")
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mockApi.changePassword).toHaveBeenCalledWith(
      "Temp-pass-1",
      "New-pass-123",
      "New-pass-123"
    );
  });

  it("still rejects a mismatch with the same message", async () => {
    const host = await render(TenantChangePassword, "tok");
    const [a, b, c] = fields(host);
    setValue(a, "Temp-pass-1");
    setValue(b, "New-pass-123");
    setValue(c, "Different-1234");
    await act(async () => {
      host
        .querySelector("form")
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain("New password and confirmation do not match.");
    expect(mockApi.changePassword).not.toHaveBeenCalled();
  });
});
