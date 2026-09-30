import type { Metadata } from "next";

// Standalone private-event page (Steve's 50th birthday gaming weekend),
// unlisted -- not linked from CONington's nav, and deliberately outside the
// `(site)` route group so it gets none of CONington's header/footer/brand
// styling. This is a straight port of the original self-contained
// GoDaddy custom-HTML page: same inline CSS, same markup, same inline
// script, talking to the same pre-existing Google Sheet (via public CSV
// export) and Google Apps Script Web App (for the on-page forms) --
// nothing on that backend changed, so none of it needed rebuilding here.

export const metadata: Metadata = {
  title: "GROGNARD CON — Steve's 50th Birthday Gaming Weekend",
  robots: { index: false, follow: false },
};

const PAGE_STYLE = `
  :root{
    --bg:#faf6ea;
    --paper:#ffffff;
    --ink:#2b2320;
    --ink-soft:#5a4f47;
    --line:#dfe3ce;
    --accent:#4a7c59;
    --accent-dark:#1b4332;
    --accent-soft:#e8f0e1;
    --gold:#c9682b;
    --stripe:#f5f7ee;
    --ok:#2e7d32;
    --focus:#1f6fb2;
    --radius:14px;
  }
  *{box-sizing:border-box;}
  html{scroll-behavior:smooth;}
  body{
    margin:0;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
    background:var(--bg);
    color:var(--ink);
    line-height:1.5;
  }
  a{color:var(--accent-dark);}
  .hero{
    background:linear-gradient(135deg,#1b4332 0%,#52796f 45%,#c9682b 100%);
    color:#fff;
    padding:2.5rem 1.5rem 3rem;
    text-align:center;
  }
  .hero-inner{
    max-width:900px;
    margin:0 auto;
    display:flex;
    flex-direction:column;
    align-items:center;
    gap:1rem;
  }
  .hero-photo{
    width:150px;height:150px;border-radius:50%;
    object-fit:cover;
    border:5px solid rgba(255,255,255,0.85);
    box-shadow:0 6px 20px rgba(0,0,0,0.35);
  }
  .hero-photo-placeholder{
    width:150px;height:150px;border-radius:50%;
    display:flex;align-items:center;justify-content:center;
    font-size:3rem;
    background:rgba(255,255,255,0.15);
    border:5px solid rgba(255,255,255,0.85);
    box-shadow:0 6px 20px rgba(0,0,0,0.35);
  }
  .hero h1{
    font-size:clamp(2rem,5vw,3rem);
    margin:0.25rem 0 0;
    letter-spacing:0.03em;
    font-weight:800;
  }
  .hero .tagline{
    font-size:1.15rem;
    opacity:0.95;
    margin:0;
  }
  .hero .meta{
    font-size:0.98rem;
    opacity:0.9;
    margin-top:0.25rem;
  }
  nav.tabs{
    position:sticky;top:0;z-index:50;
    background:var(--paper);
    border-bottom:1px solid var(--line);
    display:flex;
    overflow-x:auto;
    box-shadow:0 2px 8px rgba(0,0,0,0.06);
  }
  nav.tabs a{
    flex:0 0 auto;
    padding:0.9rem 1.1rem;
    text-decoration:none;
    color:var(--ink-soft);
    font-weight:600;
    font-size:0.92rem;
    border-bottom:3px solid transparent;
    white-space:nowrap;
  }
  nav.tabs a:hover{color:var(--accent-dark);}
  nav.tabs a.active{color:var(--accent-dark);border-bottom-color:var(--accent);}

  main{max-width:980px;margin:0 auto;padding:0 1.25rem 4rem;}
  section{padding-top:2.75rem;scroll-margin-top:60px;}
  section h2{
    font-size:1.5rem;
    margin:0 0 0.3rem;
    color:var(--accent-dark);
    display:flex;align-items:center;gap:0.5rem;
  }
  section .section-sub{
    color:var(--ink-soft);
    margin:0 0 1.1rem;
    font-size:0.95rem;
  }
  .card{
    background:var(--paper);
    border:1px solid var(--line);
    border-radius:var(--radius);
    padding:1.25rem 1.4rem;
    box-shadow:0 1px 3px rgba(0,0,0,0.04);
  }
  .card + .card{margin-top:1rem;}
  .grid-2{display:grid;grid-template-columns:1.1fr 1fr;gap:1.25rem;}
  @media (max-width:760px){.grid-2{grid-template-columns:1fr;}}

  table{
    width:100%;
    border-collapse:collapse;
    font-size:0.92rem;
  }
  thead th{
    text-align:left;
    background:var(--accent-dark);
    color:#fff;
    padding:0.6rem 0.7rem;
    font-weight:600;
    position:sticky;top:0;
  }
  tbody td{
    padding:0.55rem 0.7rem;
    border-bottom:1px solid var(--line);
    vertical-align:top;
  }
  tbody tr:nth-child(even){background:var(--stripe);}
  .table-wrap{overflow-x:auto;border-radius:10px;border:1px solid var(--line);}

  .pill{
    display:inline-block;
    padding:0.15rem 0.6rem;
    border-radius:999px;
    font-size:0.78rem;
    font-weight:700;
    letter-spacing:0.02em;
  }
  .pill.confirmed{background:#e2f0e2;color:var(--ok);}
  .pill.maybe{background:#f6e8cf;color:#8a5a12;}

  .btn{
    display:inline-block;
    padding:0.62rem 1.1rem;
    background:var(--accent);
    color:#fff !important;
    border-radius:8px;
    text-decoration:none;
    font-weight:700;
    font-size:0.92rem;
    border:none;
    cursor:pointer;
  }
  .btn:hover{background:var(--accent-dark);}
  .btn.secondary{
    background:transparent;
    color:var(--accent-dark) !important;
    border:1.5px solid var(--accent);
  }
  .btn.secondary:hover{background:var(--accent-soft);}
  .btn-row{display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:0.9rem;}

  .callout{
    background:var(--accent-soft);
    border-left:4px solid var(--gold);
    padding:0.9rem 1.1rem;
    border-radius:8px;
    font-size:0.93rem;
    margin-bottom:1rem;
  }
  .callout strong{color:var(--accent-dark);}
  .callout ul{margin:0.4rem 0 0;padding-left:1.2rem;}

  .cabin-photo{
    width:100%;border-radius:10px;display:block;object-fit:cover;
  }
  .cabin-placeholder{
    width:100%;min-height:220px;
    border:2px dashed var(--line);
    border-radius:10px;
    display:flex;align-items:center;justify-content:center;
    color:var(--ink-soft);
    font-size:0.9rem;
    text-align:center;
    padding:1rem;
    background:#fbfaf6;
  }
  .loc-detail{margin-top:0.6rem;font-size:0.94rem;}
  .loc-detail div{margin-bottom:0.3rem;}

  .status-line{
    font-size:0.82rem;
    color:var(--ink-soft);
    margin-top:0.6rem;
    display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;
  }
  .status-line button{
    font-size:0.78rem;
    padding:0.25rem 0.6rem;
    border-radius:6px;
    border:1px solid var(--line);
    background:#fff;
    cursor:pointer;
  }
  .error-box{
    background:#fbe9e9;color:#7a2020;border:1px solid #eec6c6;
    padding:0.8rem 1rem;border-radius:8px;font-size:0.88rem;
  }
  .loading{color:var(--ink-soft);font-size:0.9rem;padding:0.6rem 0;}

  .photo-gallery{
    display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));
    gap:0.7rem;margin-top:1rem;
  }
  .photo-gallery img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px;}

  footer{
    text-align:center;padding:2.5rem 1rem 3rem;
    color:var(--ink-soft);font-size:0.85rem;
  }
  footer a{color:var(--ink-soft);}
  code{background:#f0ece0;padding:0.1rem 0.35rem;border-radius:4px;font-size:0.85em;}

  .inline-form{
    margin-top:1rem;
    padding:1rem 1.1rem;
    background:#fbfaf6;
    border:1px solid var(--line);
    border-radius:10px;
    display:none;
  }
  .inline-form.open{display:block;}
  .inline-form h3{margin:0 0 0.8rem;font-size:1rem;color:var(--accent-dark);}
  .form-row{margin-bottom:0.75rem;}
  .form-row label{
    display:block;font-size:0.82rem;font-weight:600;
    color:var(--ink-soft);margin-bottom:0.25rem;
  }
  .form-row input[type=text], .form-row input[type=number], .form-row select, .form-row textarea{
    width:100%;padding:0.5rem 0.6rem;border:1px solid var(--line);
    border-radius:7px;font-size:0.92rem;font-family:inherit;background:#fff;color:var(--ink);
  }
  .form-row input:focus, .form-row select:focus, .form-row textarea:focus{
    outline:2px solid var(--focus);outline-offset:1px;
  }
  .form-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 1rem;}
  @media (max-width:600px){.form-grid{grid-template-columns:1fr;}}
  .form-msg{font-size:0.85rem;margin-top:0.5rem;}
  .form-msg.ok{color:var(--ok);}
  .form-msg.err{color:#7a2020;}
  .toggle-row{display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:0.9rem;}
`;

