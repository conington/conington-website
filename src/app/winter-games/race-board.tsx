type RacePlayer = { id: string; nickname: string; color: string; ink: string };

const KIND: Record<string, string> = {
  candyCane: "Cane",
  meltingSnowman: "Melt",
  challenge: "Challenge",
};

export function RaceBoard({
  layout,
  positions,
  players,
  highlight,
}: {
  layout: readonly string[];
  positions: Record<string, number>;
  players: readonly RacePlayer[];
  highlight?: string | null;
}) {
  return (
    <>
      <div className="wg-path" aria-label="Race map">
        {layout.map((square, index) => {
          const here = players.filter((player) => (positions[player.id] ?? 0) === index + 1);
          const marked = Boolean(highlight && (positions[highlight] ?? 0) === index + 1);
          return (
            <div key={index} className={`wg-square ${square} ${marked ? "on" : ""}`}>
              <span className="wg-sqnum">{index + 1}</span>
              {KIND[square] ? <span className="wg-sqkind">{KIND[square]}</span> : null}
              {here.length ? (
                <span className="wg-tokens">
                  {here.map((player) => (
                    <span key={player.id} className="wg-token" style={{ background: player.color, color: player.ink }} title={player.nickname}>
                      <span aria-hidden="true">{player.nickname.slice(0, 1)}</span>
                      <span className="wg-sr">{player.nickname}</span>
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
        {players.map((player) => `${player.nickname}: ${(positions[player.id] ?? 0) ? `square ${positions[player.id]}` : "at the start"}`).join(" · ") || "No one has joined yet."}
      </p>
    </>
  );
}
