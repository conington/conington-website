/** The worn green Kickstarter stamp from the home hero card. */
export function KickstarterFundedStamp({ wordOnly = false }: { wordOnly?: boolean } = {}) {
  return (
    <p className={wordOnly ? "ks-stamp ks-funded-only" : "ks-stamp"} aria-hidden={wordOnly || undefined}>
      <span className="ks-stamp-ring" aria-hidden="true" />
      <span className="ks-stamp-word">
        {wordOnly ? null : <span className="ks-stamp-brand">Kickstarter</span>}
        <span className="ks-stamp-status">Funded</span>
      </span>
    </p>
  );
}
