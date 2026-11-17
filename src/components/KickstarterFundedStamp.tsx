/** The worn green Kickstarter stamp from the home hero card. */
export function KickstarterFundedStamp() {
  return (
    <p className="ks-stamp">
      <span className="ks-stamp-ring" aria-hidden="true" />
      <span className="ks-stamp-word">
        <span className="ks-stamp-brand">Kickstarter</span>
        <span className="ks-stamp-status">Funded</span>
      </span>
    </p>
  );
}
