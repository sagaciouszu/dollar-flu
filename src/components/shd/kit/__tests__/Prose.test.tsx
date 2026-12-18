import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Prose } from "@/components/shd/kit/Prose";

it("renders one paragraph per blank-line break", () => {
  const { container } = render(<Prose text={"First line.\n\nSecond line."} />);
  expect(screen.getByText("First line.")).toBeInTheDocument();
  expect(screen.getByText("Second line.")).toBeInTheDocument();
  expect(container.querySelectorAll("p")).toHaveLength(2);
});

it("styles a thought, a written excerpt and emphasis", () => {
  const { container } = render(
    <Prose text={"*she reads the note*\n\n`corridors sealed`\n\nget us **all** killed"} />,
  );
  expect(container.querySelector('[data-mark="thought"]')?.textContent).toBe("she reads the note");
  expect(container.querySelector('[data-mark="written"]')?.textContent).toBe("corridors sealed");
  expect(container.querySelector('[data-mark="strong"]')?.textContent).toBe("all");
});

it("adds no wrapper to a plain paragraph", () => {
  const { container } = render(<Prose text="One thought." />);
  expect(container.querySelector("span")).toBeNull();
});

it("keeps a single paragraph single", () => {
  const { container } = render(<Prose text="One thought." />);
  expect(container.querySelectorAll("p")).toHaveLength(1);
});
