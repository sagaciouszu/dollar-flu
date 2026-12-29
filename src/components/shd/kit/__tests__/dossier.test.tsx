import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import * as kit from "@/components/shd/kit";
import { ActionRow } from "../ActionRow";
import { Dossier } from "../Dossier";
import { SegmentedMeter } from "../SegmentedMeter";
import { StatLine } from "../StatLine";

it("tells the dossier states by an opacity ladder and one accent, never colour alone", () => {
  const { container, rerender } = render(
    <Dossier title="BANK RUN" state="active">
      <p>Body.</p>
    </Dossier>,
  );
  const active = container.querySelector("section");
  expect(active).toHaveAttribute("data-state", "active");
  expect(active?.className).toContain("border-l-2");
  expect(active?.className).toContain("border-primary");
  expect(screen.getByText("Active")).toBeInTheDocument();
  rerender(
    <Dossier title="BANK RUN" state="inactive">
      <p>Body.</p>
    </Dossier>,
  );
  const inactive = container.querySelector("section");
  expect(inactive).toHaveAttribute("data-state", "inactive");
  expect(inactive?.className).toContain("opacity-50");
  expect(screen.getByText("Inactive")).toBeInTheDocument();
  rerender(
    <Dossier title="BANK RUN">
      <p>Body.</p>
    </Dossier>,
  );
  const normal = container.querySelector("section");
  expect(normal?.getAttribute("data-state")).toBeNull();
  expect(normal?.className).not.toContain("opacity-50");
});

it("uses the dossier stack", () => {
  render(
    <Dossier title="BANK RUN" meta="NYC / MANHATTAN / T031" attribution="City Emergency" level="LEVEL 2">
      <p>body</p>
    </Dossier>,
  );
  expect(screen.getByRole("heading", { name: "BANK RUN" })).toBeInTheDocument();
  expect(screen.getByText("NYC / MANHATTAN / T031")).toBeInTheDocument();
  expect(screen.getByText("City Emergency")).toBeInTheDocument();
  expect(screen.getByText("LEVEL 2")).toBeInTheDocument();
  expect(screen.getByText("body")).toBeInTheDocument();
});

it("wraps a long title instead of overflowing", () => {
  render(
    <Dossier title={"BANK RUN ".repeat(20)}>
      <p>x</p>
    </Dossier>,
  );
  expect(screen.getByRole("heading").className).toContain("break-words");
});

it("renders the dossier action row in the stack", () => {
  render(
    <Dossier
      title="BANK RUN"
      actions={<ActionRow actions={[{ id: "a", label: "Bank holiday", onSelect: () => {} }]} />}
    >
      <p>body</p>
    </Dossier>,
  );
  expect(screen.getByRole("button", { name: "Bank holiday" })).toBeInTheDocument();
});

it("renders meters as segments", () => {
  const { container } = render(<SegmentedMeter value={0.6} segments={10} />);
  expect(container.querySelectorAll("[data-segment]")).toHaveLength(10);
  expect(container.querySelectorAll("[data-filled]")).toHaveLength(6);
});

it("clamps meter values and rounds the fill", () => {
  const over = render(<SegmentedMeter value={1.4} segments={5} />);
  expect(over.container.querySelectorAll("[data-filled]")).toHaveLength(5);
  over.unmount();
  const under = render(<SegmentedMeter value={-0.2} segments={5} />);
  expect(under.container.querySelectorAll("[data-filled]")).toHaveLength(0);
});

it("exposes meter tone and value as data attributes", () => {
  const { container } = render(<SegmentedMeter value={0.5} tone="danger" />);
  const meter = container.querySelector("[data-tone='danger']");
  expect(meter).not.toBeNull();
  expect(meter?.querySelector("[data-filled]")?.className).toContain("bg-destructive");
});

it("renders a stat line with tabular numerals, unit and meter", () => {
  const { container } = render(
    <StatLine label="Active" value="42" unit="%" meter={0.4} tone="warning" />,
  );
  expect(screen.getByText("Active")).toBeInTheDocument();
  expect(screen.getByText("42%")).toBeInTheDocument();
  expect(screen.getByText("42%")).toHaveClass("tabular-nums");
  expect(container.querySelectorAll("[data-segment]")).toHaveLength(10);
  expect(container.querySelectorAll("[data-filled]")).toHaveLength(4);
});

it("disables unavailable actions", () => {
  render(
    <ActionRow
      actions={[{ id: "a", label: "Bank holiday", disabled: true, onSelect: () => {} }]}
    />,
  );
  const button = screen.getByRole("button", { name: "Bank holiday" });
  expect(button).toBeDisabled();
  expect(button.className).toContain("disabled:opacity-50");
  expect(button.className).toContain("text-primary");
});

it("calls onSelect for an enabled action and not for a disabled one", async () => {
  const onSelect = vi.fn();
  render(
    <ActionRow
      actions={[
        { id: "open", label: "Open dossier", onSelect },
        { id: "closed", label: "Sealed", disabled: true, onSelect },
      ]}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Open dossier" }));
  expect(onSelect).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole("button", { name: "Sealed" }));
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("exports the dossier primitives and prop types from the barrel", () => {
  expect(kit.Dossier).toBeDefined();
  expect(kit.StatLine).toBeDefined();
  expect(kit.SegmentedMeter).toBeDefined();
  expect(kit.ActionRow).toBeDefined();
});
