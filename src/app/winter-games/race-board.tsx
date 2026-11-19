import { TEAM_META, TEAMS, type TeamId } from "@/lib/winter-games/constants";

const TOKEN_TEXT = { snowflake: "#16131a", mitten: "#ffffff", pinecone: "#16131a" } as const;

const KIND: Record<string, string> = {
  candyCane: "Cane",
  meltingSnowman: "Melt",
  challenge: "Challenge",
};

export function RaceBoard({
  layout,
  positions,
  highlight,
}: {
  layout: readonly string[];
  positions: Record<TeamId, number>;
  highlight?: TeamId | null;
}) {
  return (
    <>
      <div className="wg-path" aria-label="Race map">
        {layout.map((square, index) => {
          const here = TEAMS.filter((team) => positions[team] === index + 1);
          const marked = Boolean(highlight && positions[highlight] === index + 1);
          return (
            <div key={index} className={`wg-square ${square} ${marked ? "on" : ""}`}>
              <span className="wg-sqnum">{index + 1}</span>
              {KIND[square] ? <span className="wg-sqkind">{KIND[square]}</span> : null}
              {here.length ? (
                <span className="wg-tokens">
                  {here.map((team) => (
                    <span key={team} className="wg-token" style={{ background: TEAM_META[team].color, color: TOKEN_TEXT[team] }} title={TEAM_META[team].name}>
                      <span aria-hidden="true">{TEAM_META[team].icon}</span>
                      <span className="wg-sr">{TEAM_META[team].name}</span>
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
        {TEAMS.map((team) => `${TEAM_META[team].name}: ${positions[team] ? `square ${positions[team]}` : "at the start"}`).join(" · ")}
      </p>
    </>
  );
}
