import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KeycapSheet } from "@/components/command/KeycapSheet";
import { useSandbox } from "@/store/sandbox";

it("opens the keybind list from the question-mark control", async () => {
  render(<KeycapSheet mapFocused={false} />);
  await userEvent.click(screen.getByRole("button", { name: /keyboard shortcuts/i }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByText("KEYBINDS")).toBeInTheDocument();
  expect(screen.getByText("ADVANCE")).toBeInTheDocument();
  expect(screen.getByText("SPEED")).toBeInTheDocument();
});

it("returns focus to the trigger when the sheet closes", async () => {
  useSandbox.getState().setKeycapSheetOpen(false);
  render(<KeycapSheet mapFocused={false} />);
  const trigger = screen.getByRole("button", { name: /keyboard shortcuts/i });
  await userEvent.click(trigger);
  await screen.findByRole("dialog");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(trigger).toHaveFocus());
});
