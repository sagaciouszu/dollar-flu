import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import * as kit from "@/components/shd/kit";
import { CommandBar } from "../CommandBar";
import { TabStrip } from "../TabStrip";

it("marks exactly one tab selected", () => {
  render(
    <TabStrip
      tabs={[
        { id: "world", label: "World" },
        { id: "us", label: "US" },
      ]}
      value="world"
      onValueChange={() => {}}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  expect(tabs[1]).toHaveAttribute("aria-selected", "false");
});

function Harness() {
  const [value, setValue] = useState("world");
  return (
    <TabStrip
      tabs={[
        { id: "world", label: "World" },
        { id: "us", label: "US" },
      ]}
      value={value}
      onValueChange={setValue}
    />
  );
}

it("moves with the keyboard", async () => {
  render(<Harness />);
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "US" })).toHaveAttribute("aria-selected", "true");
});

it("styles the active tab as a solid block off the data-active attribute", () => {
  render(
    <TabStrip
      tabs={[
        { id: "world", label: "World" },
        { id: "us", label: "US" },
      ]}
      value="world"
      onValueChange={() => {}}
    />,
  );
  const tabs = screen.getAllByRole("tab");
  // State styling rides on Base UI's data-active, never a JS-applied class.
  expect(tabs[0].className).toContain("data-active:bg-primary");
  expect(tabs[0].className).toContain("data-active:text-primary-foreground");
  expect(tabs[0]).toHaveAttribute("data-active");
});

it("renders tab icons and the trailing slot", () => {
  render(
    <TabStrip
      tabs={[{ id: "world", label: "World", icon: <span data-testid="tab-icon" /> }]}
      value="world"
      onValueChange={() => {}}
      trailing={<span>trailing</span>}
    />,
  );
  expect(screen.getByTestId("tab-icon")).toBeInTheDocument();
  expect(screen.getByText("trailing")).toBeInTheDocument();
});

it("lays out the command bar slots", () => {
  render(<CommandBar left={<span>L</span>} center={<span>C</span>} right={<span>R</span>} />);
  expect(screen.getByText("L")).toBeInTheDocument();
  expect(screen.getByText("C")).toBeInTheDocument();
  expect(screen.getByText("R")).toBeInTheDocument();
});

it("exports the shell primitives from the barrel", () => {
  expect(kit.TabStrip).toBeDefined();
  expect(kit.CommandBar).toBeDefined();
});
