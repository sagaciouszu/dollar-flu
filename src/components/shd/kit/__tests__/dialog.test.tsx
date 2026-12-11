import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { TerminalDialog } from "@/components/shd/kit";

it("opens with a terminal header and closes from its close control", async () => {
  const onOpenChange = vi.fn();
  render(
    <TerminalDialog open onOpenChange={onOpenChange} title="SANDBOX CONTROLS">
      <p>body</p>
    </TerminalDialog>,
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByText("SANDBOX CONTROLS")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  // Base UI passes (open, eventDetails); assert the open flag itself.
  expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
});

it("renders the footer slot when given", () => {
  render(
    <TerminalDialog open onOpenChange={() => {}} title="X" footer={<span>footer</span>}>
      <p>body</p>
    </TerminalDialog>,
  );
  expect(screen.getByText("footer")).toBeInTheDocument();
});