const PAGE_BODY = `
<div class="hero">
  <div class="hero-inner">
    <img class="hero-photo" id="hero-photo-img" title="Steve and Shaun's D20" src="https://lh3.googleusercontent.com/d/16mrfB-wy8SNgm7s0Uix8xaJ4ViozjkXt=w400" alt="Dragon curled on a D20">
    <h1>GROGNARD CON</h1>
    <p class="tagline">Steve's 50th Birthday Gaming Weekend</p>
    <p class="meta">October 23&ndash;25, 2026 &middot; Mill Creek Point, Pine Ridge, KY</p>
  </div>
</div>

<nav class="tabs" id="tabnav">
  <a href="#location">Location</a>
  <a href="#attendees">Attendees</a>
  <a href="#meals">Meals</a>
  <a href="#gaming">Gaming Schedule</a>
  <a href="#games">Game Submissions and Signups</a>
  <a href="#dietary">Dietary Restrictions</a>
</nav>

<main>

  <section id="location">
    <h2>Location &amp; Dates</h2>
    <p class="section-sub">Where we're gathering, and when.</p>
    <div class="grid-2">
      <div class="card">
        <div class="loc-detail">
          <div><strong>Dates:</strong> Friday, October 23 &ndash; Sunday, October 25, 2026</div>
          <div><strong>Venue:</strong> Mill Creek Point</div>
          <div><strong>Address:</strong> 214 Rocky Hollow Resort Rd., Pine Ridge, KY 41360</div>
          <div><strong>Check-in:</strong> Friday 4:00 PM</div>
          <div><strong>Check-out:</strong> Sunday 10:00 AM <em>(pending extension)</em></div>
        </div>
        <div class="btn-row">
          <a class="btn" href="https://www.google.com/maps/search/?api=1&query=214+Rocky+Hollow+Resort+Rd,+Pine+Ridge,+KY+41360" target="_blank" rel="noopener">Get Directions</a>
        </div>
      </div>
      <div class="card" id="cabin-photo-card">
        <img class="cabin-photo" src="https://lh3.googleusercontent.com/d/1FBny_apHMz26_ia5vmP38JN91hGx0UVF=w800" alt="Mill Creek Point cabin">
      </div>
    </div>
  </section>

  <section id="attendees">
    <h2>Attendees</h2>
    <p class="section-sub">Full guest list. RSVP changes go through Shaun. Dietary notes shown here come from what people enter below.</p>
    <div class="card">
      <div id="attendees-wrap" class="table-wrap"><div class="loading">Loading attendee list&hellip;</div></div>
      <div class="status-line" id="attendees-status"></div>
      <div class="toggle-row">
        <button class="btn secondary" onclick="jumpToDietaryForm()" type="button">+ Add / Update Your Dietary Notes</button>
      </div>
    </div>
  </section>

  <section id="meals">
    <h2>Meal Schedule</h2>
    <p class="section-sub">Who's cooking what, and when.</p>
    <div class="callout">
      <strong>House rules:</strong>
      <ul>
        <li>If you're on a meal team below, that meal is your team's job &mdash; plan it, shop for it, and cook it.</li>
        <li>Everyone brings their own snacks and beverages between meals.</li>
        <li>Check the Dietary Restrictions tab before you shop!</li>
      </ul>
    </div>
    <div class="card">
      <div id="meals-wrap" class="table-wrap"><div class="loading">Loading meal schedule&hellip;</div></div>
      <div class="status-line" id="meals-status"></div>
      <div class="toggle-row">
        <button class="btn" onclick="toggleForm('meal-form')" type="button">+ Say What You're Making</button>
      </div>
      <form class="inline-form" id="meal-form" onsubmit="return handleUpdateMeal(event)">
        <h3>Say What You're Making</h3>
        <div class="form-grid">
          <div class="form-row">
            <label for="ml-slot">Which meal are you on?</label>
            <select id="ml-slot" required>
              <option value="">Choose one&hellip;</option>
              <option value="Friday|Dinner">Friday Dinner</option>
              <option value="Saturday|Breakfast">Saturday Breakfast</option>
              <option value="Saturday|Lunch">Saturday Lunch</option>
              <option value="Saturday|Dinner">Saturday Dinner</option>
              <option value="Saturday|Dessert">Saturday Dessert</option>
              <option value="Sunday|Breakfast">Sunday Breakfast</option>
            </select>
          </div>
          <div class="form-row">
            <label for="ml-menu">What are you making?</label>
            <input type="text" id="ml-menu" placeholder="e.g. Pancakes and bacon" required>
          </div>
        </div>
        <button class="btn" type="submit">Save</button>
        <div class="form-msg" id="ml-msg"></div>
      </form>
    </div>
  </section>

  <section id="gaming">
    <h2>Gaming Schedule</h2>
    <p class="section-sub">Friday evening and all day Saturday &mdash; no gaming Sunday (travel day).</p>
    <div class="card">
      <div id="gaming-wrap" class="table-wrap"><div class="loading">Loading gaming schedule&hellip;</div></div>
      <div class="status-line" id="gaming-status"></div>
    </div>
  </section>

  <section id="games">
    <h2>Game Submissions and Signups</h2>
    <p class="section-sub">Running a game? Add it below. Want to play? Sign yourself up. Everything here happens right on this page.</p>
    <div class="card">
      <div id="games-wrap" class="table-wrap"><div class="loading">Loading game submissions&hellip;</div></div>
      <div class="status-line" id="games-status"></div>
      <div class="toggle-row">
        <button class="btn" onclick="toggleForm('addgame-form')" type="button">+ Add a Game</button>
        <button class="btn secondary" onclick="toggleForm('signup-form')" type="button">+ Sign Up for a Game</button>
      </div>

      <form class="inline-form" id="addgame-form" onsubmit="return handleAddGame(event)">
        <h3>Add a Game</h3>
        <div class="form-grid">
          <div class="form-row">
            <label for="ag-title">Title</label>
            <input type="text" id="ag-title" required>
          </div>
          <div class="form-row">
            <label for="ag-system">System</label>
            <input type="text" id="ag-system" placeholder="e.g. D&amp;D 5e, Catan, Warhammer" required>
          </div>
          <div class="form-row">
            <label for="ag-type">Type</label>
            <select id="ag-type" required>
              <option value="">Choose one&hellip;</option>
              <option>RPG</option>
              <option>Board Game</option>
              <option>Card Game</option>
              <option>Wargame / Miniatures</option>
              <option>Party Game</option>
              <option>Other</option>
            </select>
          </div>
          <div class="form-row">
            <label for="ag-slot">Day / Time Slot <span style="font-weight:400;">(2 games max per slot)</span></label>
            <select id="ag-slot" required>
              <option value="">Choose one&hellip;</option>
              <option value="Friday 8:00 PM – Midnight">Friday 8:00 PM – Midnight</option>
              <option value="Saturday 10:00 AM – 2:00 PM">Saturday 10:00 AM – 2:00 PM</option>
              <option value="Saturday 2:00 PM – 6:00 PM">Saturday 2:00 PM – 6:00 PM</option>
              <option value="Saturday 6:00 PM – 10:00 PM">Saturday 6:00 PM – 10:00 PM</option>
            </select>
            <div id="ag-slot-counts" style="font-size:0.8rem;color:var(--ink-soft);margin-top:0.3rem;"></div>
          </div>
          <div class="form-row">
            <label for="ag-time">Time Allotted</label>
            <input type="text" id="ag-time" placeholder="e.g. 2 hours" required>
          </div>
          <div class="form-row">
            <label for="ag-max">Max Players</label>
            <input type="number" id="ag-max" min="1" required>
          </div>
          <div class="form-row">
            <label for="ag-host">Hosted By</label>
            <input type="text" id="ag-host" required>
          </div>
        </div>
        <div class="form-row">
          <label for="ag-desc">Description</label>
          <textarea id="ag-desc" rows="3" required></textarea>
        </div>
        <button class="btn" type="submit">Submit Game</button>
        <div class="form-msg" id="ag-msg"></div>
      </form>

      <form class="inline-form" id="signup-form" onsubmit="return handleSignUp(event)">
        <h3>Sign Up for a Game</h3>
        <div class="form-row">
          <label for="su-game">Game</label>
          <select id="su-game" required><option value="">Loading games&hellip;</option></select>
        </div>
        <div class="form-row">
          <label for="su-name">Your Name</label>
          <input type="text" id="su-name" required>
        </div>
        <button class="btn" type="submit">Sign Me Up</button>
        <div class="form-msg" id="su-msg"></div>
      </form>
    </div>
  </section>

  <section id="dietary">
    <h2>Dietary Restrictions</h2>
    <p class="section-sub">Add yours so meal teams know what to plan around before they shop.</p>
    <div class="card">
      <div id="dietary-wrap" class="table-wrap"><div class="loading">Loading dietary notes&hellip;</div></div>
      <div class="status-line" id="dietary-status"></div>
      <div class="toggle-row">
        <button class="btn" onclick="toggleForm('dietary-form')" type="button">+ Add Your Dietary Notes</button>
      </div>
      <form class="inline-form" id="dietary-form" onsubmit="return handleAddDietary(event)">
        <h3>Add Your Dietary Notes</h3>
        <div class="form-row">
          <label for="di-name">Your Name</label>
          <input type="text" id="di-name" required>
        </div>
        <div class="form-row">
          <label for="di-notes">Restrictions / Allergies / Notes</label>
          <textarea id="di-notes" rows="2" required></textarea>
        </div>
        <button class="btn" type="submit">Save</button>
        <div class="form-msg" id="di-msg"></div>
      </form>
    </div>
  </section>


</main>

<footer>
  GROGNARD CON &middot; Steve's 50th Birthday Gaming Weekend &middot; Data refreshes automatically.<br>
  Questions? Ask Shaun. &middot; <a href="https://docs.google.com/spreadsheets/d/15vVAbtW0OFjFSM4CQVp8r3gQGUxqmIy236H-kKWt_JM/edit" target="_blank" rel="noopener">Organizer: view raw data sheet</a>
</footer>
`;

