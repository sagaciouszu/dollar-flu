import { render, screen } from "@testing-library/react";
import App from "@/App";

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
