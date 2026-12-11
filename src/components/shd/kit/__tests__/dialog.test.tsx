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

it("closes on escape when the dialog is focused", async () => {
  const onOpenChange = vi.fn();
  render(
    <TerminalDialog open onOpenChange={onOpenChange} title="SANDBOX CONTROLS">
      <p>body</p>
    </TerminalDialog>,
  );
  screen.getByRole("dialog").focus();
  await userEvent.keyboard("{Escape}");
  expect(onOpenChange.mock.calls[0]?.[0]).toBe(false);
});

it("renders the subtitle when given", () => {
  render(
    <TerminalDialog open onOpenChange={() => {}} title="X" subtitle="Sector 4 detail">
      <p>body</p>
    </TerminalDialog>,
  );
  expect(screen.getByText("Sector 4 detail")).toBeInTheDocument();
});

it("uses guarded kit-anim motion on the backdrop and the popup", () => {
  render(
    <TerminalDialog open onOpenChange={() => {}} title="X">
      <p>body</p>
    </TerminalDialog>,
  );
  const popup = screen.getByRole("dialog");
  expect(popup.className).toContain("kit-anim-fade-in");
  expect(popup.className).not.toContain("animate-in");
  // Backdrop and popup both carry the guarded fade; no tw-animate classes leak.
  expect(document.querySelectorAll('[class*="kit-anim-fade-in"]').length).toBeGreaterThanOrEqual(2);
  expect(document.body.innerHTML).not.toContain("animate-in");
  expect(document.body.innerHTML).not.toContain("animate-out");
});

it("renders the footer slot when given", () => {
  render(
    <TerminalDialog open onOpenChange={() => {}} title="X" footer={<span>footer</span>}>
      <p>body</p>
    </TerminalDialog>,
  );
  expect(screen.getByText("footer")).toBeInTheDocument();
});
