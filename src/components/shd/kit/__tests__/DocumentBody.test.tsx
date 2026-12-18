import { render, screen } from "@testing-library/react";
import { DocumentBody } from "@/components/shd/kit/DocumentBody";

const GRAFFITI = "ELEVEN BLOCKS DARK\nTHE DEPOT TOO\nwe walked. west is worse.";
const VOICEMAIL =
  "[22:41] This is Elena Contreras. My father is in your waiting room, the one with the green coat. He is eighty-one.\n[22:47] His pills are in a bag with his address in it. The white one is his heart pill. One pill.\n[call ended] 0:38.";
const NEWSPAPER =
  "Feeder fault darkens Grand Concourse\nBy June Park.\nA burned splice at the Grand Concourse substation left about four thousand customers without power on Wednesday night, Con Edison said. Lincoln Hospital shares the circuit and is running on a rented generator, a hospital spokeswoman said. A Con Edison crew at the vault asked for cable and a second tester at 18:50. The utility would not say when the residential blocks would return.";

const subTwelve = (root: HTMLElement): string[] =>
  [root, ...root.querySelectorAll<HTMLElement>("*")].flatMap((element) =>
    [...element.classList].filter((name) => {
      const match = /^text-\[(\d+(?:\.\d+)?)px\]$/.exec(name);
      return match !== null && Number(match[1]) < 12;
    }),
  );

it("lays graffiti out as spray lines, one per line", () => {
  const { container } = render(<DocumentBody kind="graffiti" text={GRAFFITI} />);
  const wall = container.querySelector<HTMLElement>('[data-document="graffiti"]');
  expect(wall).not.toBeNull();
  for (const line of GRAFFITI.split("\n")) expect(screen.getByText(line)).toBeInTheDocument();
  expect(subTwelve(wall as HTMLElement)).toEqual([]);
});

it("applies inline marks inside a shape's lines", () => {
  const { container } = render(<DocumentBody kind="graffiti" text={"*a thought* on the wall"} />);
  expect(container.querySelector('[data-mark="thought"]')?.textContent).toBe("a thought");
});

it("lays a voicemail out as a timestamped transcript", () => {
  const { container } = render(<DocumentBody kind="voicemail" text={VOICEMAIL} />);
  const transcript = container.querySelector<HTMLElement>('[data-document="voicemail"]');
  expect(transcript).not.toBeNull();
  expect(screen.getByText("22:41")).toBeInTheDocument();
  expect(screen.getByText("22:47")).toBeInTheDocument();
  expect(screen.getByText("call ended")).toBeInTheDocument();
  expect(subTwelve(transcript as HTMLElement)).toEqual([]);
});

it("lays a newspaper item out as a clipped column", () => {
  const { container } = render(<DocumentBody kind="newspaper" text={NEWSPAPER} />);
  const column = container.querySelector<HTMLElement>('[data-document="newspaper"]');
  expect(column).not.toBeNull();
  expect(column?.querySelector("[data-document-headline]")?.textContent).toBe(
    "Feeder fault darkens Grand Concourse",
  );
  expect(screen.getByText(/Con Edison said/)).toBeInTheDocument();
  expect(subTwelve(column as HTMLElement)).toEqual([]);
});

it("keeps the five existing forms as prose", () => {
  const { container } = render(
    <DocumentBody kind="posted" text={"A note.\n\nSecond paragraph."} />,
  );
  expect(container.querySelector('[data-document="posted"]')).not.toBeNull();
  expect(screen.getByText("A note.")).toBeInTheDocument();
  expect(screen.getByText("Second paragraph.")).toBeInTheDocument();
});
