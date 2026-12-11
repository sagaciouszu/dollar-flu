import { render, screen } from "@testing-library/react";
import * as kit from "@/components/shd/kit";
import { BracketButton } from "../BracketButton";
import { Keycap, KeycapBar } from "../Keycap";

it("renders a bordered mono keycap", () => {
  render(<Keycap>SPACE</Keycap>);
  const key = screen.getByText("SPACE");
  expect(key.tagName).toBe("KBD");
  expect(key).toHaveClass("border");
  expect(key).toHaveClass("font-data");
});

it("renders a keycap with its label", () => {
  render(<Keycap label="Play / pause">SPACE</Keycap>);
  expect(screen.getByText("SPACE")).toBeInTheDocument();
  expect(screen.getByText("Play / pause")).toBeInTheDocument();
});

it("renders every key with its label", () => {
  render(
    <KeycapBar
      items={[
        { key: "SPACE", label: "Play / pause" },
        { key: "ESC", label: "Clear" },
      ]}
    />,
  );
  expect(screen.getByText("SPACE")).toBeInTheDocument();
  expect(screen.getByText("Play / pause")).toBeInTheDocument();
  expect(screen.getByText("ESC")).toBeInTheDocument();
  expect(screen.getByText("Clear")).toBeInTheDocument();
});

it("renders the trailing slot in the keycap bar", () => {
  render(<KeycapBar items={[{ key: "ESC", label: "Clear" }]} trailing={<span>v0.3.0</span>} />);
  expect(screen.getByText("v0.3.0")).toBeInTheDocument();
});

it("keeps the solid variant as the only filled button", () => {
  render(<BracketButton variant="solid">Play</BracketButton>);
  expect(screen.getByRole("button", { name: "Play" })).toHaveClass("bg-primary");
});

it("does not fill the ghost or bracket variants", () => {
  render(<BracketButton variant="ghost">Ghost</BracketButton>);
  render(<BracketButton variant="bracket">Bracket</BracketButton>);
  expect(screen.getByRole("button", { name: "Ghost" })).not.toHaveClass("bg-primary");
  expect(screen.getByRole("button", { name: "Bracket" })).not.toHaveClass("bg-primary");
  expect(screen.getByRole("button", { name: "Bracket" })).toHaveClass("shd-bracket");
});

it("exposes variant and size as data attributes and forwards button props", () => {
  render(
    <BracketButton variant="solid" size="sm" disabled className="extra-class" data-testid="play">
      Play
    </BracketButton>,
  );
  const button = screen.getByRole("button", { name: "Play" });
  expect(button).toHaveAttribute("data-variant", "solid");
  expect(button).toHaveAttribute("data-size", "sm");
  expect(button).toBeDisabled();
  expect(button).toHaveClass("extra-class");
});

it("exports the whole kit from the barrel", () => {
  expect(kit.Keycap).toBeDefined();
  expect(kit.KeycapBar).toBeDefined();
  expect(kit.BracketButton).toBeDefined();
  expect(kit.Frame).toBeDefined();
  expect(kit.SectionHeader).toBeDefined();
  expect(kit.StatusTag).toBeDefined();
});
