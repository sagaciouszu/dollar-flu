import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Prose } from "@/components/shd/kit/Prose";

it("renders one paragraph per blank-line break", () => {
  const { container } = render(<Prose text={"First line.\n\nSecond line."} />);
  expect(screen.getByText("First line.")).toBeInTheDocument();
  expect(screen.getByText("Second line.")).toBeInTheDocument();
  expect(container.querySelectorAll("p")).toHaveLength(2);
});

it("keeps a single paragraph single", () => {
  const { container } = render(<Prose text="One thought." />);
  expect(container.querySelectorAll("p")).toHaveLength(1);
});
