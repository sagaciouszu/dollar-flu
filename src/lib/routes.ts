/**
 * URL routes that are not part of a run: the kit gallery and the design lab.
 * They live apart from their heavy page modules so App can test the route and
 * still lazy-load the page - a static import of the page would defeat it.
 */
const queryOf = (search: string): URLSearchParams =>
  new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);

/** The kit gallery route (?kit), a design surface, never part of a run. */
export function isKitRoute(search: string): boolean {
  return queryOf(search).has("kit");
}

/** The design lab route (?proto), side-by-side A/B variants, never part of a run. */
export function isDesignLabRoute(search: string): boolean {
  return queryOf(search).has("proto");
}
