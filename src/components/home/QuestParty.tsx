function Stats({
  label,
  rows,
}: {
  label: string;
  rows: Array<[string, string]>;
}) {
  return (
    <ul className="stats" aria-label={label}>
      {rows.map(([name, value]) => (
        <li key={name}>
          <b>{name}</b>
          <span>{value}</span>
        </li>
      ))}
    </ul>
  );
}

const TRIXY_STATS: Array<[string, string]> = [
  ["Str", "+3"],
  ["Dex", "+3"],
  ["Con", "+1"],
  ["Int", "-1"],
  ["Wis", "+1"],
  ["Cha", "+1"],
  ["HP", "11"],
  ["AC", "15"],
  ["BtH", "+2"],
];

const ARI_STATS: Array<[string, string]> = [
  ["Str", "+1"],
  ["Dex", "-1"],
  ["Con", "+2"],
  ["Int", "+0"],
  ["Wis", "+4"],
  ["Cha", "+2"],
  ["HP", "10"],
  ["AC", "14"],
  ["BtH", "+1"],
];

const VILBURG_STATS: Array<[string, string]> = [
  ["Str", "-2"],
  ["Dex", "+3"],
  ["Con", "+0"],
  ["Int", "+4"],
  ["Wis", "+1"],
  ["Cha", "+2"],
  ["HP", "6"],
  ["AC", "13"],
  ["BtH", "+1"],
];

const DIARMUID_STATS: Array<[string, string]> = [
  ["Str", "+0"],
  ["Dex", "+2"],
  ["Con", "+0"],
  ["Int", "+2"],
  ["Wis", "+0"],
  ["Cha", "+4"],
  ["HP", "10"],
  ["AC", "14"],
  ["BtH", "+1"],
];

const EOIN_STATS: Array<[string, string]> = [
  ["Str", "-1"],
  ["Dex", "+1"],
  ["Con", "+1"],
  ["Int", "+4"],
  ["Wis", "+3"],
  ["Cha", "+0"],
  ["HP", "5"],
  ["AC", "12"],
  ["BtH", "+1"],
];

const ALEXA_STATS: Array<[string, string]> = [
  ["Str", "+0"],
  ["Dex", "+4"],
  ["Con", "+0"],
  ["Int", "+2"],
  ["Wis", "+1"],
  ["Cha", "+1"],
  ["HP", "8"],
  ["AC", "15"],
  ["BtH", "+2"],
];

const CONNOR_STATS: Array<[string, string]> = [
  ["Str", "+3"],
  ["Dex", "-1"],
  ["Con", "+3"],
  ["Int", "-1"],
  ["Wis", "+2"],
  ["Cha", "+2"],
  ["HP", "13"],
  ["AC", "17"],
  ["BtH", "+2"],
];

