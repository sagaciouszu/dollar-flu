/** True when the query string carries the bare kit flag (?kit, ?kit=1). */
export function isKitRoute(search: string): boolean {
  const query = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(query).has("kit");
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
        <div className="shd-bracket p-3">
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
    </main>
  );
}
