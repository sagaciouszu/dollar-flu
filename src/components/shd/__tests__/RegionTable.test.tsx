import { fireEvent, render, within } from "@testing-library/react";
import type { RegionRow } from "@/lib/regions";
import { RegionTable } from "../RegionTable";

const rows: RegionRow[] = [
  {
    id: "US-NY-NYC-MN",
    name: "Manhattan",
    population: 1_000,
    active: 10,
    rt: 1.2,
    hospitalized: 1,
    capacity: 2,
    hospitalLoad: 0.5,
    deaths: 0,
    immunePct: 0,
  },
  {
    id: "US-NY-NYC-BK",
    name: "Brooklyn",
    population: 2_000,
    active: 50,
    rt: 0.9,
    hospitalized: 2,
    capacity: 2,
    hospitalLoad: 1.1,
    deaths: 0,
    immunePct: 0,
  },
];

it("lists the regions sorted by active cases", () => {
  const { getAllByRole, getByText } = render(
    <RegionTable rows={rows} selected={null} onSelect={() => {}} />,
  );
  getByText("Manhattan");
  const firstCell = () => getAllByRole("cell")[0].textContent;
  expect(firstCell()).toBe("Brooklyn");

  // Active is sorted descending first; clicking its header button flips it.
  fireEvent.click(within(getAllByRole("columnheader")[1]).getByRole("button"));
  expect(firstCell()).toBe("Manhattan");
});

it("selects a row on click", () => {
  let picked = "";
  const { getByText } = render(
    <RegionTable
      rows={rows}
      selected={null}
      onSelect={(id) => {
        picked = id;
      }}
    />,
  );
  fireEvent.click(getByText("Brooklyn"));
  expect(picked).toBe("US-NY-NYC-BK");
});

it("marks the selected row", () => {
  const { getAllByRole } = render(
    <RegionTable rows={rows} selected="US-NY-NYC-MN" onSelect={() => {}} />,
  );
  const selected = getAllByRole("row").filter((row) => row.getAttribute("aria-current"));
  expect(selected.length).toBe(1);
});

it("shows the active delta when given one", () => {
  const { getByText } = render(
    <RegionTable
      rows={rows}
      selected={null}
      onSelect={() => {}}
      activeDelta={new Map([["US-NY-NYC-BK", 5]])}
    />,
  );
  expect(getByText("▲", { exact: false })).toBeTruthy();
});
