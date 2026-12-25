import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { ArchiveGraph, GRAPH_ENTRY_LIMIT } from "@/components/shd/kit/ArchiveGraph";
import { ARCHIVE_ENTRIES } from "@/sim/model/archive";

it("draws the first page of a large graph and pages the rest on request", async () => {
  const entries = ARCHIVE_ENTRIES.slice(0, GRAPH_ENTRY_LIMIT + 10);
  const { container } = render(<ArchiveGraph entries={entries} onSelect={() => {}} />);
  expect(container.querySelectorAll("[data-entry-node]")).toHaveLength(GRAPH_ENTRY_LIMIT);
  await userEvent.click(screen.getByRole("button", { name: /draw \d+ more/i }));
  expect(container.querySelectorAll("[data-entry-node]")).toHaveLength(entries.length);
  expect(screen.queryByRole("button", { name: /draw \d+ more/i })).toBeNull();
});
