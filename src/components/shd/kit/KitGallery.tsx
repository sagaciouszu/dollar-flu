import { useState } from "react";
import { Radar } from "@/components/shd/icons";
import { ActionRow } from "./ActionRow";
import { ArchiveCard } from "./ArchiveCard";
import { ArchiveIndex } from "./ArchiveIndex";
import { BracketButton } from "./BracketButton";
import { ChoiceControl } from "./ChoiceControl";
import { CommandBar } from "./CommandBar";
import { DataList } from "./DataList";
import { Dossier } from "./Dossier";
import { FeedFilter } from "./FeedFilter";
import { Frame } from "./Frame";
import { GraphFrame } from "./GraphFrame";
import { KeycapBar } from "./Keycap";
import { MapInstrument } from "./MapInstrument";
import { SectionHeader } from "./SectionHeader";
import { SegmentedBool } from "./SegmentedBool";
import { SegmentedMeter } from "./SegmentedMeter";
import { SettingRow } from "./SettingRow";
import { StatLine } from "./StatLine";
import { StatusTag } from "./StatusTag";
import { TabStrip } from "./TabStrip";
import { TerminalDialog } from "./TerminalDialog";
import { TickSlider } from "./TickSlider";
import { TransmissionFeed } from "./TransmissionFeed";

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

function TabStripDemo() {
  const [value, setValue] = useState("map");
  return (
    <TabStrip
      tabs={[
        { id: "map", label: "Map" },
        { id: "intel", label: "Intel" },
        { id: "ops", label: "Operations" },
      ]}
      value={value}
      onValueChange={setValue}
    />
  );
}

function FeedFilterDemo() {
  const [value, setValue] = useState<"all" | "alerts" | "info">("all");
  return <FeedFilter counts={{ all: 18, alerts: 5, info: 13 }} value={value} onChange={setValue} />;
}

function ChoiceControlDemo() {
  const [value, setValue] = useState("5");
  return (
    <ChoiceControl
      aria-label="Speed"
      value={value}
      options={[
        { value: "1", label: "1x" },
        { value: "5", label: "5x" },
        { value: "10", label: "10x" },
      ]}
      onChange={setValue}
    />
  );
}

function TickSliderDemo() {
  const [value, setValue] = useState(40);
  return (
    <TickSlider
      aria-label="Volume"
      value={value}
      min={0}
      max={100}
      step={5}
      format={(v) => `${v}%`}
      onCommit={setValue}
    />
  );
}

function SegmentedBoolDemo() {
  const [value, setValue] = useState(true);
  return <SegmentedBool aria-label="Audio" value={value} onChange={setValue} />;
}

function DataListDemo() {
  const [selectedKey, setSelectedKey] = useState<string | null>("kings");
  const rows = [
    { id: "kings", name: "Kings", active: 12 },
    { id: "queens", name: "Queens", active: 8 },
  ];
  return (
    <DataList
      rows={rows}
      rowKey={(r) => r.id}
      selectedKey={selectedKey}
      onSelect={(r) => setSelectedKey(r.id)}
      columns={[
        { id: "name", label: "Region", render: (r) => r.name },
        { id: "active", label: "Active", align: "right", render: (r) => r.active },
      ]}
    />
  );
}

