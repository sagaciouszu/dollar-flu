import { Radar } from "lucide-react";
import { useState } from "react";
import { BracketButton } from "./BracketButton";
import { Frame } from "./Frame";
import { KeycapBar } from "./Keycap";
import { SectionHeader } from "./SectionHeader";
import { StatusTag } from "./StatusTag";
import { TerminalDialog } from "./TerminalDialog";

/** True when the query string carries the bare kit flag (?kit, ?kit=1). */
export function isKitRoute(search: string): boolean {
  const query = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(query).has("kit");
}

function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <BracketButton variant="bracket" onClick={() => setOpen(true)}>
        Open terminal dialog
      </BracketButton>
      <TerminalDialog
        open={open}
        onOpenChange={setOpen}
        title="SHD TERMINAL"
        subtitle="Dialog demo"
        footer={<span className="hud-meta hud-meta-sub">ESC closes</span>}
      >
        <p className="text-sm">A square terminal pane on the Base UI dialog primitive.</p>
      </TerminalDialog>
    </>
  );
}

/**
 * The ?kit gallery page: one section per kit primitive/token so later kit
 * tasks extend it. Plain sections separated by hairlines - no cards.
 */
export function KitGallery() {
  return (
    <main className="kit-anim-enter mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 text-foreground">
      <header className="flex flex-col gap-2">
        <p className="hud-meta">{"SHD // Interface kit"}</p>
        <h1 className="hud-title text-xl">Kit Gallery</h1>
        <p className="text-sm text-muted-foreground">
          Tokens, type recipes and primitives for the SHD interface layer. One section per
          primitive.
        </p>
      </header>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-type" className="flex flex-col gap-3">
        <h2 id="kit-gallery-type" className="hud-title text-sm">
          Type recipes
        </h2>
        <p className="hud-meta">Meta label · hud-meta · 12px mono uppercase</p>
        <p className="hud-value text-sm">
          Value <span className="hud-value">042</span> · hud-value · tabular mono numerals
        </p>
        <p className="hud-title text-sm">Title · hud-title · Borda uppercase</p>
        <p className="text-sm">Body copy stays sentence case in Borda at text-sm.</p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-rule" className="flex flex-col gap-3">
        <h2 id="kit-gallery-rule" className="hud-title text-sm">
          Rule
        </h2>
        <div className="shd-rule" />
        <p className="text-sm text-muted-foreground">
          <code>.shd-rule</code> - a 1px hairline in the border token. Groups are separated by
          rules, not boxes.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-bracket" className="flex flex-col gap-3">
        <h2 id="kit-gallery-bracket" className="hud-title text-sm">
          Bracket
        </h2>
        <div className="shd-bracket flex flex-col gap-1.5 p-3">
          <p className="hud-meta">Bracketed region</p>
          <p className="text-sm text-muted-foreground">
            <code>.shd-bracket</code> draws corner ticks on a relatively positioned element.
          </p>
        </div>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-fill" className="flex flex-col gap-3">
        <h2 id="kit-gallery-fill" className="hud-title text-sm">
          Active fill
        </h2>
        <p className="shd-fill-active w-fit px-2 py-1 text-sm">Selected</p>
        <p className="text-sm text-muted-foreground">
          <code>.shd-fill-active</code> - the solid orange fill reserved for the one active thing.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-motion" className="flex flex-col gap-3">
        <h2 id="kit-gallery-motion" className="hud-title text-sm">
          Motion
        </h2>
        <p className="text-sm text-muted-foreground">
          This page enters once with <code>.kit-anim-enter</code> (200ms, transform/opacity only).
          Every kit animation class starts with <code>kit-anim-</code> and is disabled under{" "}
          <code>prefers-reduced-motion</code> by the single global rule in index.css.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-frame" className="flex flex-col gap-3">
        <h2 id="kit-gallery-frame" className="hud-title text-sm">
          Frame
        </h2>
        <Frame title="Situation" meta="World">
          <p className="px-3 py-2 text-sm text-muted-foreground">
            A single hairline border with four corner brackets, a title row and a body. The caller
            owns body padding.
          </p>
        </Frame>
        <p className="text-sm text-muted-foreground">
          <code>Frame</code> takes an optional <code>title</code>, <code>meta</code> and{" "}
          <code>actions</code> for the title row.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-section-header" className="flex flex-col gap-3">
        <h2 id="kit-gallery-section-header" className="hud-title text-sm">
          Section header
        </h2>
        <SectionHeader icon={<Radar />} title="Intel" meta="18" />
        <p className="text-sm text-muted-foreground">
          <code>SectionHeader</code> - the kit&apos;s one heading primitive: decorative icon (hidden
          from assistive tech), uppercase title, tick rule, then meta and actions on the trailing
          edge.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-status-tag" className="flex flex-col gap-3">
        <h2 id="kit-gallery-status-tag" className="hud-title text-sm">
          Status tag
        </h2>
        <div className="flex flex-wrap gap-2">
          <StatusTag status="nominal">Nominal</StatusTag>
          <StatusTag status="alert">Over capacity</StatusTag>
          <StatusTag status="critical">Critical</StatusTag>
          <StatusTag status="standby">Standby</StatusTag>
        </div>
        <p className="text-sm text-muted-foreground">
          <code>StatusTag</code> - always a glyph plus the word, coloured by the status manifest and
          exposed as <code>data-status</code>.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-keys" className="flex flex-col gap-3">
        <h2 id="kit-gallery-keys" className="hud-title text-sm">
          Keycaps
        </h2>
        <KeycapBar
          items={[
            { key: "SPACE", label: "Play / pause" },
            { key: "ESC", label: "Clear" },
          ]}
          trailing={<span>v0.3.0</span>}
        />
        <p className="text-sm text-muted-foreground">
          <code>Keycap</code> is a bordered mono <code>&lt;kbd&gt;</code> with an optional action
          label. <code>KeycapBar</code> is the persistent bottom strip: every key with its label,
          plus a trailing slot on the right edge.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-buttons" className="flex flex-col gap-3">
        <h2 id="kit-gallery-buttons" className="hud-title text-sm">
          Bracket buttons
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <BracketButton variant="solid">Play</BracketButton>
          <BracketButton variant="ghost">Ghost</BracketButton>
          <BracketButton variant="bracket">Bracket</BracketButton>
          <BracketButton variant="bracket" size="sm">
            Small
          </BracketButton>
        </div>
        <p className="text-sm text-muted-foreground">
          <code>BracketButton</code> on the Base UI Button primitive. <code>solid</code> is the only
          filled variant - the one orange action; <code>ghost</code> and <code>bracket</code> are
          text/outline only.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-dialog" className="flex flex-col gap-3">
        <h2 id="kit-gallery-dialog" className="hud-title text-sm">
          Terminal dialog
        </h2>
        <DialogDemo />
        <p className="text-sm text-muted-foreground">
          <code>TerminalDialog</code> is the modal pane: prompt header, tick rule, optional subtitle
          and footer, on the Base UI Dialog primitive.
        </p>
      </section>
    </main>
  );
}
