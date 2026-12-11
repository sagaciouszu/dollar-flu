import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import * as kit from "@/components/shd/kit";
import { FeedFilter } from "../FeedFilter";
import { TransmissionFeed } from "../TransmissionFeed";

it("renders filters as text tabs with counts", () => {
  render(<FeedFilter counts={{ all: 18, alerts: 5, info: 13 }} value="all" onChange={() => {}} />);
  expect(screen.getByRole("tab", { name: /all 18/i })).toHaveAttribute("data-active");
});

it("renders the feed with a day stamp and severity rail", () => {
  render(
    <TransmissionFeed
      entries={[
        {
          key: "a",
          day: 42,
          severity: "warning",
          title: "Hospital load rising",
          body: "Beds above 80%.",
          level: 2,
          kind: "event",
        },
      ]}
    />,
  );
  expect(screen.getByText("T042")).toBeInTheDocument();
  expect(screen.getByText("Hospital load rising")).toBeInTheDocument();
});

it("shows an empty state with an action", () => {
  render(<TransmissionFeed entries={[]} emptyAction={<button type="button">Step a day</button>} />);
  expect(screen.getByRole("button", { name: "Step a day" })).toBeInTheDocument();
});

it("stays cheap with 200 entries and marks only the newest", () => {
  const entries = Array.from({ length: 200 }, (_, i) => ({
    key: `e${i}`,
    day: i,
    severity: "info" as const,
    title: `Entry ${i}`,
    body: "x",
    level: 0 as const,
    kind: "event" as const,
  }));
  render(<TransmissionFeed entries={entries} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(200);
  expect(document.querySelectorAll("[data-fresh]")).toHaveLength(1);
});

it("calls onChange when a filter tab is activated", async () => {
  const onChange = vi.fn();
  render(<FeedFilter counts={{ all: 18, alerts: 5, info: 13 }} value="all" onChange={onChange} />);
  await userEvent.click(screen.getByRole("tab", { name: /alerts 5/i }));
  expect(onChange).toHaveBeenCalledWith("alerts");
});

it("marks only the newest row fresh with the flicker class, without animating the rest", () => {
  render(
    <TransmissionFeed
      entries={[
        {
          key: "new",
          day: 7,
          severity: "danger",
          title: "Newest",
          body: "Fresh entry.",
          level: 1,
          kind: "event",
        },
        {
          key: "old",
          day: 6,
          severity: "info",
          title: "Older",
          body: "Earlier entry.",
          level: 0,
          kind: "directive",
        },
      ]}
    />,
  );
  const rows = screen.getAllByRole("listitem");
  expect(rows[0]).toHaveAttribute("data-fresh");
  expect(rows[0].className).toContain("kit-anim-flicker");
  expect(rows[1]).not.toHaveAttribute("data-fresh");
  expect(rows[1].className).not.toContain("kit-anim-");
  expect(rows[0]).toHaveAttribute("data-severity", "danger");
  expect(rows[1]).toHaveAttribute("data-kind", "directive");
  expect(rows[1]).toHaveAttribute("data-level", "0");
});

it("opens an entry from its title when onOpen is given", async () => {
  const onOpen = vi.fn();
  render(
    <TransmissionFeed
      onOpen={onOpen}
      entries={[
        {
          key: "a",
          day: 42,
          severity: "success",
          title: "Contained",
          body: "Localised.",
          level: 2,
          kind: "event",
        },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: /contained/i }));
  expect(onOpen).toHaveBeenCalledWith("a");
});

it("exports the feed primitives and prop types from the barrel", () => {
  expect(kit.FeedFilter).toBeDefined();
  expect(kit.TransmissionFeed).toBeDefined();
});
