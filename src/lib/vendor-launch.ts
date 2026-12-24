/**
 * Promenade vendor applications go public at midnight Eastern on Jan 1, 2027.
 * Before then the home page shows an "opens Jan 1" teaser and the application
 * page stays out of search and the menu. After it, the home card says
 * applications are live, the header menu links to the application, and the
 * page can be indexed. Nobody has to deploy on New Year's Day.
 */
export const PROMENADE_LAUNCH_AT = new Date("2027-01-01T00:00:00-05:00");

export function promenadeLaunched(now: Date = new Date()): boolean {
  return now.getTime() >= PROMENADE_LAUNCH_AT.getTime();
}
