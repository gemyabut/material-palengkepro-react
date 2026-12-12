// W-41 (BUG-205): the chart's first bar says what it holds when "Past due only" is on (N: tests new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import AgingBarChart from "./AgingBarChart";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the mock is a plain function that shows the labels it was given.
/* eslint-disable react/prop-types */
jest.mock("examples/Charts/BarCharts/VerticalBarChart", () => ({ chart }) => (
  <div data-testid="labels">{chart.labels.join("|")}</div>
));
/* eslint-enable react/prop-types */

const BUCKET = { current: "1", d31_60: "2", d61_90: "3", d90_plus: "4" };

function labels(pastDueOnly) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(<AgingBarChart byBucket={BUCKET} pastDueOnly={pastDueOnly} />));
  const text = host.textContent;
  act(() => root.unmount());
  host.remove();
  return text;
}

describe("AgingBarChart labels", () => {
  it("shows 'Current' with Past due only off", () => {
    expect(labels(false)).toBe("Current|31–60 Days|61–90 Days|90+ Days");
  });

  it("shows '1–30 Days Past Due' with Past due only on", () => {
    expect(labels(true)).toBe("1–30 Days Past Due|31–60 Days|61–90 Days|90+ Days");
  });
});
