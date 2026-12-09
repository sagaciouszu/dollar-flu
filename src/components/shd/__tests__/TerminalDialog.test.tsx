import { render } from "@testing-library/react";
import { TerminalDialog } from "../TerminalDialog";

it("renders its title and body when open", () => {
  const { getByText } = render(
    <TerminalDialog open onOpenChange={() => {}} title="Sandbox Controls" subtitle="parameters">
      <p>body</p>
    </TerminalDialog>,
  );
  getByText("Sandbox Controls");
  getByText("body");
});

it("renders nothing when closed", () => {
  const { queryByText } = render(
    <TerminalDialog open={false} onOpenChange={() => {}} title="Sandbox Controls">
      <p>body</p>
    </TerminalDialog>,
  );
  expect(queryByText("body")).toBeNull();
});