const PAGE_SCRIPT = `
const SHEET_ID = "15vVAbtW0OFjFSM4CQVp8r3gQGUxqmIy236H-kKWt_JM";
function csvUrl(tab){
  return "https://docs.google.com/spreadsheets/d/" + SHEET_ID + "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(tab);
}

// --- Minimal RFC4180-ish CSV parser (handles quoted fields, embedded commas/newlines/escaped quotes) ---
function parseCSV(text){
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (inQuotes){
      if (c === '"'){
        if (text[i+1] === '"'){ field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += c;
      }
    } else {
      if (c === '"'){ inQuotes = true; }
      else if (c === ','){ row.push(field); field = ""; }
      else if (c === '\\n'){ row.push(field); rows.push(row); row = []; field = ""; }
      else if (c === '\\r'){ /* skip */ }
      else { field += c; }
    }
  }
  if (field.length || row.length){ row.push(field); rows.push(row); }
  return rows;
}

// Finds the header row matching expected column names, returns array of row-objects after it
// (skips title/subtitle rows above the real table, stops at first fully-blank row after data starts)
function extractTable(rows, expectedHeaders){
  let headerIdx = -1;
  for (let i = 0; i < rows.length; i++){
    const cells = rows[i].map(c => (c||"").trim());
    // Google's CSV export sometimes glues sparse title/subtitle rows onto the
    // first cell of the real header row (seen on wider tables). Match on an
    // exact cell, or a cell that *ends with* the expected header text, so a
    // corrupted leading cell doesn't break header detection.
    const matches = expectedHeaders.every(h => cells.some(c => c === h || c.endsWith(h)));
    if (matches){ headerIdx = i; break; }
  }
  if (headerIdx === -1) return { headers: [], data: [] };
  // Use the known-good expected header text (not the raw cell, which may be
  // corrupted by the glomming described above) so downstream lookups like
  // r["Title"] always work.
  const headers = expectedHeaders.slice();
  const data = [];
  for (let i = headerIdx + 1; i < rows.length; i++){
    const cells = rows[i];
    const allBlank = cells.every(c => !(c||"").trim());
    if (allBlank) break;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (cells[idx] || "").trim(); });
    data.push(obj);
  }
  return { headers, data };
}

function esc(s){
  return (s === undefined || s === null ? "" : String(s))
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

async function loadTab(tab, expectedHeaders){
  const res = await fetch(csvUrl(tab), { cache: "no-store" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const text = await res.text();
  if (text.trim().startsWith("<")) throw new Error("not shared publicly");
  const rows = parseCSV(text);
  return extractTable(rows, expectedHeaders);
}

function renderTable(wrapId, headers, data, rowFn){
  const wrap = document.getElementById(wrapId);
  if (!data.length){
    wrap.innerHTML = '<div class="loading">Nothing here yet.</div>';
    return;
  }
  let html = "<table><thead><tr>";
  headers.forEach(h => html += "<th>" + esc(h) + "</th>");
  html += "</tr></thead><tbody>";
  data.forEach(row => { html += rowFn(row); });
  html += "</tbody></table>";
  wrap.innerHTML = html;
}

function setStatus(id, ok, extra){
  const el = document.getElementById(id);
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
  if (ok){
    el.innerHTML = 'Synced ' + timeStr + '. <button onclick="refreshAll()">Refresh now</button>';
  } else {
    el.innerHTML = '<span class="error-box">Live data isn\\'t showing yet &mdash; ask Shaun to check the Sheet\\'s sharing settings (General access &rarr; Anyone with the link). ' + (extra||'') + '</span> <button onclick="refreshAll()">Try again</button>';
  }
}

async function loadDietaryMap(){
  try{
    const { data } = await loadTab("DietaryRestrictions", ["Name","Restrictions / Allergies / Notes"]);
    const map = {};
    data.forEach(r => {
      const key = (r["Name"] || "").trim().toLowerCase();
      if (!key) return;
      const note = (r["Restrictions / Allergies / Notes"] || "").trim();
      if (!note) return;
      map[key] = map[key] ? map[key] + "; " + note : note;
    });
    return map;
  } catch(e){
    return {};
  }
}

async function loadAttendees(){
  try{
    const [{ data }, dietaryMap] = await Promise.all([
      loadTab("Attendees", ["Name","Status","Notes"]), loadDietaryMap()
    ]);
    const headers = ["Name","Status","Notes","Dietary Restrictions"];
    renderTable("attendees-wrap", headers, data, r => {
      const pillClass = r.Status.toLowerCase() === "confirmed" ? "confirmed" : "maybe";
      const diet = dietaryMap[(r.Name || "").trim().toLowerCase()] || "—";
      return "<tr><td>" + esc(r.Name) + "</td><td><span class='pill " + pillClass + "'>" + esc(r.Status) + "</span></td><td>" + esc(r.Notes) +
        "</td><td>" + esc(diet) + "</td></tr>";
    });
    setStatus("attendees-status", true);
  } catch(e){
    document.getElementById("attendees-wrap").innerHTML = "";
    setStatus("attendees-status", false);
  }
}

function jumpToDietaryForm(){
  document.getElementById("dietary-form").classList.add("open");
  document.getElementById("dietary").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadMeals(){
  try{
    const headers = ["Day","Meal","Team (responsible for cooking)","Menu / Notes"];
    const { data } = await loadTab("MealSchedule", headers);
    renderTable("meals-wrap", headers, data, r =>
      "<tr><td>" + esc(r["Day"]) + "</td><td>" + esc(r["Meal"]) + "</td><td>" + esc(r["Team (responsible for cooking)"]) + "</td><td>" + esc(r["Menu / Notes"]) + "</td></tr>"
    );
    setStatus("meals-status", true);
  } catch(e){
    document.getElementById("meals-wrap").innerHTML = "";
    setStatus("meals-status", false);
  }
}

async function loadGaming(){
  try{
    const headers = ["Day","Time","Block","Notes"];
    const { data } = await loadTab("GamingSchedule", headers);
    renderTable("gaming-wrap", headers, data, r =>
      "<tr><td>" + esc(r["Day"]) + "</td><td>" + esc(r["Time"]) + "</td><td>" + esc(r["Block"]) + "</td><td>" + esc(r["Notes"]) + "</td></tr>"
    );
    setStatus("gaming-status", true);
  } catch(e){
    document.getElementById("gaming-wrap").innerHTML = "";
    setStatus("gaming-status", false);
  }
}

let latestGames = [];

async function loadSignupsMap(){
  // Signups tab is created lazily by the backend on first submission — may not exist yet.
  try{
    const { data } = await loadTab("Signups", ["Game Title","Player Name"]);
    const map = {};
    data.forEach(r => {
      const key = (r["Game Title"] || "").trim().toLowerCase();
      if (!key) return;
      if (!map[key]) map[key] = [];
      const name = (r["Player Name"] || "").trim();
      if (name) map[key].push(name);
    });
    return map;
  } catch(e){
    return {};
  }
}

async function loadGames(){
  try{
    const headers = ["Title","System","Type","Description","Time Allotted","Max Players","Hosted By","Day / Time Slot","Signed-Up Players"];
    const [{ data }, signupsMap] = await Promise.all([ loadTab("GameLibrary", headers), loadSignupsMap() ]);

    data.forEach(r => {
      const key = (r["Title"] || "").trim().toLowerCase();
      const original = (r["Signed-Up Players"] || "").split(",").map(s => s.trim()).filter(Boolean);
      const fromSignups = signupsMap[key] || [];
      const combined = Array.from(new Set(original.concat(fromSignups)));
      r["Signed-Up Players"] = combined.join(", ");
    });

    latestGames = data;
    populateGameDropdown(data);
    updateSlotCounts(data);

    renderTable("games-wrap", headers, data, r =>
      "<tr><td>" + esc(r["Title"]) + "</td><td>" + esc(r["System"]) + "</td><td>" + esc(r["Type"]) + "</td><td>" + esc(r["Description"]) +
      "</td><td>" + esc(r["Time Allotted"]) + "</td><td>" + esc(r["Max Players"]) + "</td><td>" + esc(r["Hosted By"]) +
      "</td><td>" + esc(r["Day / Time Slot"]) + "</td><td>" + esc(r["Signed-Up Players"]) + "</td></tr>"
    );
    setStatus("games-status", true);
  } catch(e){
    document.getElementById("games-wrap").innerHTML = "";
    setStatus("games-status", false);
  }
}

function populateGameDropdown(games){
  const sel = document.getElementById("su-game");
  if (!sel) return;
  const current = sel.value;
  if (!games.length){
    sel.innerHTML = '<option value="">No games added yet</option>';
    return;
  }
  sel.innerHTML = '<option value="">Choose a game&hellip;</option>' +
    games.map(g => '<option value="' + esc(g["Title"]) + '">' + esc(g["Title"]) + (g["Hosted By"] ? " (hosted by " + esc(g["Hosted By"]) + ")" : "") + '</option>').join("");
  if (current) sel.value = current;
}

const SLOT_CAP = 2;
const ALL_SLOTS = [
  "Friday 8:00 PM – Midnight",
  "Saturday 10:00 AM – 2:00 PM",
  "Saturday 2:00 PM – 6:00 PM",
  "Saturday 6:00 PM – 10:00 PM"
];

function slotCounts(games){
  const counts = {};
  ALL_SLOTS.forEach(s => counts[s] = 0);
  games.forEach(g => {
    const slot = (g["Day / Time Slot"] || "").trim();
    if (slot in counts) counts[slot]++;
  });
  return counts;
}

function updateSlotCounts(games){
  const counts = slotCounts(games);
  const sel = document.getElementById("ag-slot");
  const noteEl = document.getElementById("ag-slot-counts");
  if (sel){
    Array.from(sel.options).forEach(opt => {
      if (!opt.value) return;
      const n = counts[opt.value] || 0;
      const full = n >= SLOT_CAP;
      opt.disabled = full;
      opt.textContent = opt.value + (full ? " — FULL" : " (" + n + "/" + SLOT_CAP + ")");
    });
  }
  if (noteEl){
    noteEl.textContent = "Friday: " + counts[ALL_SLOTS[0]] + "/" + SLOT_CAP +
      "  ·  Sat 10-2: " + counts[ALL_SLOTS[1]] + "/" + SLOT_CAP +
      "  ·  Sat 2-6: " + counts[ALL_SLOTS[2]] + "/" + SLOT_CAP +
      "  ·  Sat 6-10: " + counts[ALL_SLOTS[3]] + "/" + SLOT_CAP;
  }
}

async function loadDietary(){
  try{
    const headers = ["Name","Restrictions / Allergies / Notes"];
    const { data } = await loadTab("DietaryRestrictions", headers);
    renderTable("dietary-wrap", headers, data, r =>
      "<tr><td>" + esc(r["Name"]) + "</td><td>" + esc(r["Restrictions / Allergies / Notes"]) + "</td></tr>"
    );
    setStatus("dietary-status", true);
  } catch(e){
    document.getElementById("dietary-wrap").innerHTML = "";
    setStatus("dietary-status", false);
  }
}

function refreshAll(){
  loadAttendees();
  loadMeals();
  loadGaming();
  loadGames();
  loadDietary();
}

refreshAll();
setInterval(refreshAll, 60000);

// ---------------------------------------------------------------------
// On-page forms: submit straight to the Apps Script backend, no Sheet
// access required by guests.
// ---------------------------------------------------------------------
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxLI8wXbngHdb6Q1PpbMK5FdexwSyJDXua9ju0kZ3yvfb583SO4qLlTlsP_694CFQ4R7g/exec";

function backendConnected(){
  return APPS_SCRIPT_URL && APPS_SCRIPT_URL.indexOf("PASTE_") !== 0;
}

async function submitToBackend(payload){
  if (!backendConnected()){
    throw new Error("The form backend isn't connected yet — ask Shaun to finish the one-time setup.");
  }
  const res = await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  let data = { ok: true };
  try { data = await res.json(); } catch(e){ /* some Apps Script responses aren't readable cross-origin; assume success */ }
  if (data && data.ok === false) throw new Error(data.error || "Something went wrong.");
  return data;
}

function toggleForm(id){
  document.getElementById(id).classList.toggle('open');
}

function showFormMsg(id, ok, text){
  const el = document.getElementById(id);
  el.className = "form-msg " + (ok ? "ok" : "err");
  el.textContent = text;
}

async function handleAddGame(evt){
  evt.preventDefault();
  const btn = evt.target.querySelector('button[type=submit]');
  const slot = document.getElementById("ag-slot").value;
  const counts = slotCounts(latestGames);
  if ((counts[slot] || 0) >= SLOT_CAP){
    showFormMsg("ag-msg", false, "That slot already has " + SLOT_CAP + " games — pick a different one.");
    return false;
  }
  btn.disabled = true;
  try{
    await submitToBackend({
      action: "addGame",
      title: document.getElementById("ag-title").value.trim(),
      system: document.getElementById("ag-system").value.trim(),
      type: document.getElementById("ag-type").value,
      description: document.getElementById("ag-desc").value.trim(),
      timeAllotted: document.getElementById("ag-time").value.trim(),
      maxPlayers: document.getElementById("ag-max").value,
      hostedBy: document.getElementById("ag-host").value.trim(),
      slot: slot
    });
    showFormMsg("ag-msg", true, "Added! It'll show in the table above in a few seconds.");
    evt.target.reset();
    setTimeout(loadGames, 2500);
    setTimeout(loadGames, 8000);
  } catch(e){
    showFormMsg("ag-msg", false, e.message);
  } finally {
    btn.disabled = false;
  }
  return false;
}

async function handleSignUp(evt){
  evt.preventDefault();
  const btn = evt.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try{
    const game = document.getElementById("su-game").value;
    if (!game) throw new Error("Pick a game first.");
    await submitToBackend({
      action: "signUp",
      gameTitle: game,
      playerName: document.getElementById("su-name").value.trim()
    });
    showFormMsg("su-msg", true, "You're signed up! It'll show in the table above in a few seconds.");
    document.getElementById("su-name").value = "";
    setTimeout(loadGames, 2500);
    setTimeout(loadGames, 8000);
  } catch(e){
    showFormMsg("su-msg", false, e.message);
  } finally {
    btn.disabled = false;
  }
  return false;
}

async function handleAddDietary(evt){
  evt.preventDefault();
  const btn = evt.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try{
    await submitToBackend({
      action: "addDietary",
      name: document.getElementById("di-name").value.trim(),
      notes: document.getElementById("di-notes").value.trim()
    });
    showFormMsg("di-msg", true, "Saved! It'll show in the table above (and in the Attendees list) in a few seconds.");
    evt.target.reset();
    setTimeout(() => { loadDietary(); loadAttendees(); }, 2500);
    setTimeout(() => { loadDietary(); loadAttendees(); }, 8000);
  } catch(e){
    showFormMsg("di-msg", false, e.message);
  } finally {
    btn.disabled = false;
  }
  return false;
}

async function handleUpdateMeal(evt){
  evt.preventDefault();
  const btn = evt.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try{
    const slot = document.getElementById("ml-slot").value;
    if (!slot){ throw new Error("Pick which meal you're on."); }
    const [day, meal] = slot.split("|");
    await submitToBackend({
      action: "updateMeal",
      day: day,
      meal: meal,
      menu: document.getElementById("ml-menu").value.trim()
    });
    showFormMsg("ml-msg", true, "Saved! It'll show in the schedule above in a few seconds.");
    evt.target.reset();
    setTimeout(loadMeals, 2500);
    setTimeout(loadMeals, 8000);
  } catch(e){
    showFormMsg("ml-msg", false, e.message);
  } finally {
    btn.disabled = false;
  }
  return false;
}

// active tab highlight
const navLinks = document.querySelectorAll('nav.tabs a');
const sections = document.querySelectorAll('main section');
window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach(s => {
    if (window.scrollY >= s.offsetTop - 90) current = s.id;
  });
  navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
}, { passive: true });
`;

export default function GrognardConPage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PAGE_STYLE }} />
      <div dangerouslySetInnerHTML={{ __html: PAGE_BODY }} />
      <script dangerouslySetInnerHTML={{ __html: PAGE_SCRIPT }} />
    </>
  );
}
