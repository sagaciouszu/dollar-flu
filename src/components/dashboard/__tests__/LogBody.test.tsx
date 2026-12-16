import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { LogBody } from "@/components/dashboard/LogBody";
import { useSandbox } from "@/store/sandbox";

beforeEach(() => {
  // jsdom does not implement scrollIntoView; the feed calls it on focus.
  Element.prototype.scrollIntoView = vi.fn();
  useSandbox.setState({
    level: 2,
    day: 0,
    playing: false,
    events: [],
    resolutions: [],
    focusedEvent: null,
    dossierEvent: null,
  });
});

it("renders the feed through the kit with text-tab filters", () => {
  render(<LogBody />);
  expect(screen.getByRole("tab", { name: /all/i })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /alerts/i })).not.toBeInTheDocument();
});

it("switches level when the event's patch lives elsewhere", () => {
  useSandbox.setState({
    level: 2,
    events: [
      {
        id: "e2",
        day: 0,
        level: 0,
        patch: "GB",
        title: "London cluster",
        body: "",
        severity: "warning",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<LogBody />);
  fireEvent.click(screen.getByText("London cluster"));
  expect(useSandbox.getState().level).toBe(0);
});

it("keeps the cause line on a log row", () => {
  useSandbox.setState({
    events: [
      {
        id: "e-attr",
        day: 0,
        level: 2,
        title: "Reopening pressure",
        body: "",
        severity: "info",
        attribution: "Because you chose: Schools closed",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<LogBody />);
  expect(screen.getByText("Because you chose: Schools closed")).toBeInTheDocument();
});

it("opens the dossier in one click", () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 0,
        level: 2,
        title: "Emergency rooms overwhelmed",
        body: "",
        severity: "danger",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<LogBody />);
  fireEvent.click(screen.getByText("Emergency rooms overwhelmed"));
  expect(useSandbox.getState().dossierEvent).toBe("e1");
});

it("renders an issued directive as its own row", () => {
  useSandbox.setState({
    events: [],
    resolutions: [
      {
        kind: "order",
        key: "d1",
        directiveId: "deploy-guard",
        day: 0,
        level: 2,
        label: "Guard deployed",
        eventId: "e1",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<LogBody />);
  // The log row cites what the order took: trust and the strain it charged.
  expect(screen.getByText(/ORDER ISSUED.*STRAIN \+10/)).toBeInTheDocument();
  expect(screen.getByText("Guard deployed")).toBeInTheDocument();
});

it("does not open a dossier from a directive row", () => {
  const realOpenDossier = useSandbox.getState().openDossier;
  const openDossier = vi.fn((id: string) => realOpenDossier(id));
  useSandbox.setState({
    openDossier,
    events: [
      {
        id: "e1",
        day: 0,
        level: 2,
        title: "Emergency rooms overwhelmed",
        body: "",
        severity: "danger",
      },
    ],
    resolutions: [
      {
        kind: "order",
        key: "d1",
        directiveId: "mask-up",
        day: 0,
        level: 2,
        label: "Masks mandatory",
        eventId: "e1",
      },
    ],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<LogBody />);
  fireEvent.click(screen.getByText("Masks mandatory"));
  expect(openDossier).not.toHaveBeenCalled();
  expect(useSandbox.getState().dossierEvent).toBeNull();
  expect(screen.queryByRole("button", { name: /masks mandatory/i })).not.toBeInTheDocument();
  useSandbox.setState({ openDossier: realOpenDossier });
});

it("scrolls the focused event into view", () => {
  useSandbox.setState({
    events: [
      { id: "e1", day: 0, level: 2, title: "Earlier event", body: "", severity: "info" },
      { id: "e2", day: 0, level: 2, title: "Focused event", body: "", severity: "danger" },
    ],
    focusedEvent: "e2",
  });
  render(<LogBody />);
  expect(screen.getByText("Focused event").closest("li")).not.toBeNull();
  expect(vi.mocked(Element.prototype.scrollIntoView)).toHaveBeenCalledWith({ block: "nearest" });
});

it("offers a topic filter only when there is more than one topic", () => {
  const base = {
    id: "e1",
    day: 0,
    level: 2 as const,
    title: "Banks close",
    body: "",
    severity: "warning" as const,
    topic: "The Dollar",
  };
  useSandbox.setState({
    events: [base],
    resolutions: [],
    focusedEvent: null,
    dossierEvent: null,
  });
  const { rerender } = render(<LogBody />);
  // One topic is not a choice: no filter box.
  expect(screen.queryByLabelText("Filter by topic")).not.toBeInTheDocument();
  useSandbox.setState({ events: [base, { ...base, id: "e2", topic: "Outbreak" }] });
  rerender(<LogBody />);
  expect(screen.getByLabelText("Filter by topic")).toBeInTheDocument();
});

it("shows event stats in the transmission body", () => {
  useSandbox.setState({
    events: [
      {
        id: "e1",
        day: 0,
        level: 2,
        title: "Cases rising",
        body: "Wards filling.",
        severity: "warning",
        stats: [{ label: "Cases", value: "42" }],
      },
    ],
    resolutions: [],
    focusedEvent: null,
    dossierEvent: null,
  });
  render(<LogBody />);
  expect(screen.getByText(/Cases 42/)).toBeInTheDocument();
  expect(screen.getByText("T000")).toBeInTheDocument();
});

it("renders a document event in its own form in the log", () => {
  useSandbox.setState({
    events: [
      {
        id: "e-doc",
        day: 0,
        level: 2,
        title: "Wall at 161st",
        body: "ELEVEN BLOCKS DARK\nTHE DEPOT TOO",
        severity: "warning",
        voice: "human",
        document: "graffiti",
      },
    ],
    resolutions: [],
    focusedEvent: null,
    dossierEvent: null,
  });
  const { container } = render(<LogBody />);
  expect(container.querySelector('[data-document="graffiti"]')).not.toBeNull();
  expect(screen.getByText("ELEVEN BLOCKS DARK")).toBeInTheDocument();
});

it("keeps a long log bounded and virtualised", () => {
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(320);
  useSandbox.setState({
    events: Array.from({ length: 150 }, (_, index) => ({
      id: `e${index}`,
      day: 0,
      level: 2 as const,
      title: `Transmission ${index}`,
      body: "",
      severity: "info" as const,
    })),
  });
  render(<LogBody virtualize />);
  expect(screen.getAllByRole("listitem").length).toBeLessThan(150);
  expect(screen.getAllByRole("listitem").length).toBeGreaterThan(0);
  vi.restoreAllMocks();
});
