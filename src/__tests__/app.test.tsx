import { fireEvent, render, screen } from "@testing-library/react";
import App from "@/App";
import { useSandbox } from "@/store/sandbox";

it("renders the brand", () => {
  render(<App />);
  expect(screen.getByText("Dollar Flu")).toBeInTheDocument();
  expect(screen.getByText(/Outbreak Simulation/)).toBeInTheDocument();
});

it("links the build number to its commit", () => {
  render(<App />);
  const link = screen.getByRole("link", { name: /^v\d+\.\d+\.\d+$/ });
  expect(link).toHaveAttribute("href", expect.stringContaining("/commit/"));
  expect(link.getAttribute("href")).toContain("github.com/sagaciouszu/dollar-flu");
});

it("holds the clock with Space and resumes on the next press", () => {
  useSandbox.setState({ playing: false, held: false });
  render(<App />);
  fireEvent.keyDown(window, { key: " " });
  expect(useSandbox.getState().playing).toBe(true);
  fireEvent.keyDown(window, { key: " " });
  expect(useSandbox.getState().playing).toBe(false);
  expect(useSandbox.getState().held).toBe(true);
  useSandbox.getState().play();
  useSandbox.setState({ playing: false });
});