export function QuestParty() {
  return (
    <div className="cards">
      <article className="card pop-trixy" id="trixy">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;Ari got a cave lion. I got a hummingbird. Guess which one of us still won the fight.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/trixy.webp"
            alt="Trixy, a green-skinned half-orc with a dark ponytail and war paint, in a leather vest, sash, and wrapped legs, holding a long curved falchion"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Trixy</h3>
            <p>
              Half-orc Skald/
              <wbr />
              Monk
            </p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">
            Orphaned as a baby and raised by druids, the Celtic gods Lugh and the Morrigan looked over Trixy with hopes she would fulfill a prophecy. She is the personification of dual nature, equal parts savage, unpredictable battle fury and controlled, technical execution.
          </p>
          <p>
            Capable of explosive violence and compassionate justice. Her hummingbird familiar, Drekthar, is a constant companion. She fights with a falchion, wearing no armor save for the war paint that adorns her face and body.
          </p>
          <aside className="companion" aria-label="Trixy's companion, Drekthar">
            <p className="clabel">Companion</p>
            <h4>Drekthar</h4>
            <p className="cwhat">Hummingbird familiar</p>
            <blockquote>
              &quot;Her hummingbird familiar, Drekthar, is a constant companion.&quot;
              <cite>From Trixy&apos;s booklet bio</cite>
            </blockquote>
          </aside>
          <Stats label="Trixy stats" rows={TRIXY_STATS} />
        </details>
      </article>

      <article className="card pop-ari" id="ari">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;Some heroes walk into battle. I ride in on a cave lion and tell everyone where to stand.&quot;
          </span>{" "}
          <span className="tt-ps">
            Mittens adds: &quot;Mittens has not endorsed anyone. Mittens would like a snack.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/ari.webp"
            alt="Ari, a red-bearded druid in an antlered headdress, riding Mittens the cave lion cub"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Ari</h3>
            <p>Human Druid</p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">Truly a child of the land, Ari has a deep connection to the Éire (Ireland).</p>
          <p>
            Like Trixy, he was raised by Druids after his family fled from Belfast following the occupation of his birthplace by the Empire. Druidic training has lent him an air of command and authority, suggesting some forgotten nobility in his heritage. He cares for a cave lion cub named Mittens. He is a master of controlling his environment and delights in creative spell use and structuring battle.
          </p>
          <aside className="companion" aria-label="Ari's companion, Mittens">
            <p className="clabel">Companion</p>
            <h4>Mittens</h4>
            <p className="cwhat">Cave lion cub</p>
            <blockquote>
              &quot;He cares for a cave lion cub named Mittens.&quot;
              <cite>From Ari&apos;s booklet bio</cite>
            </blockquote>
          </aside>
          <Stats label="Ari stats" rows={ARI_STATS} />
        </details>
      </article>

      <article className="card pop-vilburg" id="vilburg">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;Everything I need is in my cloak. No, I will not be telling you what is in my cloak.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/vilburg.webp"
            alt="Vilburg, a young wizard in a tall blue pointed hat and long blue coat, holding a tall walking staff"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Vilburg</h3>
            <p>
              Human Wizard/
              <wbr />
              Burglar
            </p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">
            Vilburg was born and raised off hardy Connemara stock, but after his village was destroyed and family slain, the Church blamed pagans and sent him to an orphanage in Belfast. There, he developed a love of knowledge, found in books and running the streets of Belfast.
          </p>
          <p>
            He is clever, loves lore, and frequently flirts with death. A masterful utility caster, he possesses an uncanny ability to create spectacular mayhem from nothing more than the contents of his cloak and a knowing wink.
          </p>
          <Stats label="Vilburg stats" rows={VILBURG_STATS} />
        </details>
      </article>

      <article className="card pop-diarmuid" id="diarmuid">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;Play me and every fight gets its own song. This one is only forty verses long.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/diarmuid.webp"
            alt="Diarmuid, a bearded bard in a green plaid kilt, holding a stringed instrument and a bow"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Diarmuid</h3>
            <p className="pron">&quot;dee-AIR-mood&quot;</p>
            <p>Human Bard</p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">
            Bae, his grandmother, trained him as a fili (Irish learned bard) during his youth on the family farm in Munster, near Limerick.
          </p>
          <p>
            He developed his skill in the Court of Finn of Connacht then turned his steps homeward. Considering he gave his first reading of the Tain Bo Cuailnge at age 15, it is no surprise that Diarmuid would have a story or song ready for the moment to inspire or enlighten his companions.
          </p>
          <Stats label="Diarmuid stats" rows={DIARMUID_STATS} />
        </details>
      </article>

      <article className="card pop-eoin" id="eoin">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;I will be standing well back, quietly making your terrible plan work.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/eoin.webp"
            alt="Eoin, a soft-spoken rune caster in a steel helmet, blue cloak, and green tunic, holding a long-handled weapon with a curved blade"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Eoin</h3>
            <p className="pron">&quot;OH-in&quot;</p>
            <p>Human Rune Mark</p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">Eoin is the middle child of an unassuming family in Galway.</p>
          <p>
            While his father, a watchstander aboard English merchant vessels, was away, his mother taught him of the power of the natural world and ancestral rune magic, until his father discovered the &quot;shame&quot; and shipped him to Dublin for a formal education under the tutelage of his uncle Elliott. A quick study, by age 20 Eoin had completed the Trivium, the Quadrivium, and begun work on his master&apos;s studies when his formal education was interrupted by the Order of the Gray Dwarf, a group dedicated to preserving the old ways and driving back foreign invaders. He never returned to the university and embraced rune magic as his way of life. Bookish and soft-spoken, Eoin never engages in the thick of battle, but contributes by facilitating the party&apos;s eccentric plans through the timely and creative use of runic magic.
          </p>
          <Stats label="Eoin stats" rows={EOIN_STATS} />
        </details>
      </article>

      <article className="card pop-alexa" id="alexa">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;Play me. My dice are lucky. Suspiciously, reliably lucky.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/alexa.webp"
            alt="Alexa Monger, an archer in a bright embroidered red coat and fur-trimmed hat, carrying a bow and leading a saddled horse"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Alexa Monger</h3>
            <p>
              Human Archer/
              <wbr />
              Thief
            </p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">
            Abel, Alexa&apos;s father, was an expert archer and when not protecting their village in County Galway from invaders, taught young Alexa everything he knew.
          </p>
          <p>
            Upon stumbling across a band of outlaws while hunting in the Toreen Bog, her father was slain and Alexa was struck in the head, robbing her of physical strength and much of her memory. To support her family, she turned to crime, gambling with loaded dice and picking the pockets of wealthy and poor alike. While attempting the score of a lifetime, she inadvertently stole from the Morrigan but negotiated for her life and won back her memory at the cost of absorbing the memories of her ancestor, Cú Chulainn, and a geas to close all doors behind her. Ignoble and unscrupulous, Alexa seems cursed with bad luck, but makes up for it with a grotesque practicality.
          </p>
          <Stats label="Alexa Monger stats" rows={ALEXA_STATS} />
        </details>
      </article>

      <article className="card pop-connor" id="connor">
        <div className="tt-bubble" role="status" aria-live="polite" hidden>
          <span className="tt-q">
            &quot;Is it a good idea? Usually not. Is it a good deed? Then I am already charging.&quot;
          </span>
        </div>
        <div
          className="art"
          tabIndex={0}
          role="button"
          aria-expanded="false"
          aria-label="Hear trash talk"
        >
          <img
            src="/home/connor.webp"
            alt="Connor McDougal, an armored warrior priest with a red scarf and a long sword resting on his shoulder"
            loading="eager"
            decoding="sync"
          />
          <div className="nametag">
            <h3>Connor McDougal</h3>
            <p>Human Warrior Priest</p>
          </div>
        </div>
        <details className="more-info">
          <summary>Bio &amp; stats</summary>
          <p className="bio">
            Born of common peasant farmer stock, Connor became inspired by the good works of a traveling cleric of the Church of the Martyred God, Raeborn Goodson, whom he met after the village was raided by alleged Vikings.
          </p>
          <p>
            Goodson took a peculiar interest in young Connor and offered him a way out of his village to see the world and fight for the downtrodden and faithful. Connor&apos;s strength, both of body and will, lent opportunities to combine martial prowess and spiritual devotion to the promotion of his faith. More inspired by good deeds than by ideology, Connor is equal parts stouthearted and foolhardy.
          </p>
          <Stats label="Connor McDougal stats" rows={CONNOR_STATS} />
        </details>
      </article>
    </div>
  );
}
