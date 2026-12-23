import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AboutDialog } from "@/components/sandbox/AboutDialog";

it("opens on the model and keeps the credits on their own page", async () => {
  render(<AboutDialog open onOpenChange={() => {}} />);
  expect(screen.getByText(/what we extrapolate/i)).toBeInTheDocument();
  expect(screen.queryByText(/unaffiliated fan work/i)).toBeNull();
  await userEvent.click(screen.getByRole("tab", { name: /attribution/i }));
  expect(screen.getByText(/unaffiliated fan work/i)).toBeInTheDocument();
  expect(screen.getByText(/pixijs/i)).toBeInTheDocument();
  expect(screen.queryByText(/what we extrapolate/i)).toBeNull();
  await userEvent.click(screen.getByRole("tab", { name: /the model/i }));
  expect(screen.getByText(/what we extrapolate/i)).toBeInTheDocument();
});

it("states the model's counts and limits as the code has them", () => {
  render(<AboutDialog open onOpenChange={() => {}} />);
  expect(screen.getByText(/50\s+states and DC/i)).toBeInTheDocument();
  expect(screen.queryByText(/51 states/i)).toBeNull();
  expect(screen.getByText(/the banknote route is a fixed seed/i)).toBeInTheDocument();
});
