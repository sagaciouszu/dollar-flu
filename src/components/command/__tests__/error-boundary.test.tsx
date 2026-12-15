import { render, screen } from "@testing-library/react";
import { CommandErrorBoundary } from "@/components/command/CommandErrorBoundary";

function Faulty(): never {
  throw new Error("engine offline");
}

it("renders the SHD fault readout instead of a blank page", () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  render(
    <CommandErrorBoundary>
      <Faulty />
    </CommandErrorBoundary>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(/SIGNAL LOST/i);
  expect(screen.getByRole("alert")).toHaveTextContent(/fault code UI-01/i);
  expect(screen.getByRole("alert")).not.toHaveTextContent(/engine offline/i);
  expect(screen.getByRole("button", { name: /reload terminal/i })).toBeInTheDocument();
  spy.mockRestore();
});
