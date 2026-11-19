type RaceTeam = { id: string; name: string; color: string; ink: string };

const KIND: Record<string, string> = {
  candyCane: "Cane",
  meltingSnowman: "Melt",
  challenge: "Challenge",
};

export function RaceBoard({
  layout,
  positions,
  teams,
  highlight,
}: {
  layout: readonly string[];
  positions: Record<string, number>;
  teams: readonly RaceTeam[];
  highlight?: string | null;
}) {
  return (
    <>
      <div className="wg-path" aria-label="Race map">
        {layout.map((square, index) => {
          const here = teams.filter((team) => (positions[team.id] ?? 0) === index + 1);
          const marked = Boolean(highlight && (positions[highlight] ?? 0) === index + 1);
          return (
            <div key={index} className={`wg-square ${square} ${marked ? "on" : ""}`}>
              <span className="wg-sqnum">{index + 1}</span>
              {KIND[square] ? <span className="wg-sqkind">{KIND[square]}</span> : null}
              {here.length ? (
                <span className="wg-tokens">
                  {here.map((team) => (
                    <span key={team.id} className="wg-token" style={{ background: team.color, color: team.ink }} title={team.name}>
                      <span aria-hidden="true">{team.name.slice(0, 1)}</span>
                      <span className="wg-sr">{team.name}</span>
                    </span>
                  ))}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <ul className="wg-legend">
        <li><i className="wg-swatch candyCane" aria-hidden="true" /> Candy cane: ahead 3</li>
        <li><i className="wg-swatch meltingSnowman" aria-hidden="true" /> Melting snowman: back 2</li>
        <li><i className="wg-swatch challenge" aria-hidden="true" /> Challenge: answer a question</li>
        <li><i className="wg-swatch plain" aria-hidden="true" /> Plain square</li>
      </ul>
      <p className="wg-where">
        {teams.map((team) => `${team.name}: ${(positions[team.id] ?? 0) ? `square ${positions[team.id]}` : "at the start"}`).join(" · ") || "No teams yet."}
      </p>
    </>
  );
}
