import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KeycapSheet } from "@/components/command/KeycapSheet";

it("opens the keybind list from the question-mark control", async () => {
  render(<KeycapSheet mapFocused={false} />);
  await userEvent.click(screen.getByRole("button", { name: /keyboard shortcuts/i }));
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByText("KEYBINDS")).toBeInTheDocument();
  expect(screen.getByText("HOLD CLOCK")).toBeInTheDocument();
  expect(screen.getByText("STEP DAY")).toBeInTheDocument();
});