function ArchiveIndexDemo() {
  const [selectedId, setSelectedId] = useState("BNK-ANL-001");
  return (
    <ArchiveIndex
      entries={[
        {
          id: "BNK-ANL-001",
          chapter: "01-bank-notes",
          title: "Cluster pattern confirmed",
          body: "Three severe cases. Common contact: none detected.",
          register: "isac",
          provenance: "canon",
          sources: ["Archive source 1"],
          subject: { kind: "strain", id: "green-poison" },
          unlocks: { eventIds: [] },
          related: ["BNK-DOC-002"],
        },
        {
          id: "BNK-DOC-002",
          chapter: "01-bank-notes",
          title: "Cash handling trace",
          body: "Cash handling recorded at all three sites.",
          register: "analyst",
          provenance: "research",
          sources: ["Archive source 2"],
          subject: { kind: "strain", id: "green-poison" },
          unlocks: { eventIds: [] },
        },
      ]}
      chapters={[
        { id: "01-bank-notes", order: 1, title: "Bank Notes", summary: "Where it started." },
      ]}
      selectedId={selectedId}
      onSelect={setSelectedId}
    />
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

      <section aria-labelledby="kit-gallery-tabstrip" className="flex flex-col gap-3">
        <h2 id="kit-gallery-tabstrip" className="hud-title text-sm">
          TabStrip
        </h2>
        <TabStripDemo />
        <p className="text-sm text-muted-foreground">
          <code>TabStrip</code> - shell tabs on Base UI Tabs; the active tab alone carries the solid
          orange fill, arrow keys move and activate.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-commandbar" className="flex flex-col gap-3">
        <h2 id="kit-gallery-commandbar" className="hud-title text-sm">
          CommandBar
        </h2>
        <CommandBar
          left={<span className="hud-title text-sm font-semibold">{"SHD // Terminal"}</span>}
          center={<span className="hud-meta">Sector 4</span>}
          right={<span className="hud-value text-sm tabular-nums">T042</span>}
        />
        <p className="text-sm text-muted-foreground">
          <code>CommandBar</code> - the top edge: left, centre and right slots pinned over a bottom
          hairline.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-feed" className="flex flex-col gap-3">
        <h2 id="kit-gallery-feed" className="hud-title text-sm">
          TransmissionFeed
        </h2>
        <TransmissionFeed
          entries={[
            {
              key: "a",
              day: 42,
              severity: "warning",
              title: "Hospital load rising",
              body: "Beds above 80% in the sector.",
              level: 2,
              kind: "event",
            },
            {
              key: "b",
              day: 41,
              severity: "info",
              title: "Supply convoy arrived",
              body: "Rations logged at the depot.",
              level: 1,
              kind: "event",
            },
          ]}
        />
        <p className="text-sm text-muted-foreground">
          <code>TransmissionFeed</code> - the ISAC log: mono day stamp, severity glyph and rail,
          uppercase title; the newest row alone flickers once.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-feedfilter" className="flex flex-col gap-3">
        <h2 id="kit-gallery-feedfilter" className="hud-title text-sm">
          FeedFilter
        </h2>
        <FeedFilterDemo />
        <p className="text-sm text-muted-foreground">
          <code>FeedFilter</code> - text tabs with counts (All / Alerts / Info); selection is orange
          text plus underline, never a second filled block.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-dossier" className="flex flex-col gap-3">
        <h2 id="kit-gallery-dossier" className="hud-title text-sm">
          Dossier
        </h2>
        <Dossier
          title="Bank Run"
          meta="NYC / Manhattan / T031"
          attribution="ISAC"
          level="Level 2"
          actions={
            <ActionRow
              actions={[
                { id: "open", label: "Open file", onSelect: () => {} },
                { id: "trace", label: "Trace", onSelect: () => {}, disabled: true },
              ]}
            />
          }
        >
          <p className="text-sm text-muted-foreground">
            Spectator dossier body: lore, stats and related entries sit under the action row.
          </p>
        </Dossier>
        <p className="text-sm text-muted-foreground">
          <code>Dossier</code> - title, type line, attribution, action row, then level and body,
          separated by hairlines.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-statline" className="flex flex-col gap-3">
        <h2 id="kit-gallery-statline" className="hud-title text-sm">
          StatLine
        </h2>
        <StatLine label="Supply" value="042" unit=" units" meter={0.6} />
        <p className="text-sm text-muted-foreground">
          <code>StatLine</code> - meta label left, tabular value right, optional meter underneath;
          tone rides on <code>data-tone</code>.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-segmentedmeter" className="flex flex-col gap-3">
        <h2 id="kit-gallery-segmentedmeter" className="hud-title text-sm">
          SegmentedMeter
        </h2>
        <SegmentedMeter value={0.6} />
        <p className="text-sm text-muted-foreground">
          <code>SegmentedMeter</code> - ten segments, filled to the nearest segment, with meter
          semantics and the clamped value.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-actionrow" className="flex flex-col gap-3">
        <h2 id="kit-gallery-actionrow" className="hud-title text-sm">
          ActionRow
        </h2>
        <ActionRow
          actions={[
            { id: "open", label: "Open file", onSelect: () => {} },
            { id: "archive", label: "Archive", onSelect: () => {} },
            { id: "locked", label: "Locked", onSelect: () => {}, disabled: true },
          ]}
        />
        <p className="text-sm text-muted-foreground">
          <code>ActionRow</code> - the dossier orange text row; a disabled action dims by opacity
          only and stays labelled.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-settingrow" className="flex flex-col gap-3">
        <h2 id="kit-gallery-settingrow" className="hud-title text-sm">
          SettingRow
        </h2>
        <div>
          <SettingRow label="Audio" hint="Terminal feedback">
            <SegmentedBoolDemo />
          </SettingRow>
          <SettingRow label="Speed" hint="Simulation pace">
            <ChoiceControlDemo />
          </SettingRow>
        </div>
        <p className="text-sm text-muted-foreground">
          <code>SettingRow</code> - label left, control right, hairline between rows; a disabled row
          dims by opacity only.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-choicecontrol" className="flex flex-col gap-3">
        <h2 id="kit-gallery-choicecontrol" className="hud-title text-sm">
          ChoiceControl
        </h2>
        <ChoiceControlDemo />
        <p className="text-sm text-muted-foreground">
          <code>ChoiceControl</code> - Base UI Select with chevrons either side of the value and a
          check on the chosen item.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-tickslider" className="flex flex-col gap-3">
        <h2 id="kit-gallery-tickslider" className="hud-title text-sm">
          TickSlider
        </h2>
        <TickSliderDemo />
        <p className="text-sm text-muted-foreground">
          <code>TickSlider</code> - Base UI Slider on a tick track with a tabular readout; commits
          only on drag end.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-segmentedbool" className="flex flex-col gap-3">
        <h2 id="kit-gallery-segmentedbool" className="hud-title text-sm">
          SegmentedBool
        </h2>
        <SegmentedBoolDemo />
        <p className="text-sm text-muted-foreground">
          <code>SegmentedBool</code> - a boolean as two text words; the active word is underlined
          and carries <code>aria-pressed</code>.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-datalist" className="flex flex-col gap-3">
        <h2 id="kit-gallery-datalist" className="hud-title text-sm">
          DataList
        </h2>
        <DataListDemo />
        <p className="text-sm text-muted-foreground">
          <code>DataList</code> - dense semantic table; the selected row carries an orange left
          bracket, arrow keys move selection.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-archivecard" className="flex flex-col gap-3">
        <h2 id="kit-gallery-archivecard" className="hud-title text-sm">
          ArchiveCard
        </h2>
        <ArchiveCard
          entry={{
            id: "BNK-ANL-001",
            chapter: "01-bank-notes",
            title: "Cluster pattern confirmed",
            body: "Three severe cases. Common contact: none detected.",
            register: "isac",
            provenance: "canon",
            sources: ["Archive source 1"],
            subject: { kind: "strain", id: "green-poison" },
            unlocks: { eventIds: [] },
            related: ["BNK-DOC-002"],
          }}
        />
        <p className="text-sm text-muted-foreground">
          <code>ArchiveCard</code> - one entry with provenance stamp, register voice, subject and
          sources; plain blocks, no card chrome.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-archiveindex" className="flex flex-col gap-3">
        <h2 id="kit-gallery-archiveindex" className="hud-title text-sm">
          ArchiveIndex
        </h2>
        <ArchiveIndexDemo />
        <p className="text-sm text-muted-foreground">
          <code>ArchiveIndex</code> - chaptered two-column index and detail; chapters sort by their
          order field and arrows move between entries.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-graphframe" className="flex flex-col gap-3">
        <h2 id="kit-gallery-graphframe" className="hud-title text-sm">
          GraphFrame
        </h2>
        <GraphFrame title="Sector load" meta="7 days">
          <div className="flex h-16 items-end gap-1 px-3 py-2" aria-hidden="true">
            <div className="w-4 bg-primary" style={{ height: "40%" }} />
            <div className="w-4 bg-primary" style={{ height: "65%" }} />
            <div className="w-4 bg-primary" style={{ height: "50%" }} />
            <div className="w-4 bg-primary" style={{ height: "80%" }} />
          </div>
        </GraphFrame>
        <p className="text-sm text-muted-foreground">
          <code>GraphFrame</code> - the chart frame (brackets, title row, plot slot); the caller
          draws the plot inside, no chart library is owned here.
        </p>
      </section>

      <hr className="shd-rule" />

      <section aria-labelledby="kit-gallery-mapinstrument" className="flex flex-col gap-3">
        <h2 id="kit-gallery-mapinstrument" className="hud-title text-sm">
          MapInstrument
        </h2>
        <MapInstrument title="Legend" summary="4 layers">
          <p className="text-sm">
            <span aria-hidden="true">● </span>Agent
          </p>
          <p className="text-sm">
            <span aria-hidden="true">◆ </span>Point of interest
          </p>
        </MapInstrument>
        <p className="text-sm text-muted-foreground">
          <code>MapInstrument</code> - the over-map legend collapsed to one line; open state rides
          on Base UI Collapsible data attributes.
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
