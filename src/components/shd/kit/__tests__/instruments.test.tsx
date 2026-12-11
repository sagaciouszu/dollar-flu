import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import * as kit from "@/components/shd/kit";
import { GraphFrame } from "../GraphFrame";
import { MapInstrument } from "../MapInstrument";

it("frames a chart with a title and meta", () => {
  render(
    <GraphFrame title="EPIDEMIC CURVE" meta="DAY 042">
      <div data-testid="plot" />
    </GraphFrame>,
  );
  expect(screen.getByText("EPIDEMIC CURVE")).toBeInTheDocument();
  expect(screen.getByText("DAY 042")).toBeInTheDocument();
  expect(screen.getByTestId("plot")).toBeInTheDocument();
});

it("draws the hard frame with corner brackets and renders actions", () => {
  const { container } = render(
    <GraphFrame title="EPIDEMIC CURVE" actions={<button type="button">CSV</button>}>
      <div data-testid="plot" />
    </GraphFrame>,
  );
  expect(container.querySelectorAll(".shd-corner")).toHaveLength(4);
  expect(screen.getByRole("button", { name: "CSV" })).toBeInTheDocument();
  // The plot sits inside the frame, after the title row.
  const frame = screen.getByText("EPIDEMIC CURVE").closest("section");
  expect(frame).not.toBeNull();
  expect(frame?.contains(screen.getByTestId("plot"))).toBe(true);
});

it("collapses the map instrument to one line by default", () => {
  render(
    <MapInstrument title="LEGEND" summary="4 encodings">
      <span>rows</span>
    </MapInstrument>,
  );
  expect(screen.getByText("4 encodings")).toBeInTheDocument();
  expect(screen.getByText("LEGEND")).toBeInTheDocument();
  expect(screen.queryByText("rows")).toBeNull();
});

it("opens and closes the map instrument from its summary line", async () => {
  const user = userEvent.setup();
  const { container } = render(
    <MapInstrument title="LEGEND" summary="4 encodings">
      <span>rows</span>
    </MapInstrument>,
  );
  const trigger = screen.getByRole("button", { name: /LEGEND/ });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(container.querySelector("[data-open]")).toBeNull();

  await user.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("rows")).toBeInTheDocument();
  expect(container.querySelector("[data-open]")).not.toBeNull();

  await user.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("rows")).toBeNull();
});

it("shows the map instrument children when defaultOpen is set", () => {
  render(
    <MapInstrument title="LEGEND" summary="4 encodings" defaultOpen>
      <span>rows</span>
    </MapInstrument>,
  );
  expect(screen.getByText("rows")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /LEGEND/ })).toHaveAttribute("aria-expanded", "true");
});

it("renders the map instrument on one line with summary omitted", () => {
  render(
    <MapInstrument title="LEGEND">
      <span>rows</span>
    </MapInstrument>,
  );
  expect(screen.getByText("LEGEND")).toBeInTheDocument();
  expect(screen.queryByText("rows")).toBeNull();
});

it("rotates the chevron via group-data-open on the collapsible root", async () => {
  const user = userEvent.setup();
  render(
    <MapInstrument title="LEGEND" summary="4 encodings">
      <span>rows</span>
    </MapInstrument>,
  );
  const trigger = screen.getByRole("button", { name: /LEGEND/ });
  const chevron = trigger.querySelector("svg");
  expect(chevron).not.toBeNull();
  // Base UI puts data-open on Collapsible.Root (not the Trigger, which only
  // gets data-panel-open), so the .group ancestor must be the Root for
  // Tailwind's group-data-open:rotate-180 selector to ever match.
  const root = trigger.parentElement;
  expect(root).toHaveClass("group");
  expect(trigger).not.toHaveClass("group");
  expect(chevron).toHaveClass("group-data-open:rotate-180");
  expect(root).not.toHaveAttribute("data-open");
  expect(chevron?.closest(".group[data-open]")).toBeNull();

  await user.click(trigger);
  expect(root).toHaveAttribute("data-open");
  expect(chevron?.closest(".group[data-open]")).toBe(root);
});

it("exports both instruments and their prop types from the kit barrel", () => {
  expect(kit.GraphFrame).toBe(GraphFrame);
  expect(kit.MapInstrument).toBe(MapInstrument);
});
