import { render, screen } from "@testing-library/react";
import App from "@/App";

it("renders the brand", () => {
  render(<App />);
  expect(screen.getByText("Dollar Flu")).toBeInTheDocument();
  expect(screen.getByText(/Outbreak Simulation/)).toBeInTheDocument();
});
