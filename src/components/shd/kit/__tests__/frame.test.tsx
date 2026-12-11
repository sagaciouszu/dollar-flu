import { render, screen } from "@testing-library/react";
import { Frame } from "../Frame";
import { SectionHeader } from "../SectionHeader";
import { StatusTag } from "../StatusTag";

it("renders a bracketed frame with a section header", () => {
  render(
    <Frame title="SITUATION" meta="WORLD">
      <SectionHeader title="Event log" meta="18" />
    </Frame>,
  );
  expect(screen.getByText("SITUATION")).toBeInTheDocument();
  expect(screen.getByText("Event log")).toBeInTheDocument();
  expect(screen.getByText("18")).toBeInTheDocument();
});

it("hides decorative header icons from assistive tech", () => {
  render(<SectionHeader icon={<svg data-testid="icon" />} title="Intel" />);
  expect(screen.getByTestId("icon")).toHaveAttribute("aria-hidden", "true");
});

it("renders status as glyph plus word", () => {
  render(<StatusTag status="alert">Over capacity</StatusTag>);
  expect(screen.getByText("Over capacity")).toBeInTheDocument();
  expect(screen.getByText("Over capacity").closest("[data-status]")).toHaveAttribute(
    "data-status",
    "alert",
  );
});
