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

it("truncates long frame and section titles and meta instead of overflowing", () => {
  render(
    <Frame title="SITUATION" meta="WORLD">
      <SectionHeader title="Event log" meta="18" />
    </Frame>,
  );
  const frameTitle = screen.getByText("SITUATION");
  expect(frameTitle.className).toContain("min-w-0");
  expect(frameTitle.className).toContain("truncate");
  expect(frameTitle.className).not.toContain("shrink-0");
  const frameMeta = screen.getByText("WORLD");
  expect(frameMeta.className).toContain("min-w-0");
  expect(frameMeta.className).toContain("truncate");
  expect(frameMeta.className).not.toContain("shrink-0");
  const sectionTitle = screen.getByRole("heading", { name: "Event log" });
  expect(sectionTitle.className).toContain("min-w-0");
  expect(sectionTitle.className).toContain("truncate");
  expect(sectionTitle.className).not.toContain("shrink-0");
  const sectionMeta = screen.getByText("18");
  expect(sectionMeta.className).toContain("min-w-0");
  expect(sectionMeta.className).toContain("truncate");
  expect(sectionMeta.className).not.toContain("shrink-0");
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
