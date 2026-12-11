import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import * as kit from "@/components/shd/kit";
import { ChoiceControl } from "../ChoiceControl";
import { SegmentedBool } from "../SegmentedBool";
import { SettingRow } from "../SettingRow";
import { TickSlider } from "../TickSlider";

it("renders a settings row with label left and control right", () => {
  render(
    <SettingRow label="Trust">
      <span>0.5</span>
    </SettingRow>,
  );
  expect(screen.getByText("Trust")).toBeInTheDocument();
  expect(screen.getByText("0.5")).toBeInTheDocument();
});

it("renders the row label before the control on a hairline", () => {
  const { container } = render(
    <SettingRow label="Trust" hint="Adherence driver">
      <span>0.5</span>
    </SettingRow>,
  );
  const row = container.firstElementChild;
  expect(row?.className).toContain("border-b");
  expect(screen.getByText("Adherence driver")).toBeInTheDocument();
  // Label sits left of the control in DOM order.
  expect(row?.textContent?.indexOf("Trust")).toBeLessThan(row?.textContent?.indexOf("0.5") ?? -1);
});

it("dims a disabled settings row by opacity only", () => {
  const { container } = render(
    <SettingRow label="Trust" disabled>
      <span>0.5</span>
    </SettingRow>,
  );
  const row = container.firstElementChild;
  expect(row).toHaveAttribute("data-disabled");
  expect(row?.className).toContain("opacity-50");
});

it("segments a boolean into two words", () => {
  render(<SegmentedBool value={true} onChange={() => {}} labels={["On", "Off"]} />);
  expect(screen.getByRole("button", { name: "On" })).toHaveAttribute("data-active");
});

it("marks only the active word and reports presses", async () => {
  const onChange = vi.fn();
  render(<SegmentedBool value={false} onChange={onChange} />);
  const on = screen.getByRole("button", { name: "On" });
  const off = screen.getByRole("button", { name: "Off" });
  expect(off).toHaveAttribute("data-active");
  expect(off).toHaveAttribute("aria-pressed", "true");
  expect(on).not.toHaveAttribute("data-active");
  expect(on).toHaveAttribute("aria-pressed", "false");
  // State is not colour alone: the active word carries a text style cue.
  expect(off.className).toContain("data-active:");

  await userEvent.click(on);
  expect(onChange).toHaveBeenCalledWith(true);
  await userEvent.click(off);
  expect(onChange).toHaveBeenLastCalledWith(false);
});

function ChoiceHarness() {
  const [value, setValue] = useState("standard");
  return (
    <ChoiceControl
      value={value}
      onChange={setValue}
      options={[
        { value: "off", label: "Off - manual only" },
        { value: "standard", label: "Standard ladder" },
        { value: "aggressive", label: "Aggressive ladder" },
      ]}
    />
  );
}

it("renders a choice with the selected label between chevrons", () => {
  const { container } = render(<ChoiceHarness />);
  const trigger = screen.getByRole("combobox");
  expect(trigger).toHaveTextContent("Standard ladder");
  // A chevron on either side of the value.
  expect(container.querySelectorAll("[data-chevron]").length).toBeGreaterThanOrEqual(2);
});

it("changes a choice from the popup", async () => {
  render(<ChoiceHarness />);
  await userEvent.click(screen.getByRole("combobox"));
  const option = await screen.findByRole("option", { name: "Aggressive ladder" });
  await userEvent.click(option);
  expect(screen.getByRole("combobox")).toHaveTextContent("Aggressive ladder");
});

it("commits a slider only at the end", async () => {
  const onCommit = vi.fn();
  render(<TickSlider value={14} min={6} max={30} step={1} onCommit={onCommit} />);
  expect(onCommit).not.toHaveBeenCalled();
});

it("renders a tick slider thumb at the value with a formatted readout", () => {
  const { container } = render(
    <TickSlider
      value={14}
      min={6}
      max={30}
      step={1}
      format={(v) => String(v).padStart(2, "0")}
      onCommit={() => {}}
    />,
  );
  // Base UI exposes the thumb as a native range input: min/max/step are
  // native attributes alongside aria-valuenow.
  const thumb = screen.getByRole("slider");
  expect(thumb).toHaveAttribute("aria-valuenow", "14");
  expect(thumb).toHaveAttribute("min", "6");
  expect(thumb).toHaveAttribute("max", "30");
  expect(screen.getByText("14")).toBeInTheDocument();
  // One tick mark per step across the range (6..30 step 1 = 25 ticks).
  expect(container.querySelectorAll("[data-tick]")).toHaveLength(25);
});

function TickHarness({ onCommit }: { onCommit: (v: number) => void }) {
  const [value, setValue] = useState(14);
  return (
    <TickSlider
      value={value}
      min={6}
      max={30}
      step={1}
      onCommit={(next) => {
        onCommit(next);
        setValue(next);
      }}
    />
  );
}

it("commits only on the committed event, with the stepped value", async () => {
  const user = userEvent.setup();
  const onCommit = vi.fn();
  render(<TickHarness onCommit={onCommit} />);
  expect(onCommit).not.toHaveBeenCalled();
  const thumb = screen.getByRole("slider");
  thumb.focus();
  await user.keyboard("{ArrowRight}");
  // A keyboard step is a committed interaction in Base UI: exactly one
  // commit carrying the stepped value, and the readout follows it.
  expect(onCommit).toHaveBeenCalledTimes(1);
  expect(onCommit).toHaveBeenCalledWith(15);
  expect(thumb).toHaveAttribute("aria-valuenow", "15");
  await user.keyboard("{ArrowRight}");
  expect(onCommit).toHaveBeenLastCalledWith(16);
  expect(thumb).toHaveAttribute("aria-valuenow", "16");
});

it("names the slider input from aria-label", () => {
  render(
    <TickSlider value={14} min={6} max={30} step={1} aria-label="Trust" onCommit={() => {}} />,
  );
  // The focusable range input itself must carry the accessible name, not
  // merely the surrounding group on Slider.Root.
  expect(screen.getByRole("slider", { name: "Trust" })).toBeInTheDocument();
});

it("exports the settings controls and prop types from the barrel", () => {
  expect(kit.SettingRow).toBeDefined();
  expect(kit.ChoiceControl).toBeDefined();
  expect(kit.TickSlider).toBeDefined();
  expect(kit.SegmentedBool).toBeDefined();
});
