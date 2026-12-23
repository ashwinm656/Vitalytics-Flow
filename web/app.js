import {
  createElement,
  Home,
  ChartNoAxesCombined,
  UsersRound,
  Box,
  Settings2,
  Sparkles,
  Database,
  Waypoints,
  CalendarDays,
  ChevronRight,
  ArrowRight,
  Hospital,
  Menu,
  X,
  Clock3,
  Activity,
  PanelLeft,
  Download,
  Info,
  Play,
  Pause,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  ArrowUpRight,
  ArrowDownToLine,
  SlidersHorizontal,
  Upload,
  FileText,
  Search,
  Send,
  Check,
  Cloud,
  KeyRound,
  HeartPulse,
  BedDouble,
  MousePointer2,
  CircleHelp,
  FlaskConical,
  Layers,
  BookOpen,
  ChartColumn,
  NotebookText,
  ChevronDown,
  LogOut,
} from "lucide";
import { createTeam } from "./team.js";
import { createScene } from "./scene.js";
const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)];
const icons = {
  Home,
  ChartNoAxesCombined,
  UsersRound,
  Box,
  Settings2,
  Sparkles,
  Database,
  Waypoints,
  CalendarDays,
  ChevronRight,
  ArrowRight,
  Hospital,
  Menu,
  X,
  Clock3,
  Activity,
  PanelLeft,
  Download,
  Info,
  Play,
  Pause,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  ArrowUpRight,
  ArrowDownToLine,
  SlidersHorizontal,
  Upload,
  FileText,
  Search,
  Send,
  Check,
  Cloud,
  KeyRound,
  HeartPulse,
  BedDouble,
  MousePointer2,
  CircleHelp,
  FlaskConical,
  Layers,
  BookOpen,
  ChartColumn,
  NotebookText,
  ChevronDown,
  LogOut,
};
const icon = (n, size = 18) =>
  createElement(icons[n], { width: size, height: size, "stroke-width": 1.85 })
    .outerHTML;
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const num = (x, n = 1) =>
  x == null
    ? "—"
    : Number(x).toLocaleString("en-US", { maximumFractionDigits: n });
const money = (x) => "$" + num(x, 0);
const pad = (x) => String(x).padStart(2, "0");
const time = (m) =>
  pad(Math.floor(m / 60) % 24) + ":" + pad(Math.floor(m % 60));
const dateLabel = (d) =>
  new Date(d + "T12:00").toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    day: "numeric",
  });
const btn = (id, t, i, cls = "") =>
  `<button type="button" class="btn ${cls}" data-act="${id}">${i ? icon(i, 16) : ""}${esc(t)}</button>`;
const toggle = (id, i, t, cls = "") =>
  `<button type="button" class="icon ${cls}" data-act="${id}" title="${t}" aria-label="${t}">${icon(i, 17)}</button>`;
const link = (id, t, i, cls = "") =>
  `<a class="btn ${cls}" href="#${id}">${i ? icon(i, 16) : ""}${t}</a>`;
const pill = (s, c = "") => `<span class="pill ${c}">${esc(s)}</span>`;
const title = (h, t, controls = "") =>
  `<div class="intro"><div><h1>${h}</h1><p>${t}</p></div><div class="row">${controls}</div></div>`;
const heading = (h, t = "") =>
  `<div class="row between"><h2>${h}</h2>${t}</div>`;
const note = (s) => `<div class="notice">${s}</div>`;
const names = {
  groq: "Groq",
  openai: "OpenAI",
  gemini: "Google Gemini",
  nixtla: "Nixtla TimeGPT",
  azure: "Azure Blob Storage",
};
const pages = {
  home: ["Home", "Home"],
  dashboard: ["Analytics", "ChartNoAxesCombined"],
  twin: ["Digital twin", "Box"],
  cohorts: ["Patient cohorts", "UsersRound"],
  team: ["Agent team", "Waypoints"],
  copilot: ["AI copilot", "Sparkles"],
  data: ["Data & reports", "Database"],
  settings: ["Connections", "Settings2"],
};
const state = {
  provider: "groq",
  checks: {},
  mode: "base",
  minute: 17 * 60 + 40,
  speed: 5,
  playing: false,
  chat: [],
  query:
    "SELECT substr(ts,12,2) AS hour, ROUND(AVG(arrivals), 2) AS mean_arrivals\nFROM hourly GROUP BY hour ORDER BY hour",
  age: "All",
  shift: "All",
};
let evaluation,
  overview,
  config,
  result,
  projection,
  scene,
  cleanup,
  toastTimer,
  busy = false;
const page = () =>
  Object.hasOwn(pages, location.hash.slice(1))
    ? location.hash.slice(1)
    : "home";
function toast(t) {
  const el = $("#notice");
  el.textContent = t;
  el.classList.add("open");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("open"), 6000);
}
function modal(h, content, locked = false) {
  const d = $("dialog");
  d.innerHTML = `<div class="stack">${heading(h, locked ? "" : toggle("close", "X", "Close"))}${content}</div>`;
  d.oncancel = (e) => {
    if (locked) e.preventDefault();
  };
  if (!d.open) d.showModal();
}
const backend = document.documentElement.dataset.api || "";
const sessionKey = "vitalytics-flow-session";
let session = "", preview = Boolean(backend);
if (backend) {
  try { session = sessionStorage.getItem(sessionKey) || ""; } catch {}
}
function remember(value) {
  if (!backend || !value) return;
  session = value;
  try { sessionStorage.setItem(sessionKey, value); } catch {}
}
async function api(path, body, raw = false, startup = false) {
  if (preview && !startup) throw Error("The server is starting. Please try again shortly.");
  const r = await fetch(backend + "/api/" + path, {
    ...(backend ? {credentials:"omit", cache:"no-store"} : {}),
    ...(startup ? {signal: AbortSignal.timeout(80000)} : {}),
    method: body === undefined ? "GET" : "POST",
    headers: {
      "X-Flow": "1",
      ...(session ? {"X-Flow-Session": session} : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  remember(r.headers.get("X-Flow-Session"));
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== "login") signIn();
    throw Error(
      err.detail || "Service unavailable. Restart the server and retry.",
    );
  }
  return raw ? r.blob() : r.json();
}
function signIn() {
  modal(
    "Private workspace",
    `<form id="login" class="stack"><label>Workspace password<input type="password" name="password" autocomplete="current-password" required></label><p id="pwerror"></p><button type="button" class="btn primary">Open workspace</button></form>`,
    true,
  );
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("login", { password: e.target.password.value });
      location.reload();
    } catch (err) {
      $("#pwerror").textContent = err.message;
    }
  };
}
function download(blob, name) {
  const el = document.createElement("a");
  el.href = URL.createObjectURL(blob);
  el.download = name;
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 60000);
}
const demo = () => overview.meta.kind === "demo";
const src = () =>
  demo()
    ? "Iowa · Historical"
    : overview.meta.kind === "visits"
      ? "Imported visits"
      : "Imported counts";
const day = () => overview.day.day;
const settings = () => result?.settings ?? { day: day() };
const sourceDate = () =>
  settings().forecast && projection ? projection.start.slice(0, 10) : day();
const selected = () => result?.[state.mode];
async function refresh(date) {
  const data = await api(
    "overview" + (date ? "?day=" + encodeURIComponent(date) : ""),
  );
  team.reset();
  overview = data;
  evaluation = null;
  result = null;
  state.mode = "base";
  state.playing = false;
  if (
    data.day.hours === 24 &&
    data.day.arrivals > 0 &&
    data.day.arrivals <= 2000
  )
    result = await api("simulate", { day: day() });
}
function sidebar() {
  $("aside").innerHTML =
    `<div class="brand"><img src="./mark.svg" alt="">Vitalytics<span class="flowtag">Flow</span>${toggle("closemenu", "X", "Close menu", "mobile")}</div>
 <nav>${Object.entries(pages)
   .filter(([k]) => k !== "settings")
   .map(
     ([key, [label, i]], j) =>
       `${j === 0 ? '<span class="label">Workspace</span>' : j === 4 ? '<span class="label">Tools</span>' : ""}<a href="#${key}" class="${key === page() ? "active" : ""}" ${key === page() ? 'aria-current="page"' : ""}>${icon(i, 19)}${label}</a>`,
   )
   .join("")}</nav>
 <div class="sidebottom"><div class="cloudstate"><div class="row">${icon("Cloud", 17)}<b>Hosted AI</b></div><p>${preview ? "Connecting to the server…" : config.services[state.provider].configured ? names[state.provider] + " key configured" : "One chat key enables the team and copilot."}</p><a class="plain" style="padding:0" href="#settings">Manage APIs ${icon("ArrowRight", 14)}</a></div>
 <a class="${page() === "settings" ? "active" : ""}" href="#settings">${icon("Settings2")} Connections</a>
 ${config.locked ? btn("logout", "Sign out", "LogOut") : ""}
 <div class="credit" aria-label="Developed by Ashwin Mullidaran">Developed by <b>Ashwin Mullidaran</b></div></div>`;
  $("header").innerHTML =
    `<div class="crumb">${toggle("openmenu", "Menu", "Open menu", "mobile")}${icon("Hospital", 19)}<span>Emergency department</span>${icon("ChevronRight", 15)}<b>${pages[page()][0]}</b></div><div class="row"><span class="pill gray headtag">${src()}</span>
 <div class="datepick">${icon("CalendarDays", 16)}<select id="date" aria-label="Choose historical day">${overview.history
   .slice()
   .reverse()
   .map(
     (d) =>
       `<option value="${d.day}" ${d.day === day() ? "selected" : ""}>${dateLabel(d.day)}${d.hours === 24 ? "" : " · partial"}</option>`,
   )
   .join(
     "",
   )}</select></div>${toggle("guide", "CircleHelp", "How it works", "headerhelp")}</div>`;
}
function spark(a, col) {
  if (!a?.length) return "";
  const max = Math.max(...a, 1),
    min = Math.min(...a);
  const points = a
    .map((v, i) =>
      [
        (i / (a.length - 1)) * 100,
        34 - ((v - min) / (max - min || 1)) * 28,
      ].join(","),
    )
    .join(" ");
  return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,40 ${points} 100,40" fill="${col}" opacity=".085"/><polyline points="${points}" stroke="${col}" fill="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function metric(name, value, unit, detail, i, col = "", line = null) {
  return `<div class="metric"><div class="row"><span class="symbol ${col}">${icon(i, 19)}</span>${esc(name)}</div><div class="num">${esc(value)}<span>${esc(unit)}</span></div><small>${esc(detail)}</small>${spark(line, { blue: "#498be2", purple: "#9472d8", orange: "#e38b4a" }[col] || "#0a9b8b")}</div>`;
}
function chart(vals, labels, alt = null) {
  const max = Math.max(1, ...vals, ...(alt || [])),
    ceil = Math.ceil(max / 4) * 4;
  return `<div class="chart">${[1, 2, 3, 4].map((n) => `<div class="line" style="bottom:${n * 25}%"><span>${(ceil * n) / 4}</span></div>`).join("")}${vals
    .map((x, i) => {
      const tip =
        labels[i] +
        " · " +
        (x == null ? "Missing" : num(x, 2)) +
        (alt ? " / " + num(alt[i], 2) : "");
      return `<div class="bar" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}"><i class="${!alt && x === max ? "peak" : ""}" style="height:${x === null ? 0 : Math.max(0.8, (x * 100) / ceil)}%;${x === null ? "" : "min-height:1px"}"></i>${alt ? `<i class="alt" style="height:${(alt[i] * 100) / ceil}%"></i>` : ""}${i % Math.ceil(vals.length / 8) === 0 ? `<small>${esc(labels[i])}</small>` : ""}</div>`;
    })
    .join("")}</div>`;
}
const hourlyLabels = () => Array.from({ length: 24 }, (_, i) => pad(i) + ":00");
function hourly() {
  return `<div class="panel"><div class="row between cardtop"><div><h2>Hourly arrivals</h2><small>${dateLabel(day())} · ${overview.day.hours} recorded hours</small></div><div class="legend row"><span><i></i>Arrivals</span><span><i style="background:#00877b"></i>Peak</span></div></div>${chart(overview.hours, hourlyLabels())}</div>`;
}
function table(rows, keys, labels) {
  if (!rows?.length) return "<p>No matching records.</p>";
  keys = keys || Object.keys(rows[0]);
  return `<div class="scroll"><table><thead><tr>${keys.map((k, i) => `<th>${esc(labels?.[i] || k)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${keys.map((k) => `<td>${esc(r[k] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function diff() {
  const d = result.plan.wait - result.base.wait;
  return `${num(Math.abs(d))} min ${d < 0 ? "shorter" : d === 0 ? "change" : "longer"}`;
}
function comparison() {
  if (!result) return empty();
  const { base: a, plan: b } = result;
  return `<div class="panel stack">${heading("Wait comparison", pill("Simulated", "gray"))}<div class="comparison">${[a, b].map((m, i) => `<div><div class="row between compareline"><span>${i ? "Proposed" : "Baseline"}</span><strong>${num(m.wait)} min</strong></div><div class="meter"><i style="width:${(m.wait * 100) / Math.max(a.wait, b.wait, 1)}%"></i></div></div>`).join("")}</div><div class="highlight"><strong>${diff()}</strong><br><span>${b.cost - a.cost >= 0 ? "+" : ""}${money(b.cost - a.cost)} estimated daily cost change</span></div><a class="plain" href="#twin">Compare staffing ${icon("ArrowRight", 16)}</a></div>`;
}
function metrics() {
  let d = overview.day,
    peak = Math.max(...overview.hours.map((x) => x ?? -1));
  const a = result?.base;
  return `<div class="metrics">${metric("Arrivals", num(d.arrivals), "", d.hours === 24 ? "Recorded visits" : "Partial day", "UsersRound", "", overview.hours)}${metric("Peak hour", time(overview.hours.indexOf(peak) * 60), "", peak + " arrivals", "Activity", "blue")}${metric("Mean wait", num(a?.wait), "min", "Simulated baseline", "Clock3", "orange")}${metric("Bay use", num(a?.occupancy), "%", "Simulated baseline", "BedDouble", "purple")}</div>`;
}
function home() {
  return `<div class="hero"><div class="art" id="world"></div><div class="heroarticle"><div class="eyebrow">${icon("Box", 16)} Hospital digital twin</div><h1>Plan the shift.<br><em>See the impact.</em></h1>
 <p>Replay a day in a 3D emergency department. Ask six AI agents to compare staffing plans, wait times and costs.</p>
 <div class="row">${link("twin", "Open digital twin", "Box", "primary")}${link("team", "Agent team", "Waypoints", "secondary")}</div></div><div class="hint">${icon("MousePointer2", 14)} Drag to rotate</div></div>
 <div class="row between"><h2>Daily snapshot</h2><a class="plain" href="#dashboard">View analytics ${icon("ArrowUpRight", 16)}</a></div>${context()}${metrics()}<div class="pair">${hourly()}${comparison()}</div>`;
}
function context() {
  if (!result) return "";
  if (!settings().forecast && overview.meta.filled)
    return note(
      "This import treats unrecorded hours on days with visits as zero arrivals. Demand scale is " +
        settings().demand +
        "%.",
    );
  if (settings().forecast)
    return note(
      "Simulation uses a hosted forecast starting " +
        dateLabel(sourceDate()) +
        ". Arrival charts still show historical observations. " +
        btn("unforecast", "Return to history"),
    );
  return settings().demand === 100
    ? ""
    : note(
        "Scenario volume is " +
          settings().demand +
          "% of recorded demand. Arrival charts show the original counts.",
      );
}
function empty() {
  return `<div class="panel stack"><h2>Choose a complete day for replay</h2><p>Simulation needs 24 hourly counts and 1–2,000 total arrivals. Include zero-count hours explicitly when providing hourly files. For larger networks, filter to one department. Your full import is still available for analytics and SQL.</p>${link("data", "Data & reports", "Database")}</div>`;
}
function forecastView() {
  const f = projection;
  return `<div class="panel stack">${heading("Demand forecast", pill("Hosted · Nixtla"))}<p>TimeGPT receives up to 672 consecutive hourly counts and their starting timestamp, ending at the last record in the dataset. Two API requests generate a forecast and a 24-hour holdout check. Provider charges may apply.</p>
 <div class="row"><select aria-label="Forecast horizon" id="horizon">${[24, 48, 72].map((h) => `<option value="${h}" ${f?.mean.length === h ? "selected" : ""}>Next ${h} hours</option>`).join("")}</select>${btn("forecast", "Run hosted forecast", "Cloud", "primary")}${!config.services.nixtla.configured ? link("settings", "Set up Nixtla", "KeyRound") : ""}</div>
 ${
   f
     ? `<div class="grid3">${metric(
         "Next 24 hours",
         num(
           f.mean.slice(0, 24).reduce((a, b) => a + b, 0),
           0,
         ),
         "",
         "Forecast arrivals",
         "UsersRound",
       )}${metric("TimeGPT error", f.mae, "", "MAE · last 24 hours", "Activity", "blue")}${metric("Week-lag error", f.lag_mae, "", "MAE · same holdout", "Clock3", "purple")}</div>
 <p>${esc(f.model)} · ${f.used} history hours · Starts ${esc(f.start.replace("T", " "))}. The holdout is a single period. Lower mean absolute error is better.</p>${chart(
   f.mean,
   f.mean.map((_, k) => "+" + k + "h"),
 )}
 <div class="row">${btn("forecastcsv", "Export forecast", "Download")}${f.start.endsWith("T00:00:00") ? btn("useforecast", "Simulate first forecast day", "Box", "primary") : "<small>Replay needs a midnight start. Include the final 23:00 hour of the day.</small>"}</div>`
     : ""
 }</div>`;
}
function validationView() {
  const v = evaluation;
  return `<div id="validation" class="panel stack">${heading("Check the baseline across dates", pill("Observed waits required", "gray"))}
 <p>Replay up to 14 complete days with positive measured waits through ${dateLabel(day())}. This uses your applied baseline staffing and service times at 100% of recorded arrivals, even if the current scenario scales demand. Use dates you did not use to tune assumptions.</p>
 <div class="row">${btn("validate", "Evaluate baseline", "FlaskConical")}</div>
 ${
   v
     ? `<div class="grid3">${metric("Daily MAE", num(v.mae, 2), "min", "Mean absolute error", "Clock3")}${metric("Daily MAPE", num(v.mape, 2), "%", "Mean absolute percentage error", "ChartColumn", "purple")}${metric("Within 10%", v.hits + " / " + v.rows.length, "", "Days meeting the target", "Check", "blue")}</div>
 ${table(v.rows, ["day", "arrivals", "measured", "observed", "estimate", "error"], ["Date", "Arrivals", "Waits measured", "Observed min", "Simulated min", "Absolute error %"])}
 <small>Each date counts equally. Partial wait coverage can introduce bias. Passing the 10% threshold here does not establish accuracy elsewhere.</small>`
     : ""
 }</div>`;
}
function dashboard() {
  const d = overview.day,
    hist = overview.history.filter((x) => x.day <= day()).slice(-21);
  return `${title("Department analytics", "Explore observed demand and compare it with simulated capacity.", btn("askbrief", "Summarize with AI", "Sparkles", "primary"))}${context()}${metrics()}<div class="grid2">${hourly()}<div class="panel"><h2>Arrival history</h2><small>Up to 21 recorded days through ${dateLabel(day())}. Gaps are omitted.</small>${chart(
    hist.map((x) => x.arrivals),
    hist.map((x) => x.day.slice(5)),
  )}</div></div>
 ${forecastView()}<div class="pair"><div class="panel stack">${heading("Baseline validation", pill(result?.error_pct == null ? "Unverified" : result.error_pct <= 10 ? "Within 10%" : "Above 10%", result?.error_pct <= 10 && result?.error_pct != null ? "" : "amber"))}
 <p>Observed mean wait <b>${num(d.wait)} min</b> · ${num(d.measured)} measured visits. Simulated baseline <b>${num(result?.base.wait)} min</b>.</p>
 <p>${result?.error_pct == null ? "The 10% comparison needs a positive observed wait for the same day at 100% volume. The Iowa counts have no linked wait times." : `Daily absolute percentage error is <b>${num(result.error_pct)}%</b>. This compares one replay with recorded waits. Check measurement coverage and repeat across held-out dates.`}</p>
 <p>${result ? `The baseline mean wait spans ${result.base.low}–${result.base.high} minutes across the middle 80% of 30 runs. This range reflects simulation randomness only.` : ""}</p></div>${comparison()}</div>${validationView()}`;
}
function cohortView() {
  const rows = overview.cohorts;
  const top = title(
    "Patient cohorts",
    "Compare observed waits, length of stay and disposition by age and arrival shift.",
    btn("cohortcsv", "Export cohorts", "Download"),
  );
  if (!rows.length)
    return (
      top +
      note(
        "Hourly counts cannot establish patient-level outcomes. Upload the visit template with arrival_time, age, provider_time and departure_time.",
      )
    );
  const group = (k, id, label) =>
    `<label>${label}<select id="${id}">${["All", ...new Set(rows.map((x) => x[k]))].map((x) => `<option ${state[id] === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
  const sub = rows.filter(
    (r) =>
      (state.age === "All" || state.age === r.age_band) &&
      (state.shift === "All" || state.shift === r.shift),
  );
  const total = (k) => sub.reduce((a, r) => a + (r[k] ?? 0), 0);
  const avg = (k, n) => (total(n) ? total(k) / total(n) : null);
  const share = (k) =>
    sub.some((r) => r[k] == null) || !total("visits")
      ? null
      : (100 * total(k)) / total("visits");
  return (
    top +
    `<div class="panel stack">${heading(demo() ? "U.S. ED survey · 2022" : "Your visit file · All dates", pill("Independent of replay date", "gray"))}
 <p>${demo() ? "CDC NHAMCS · 16,025 unweighted survey records from U.S. emergency departments. A separate reference from Iowa arrivals. No national estimates." : "Aggregated across the imported visits. Missing binary outcomes suppress shares for affected groups."} Shifts begin at 00:00, 06:00, 12:00 and 18:00.</p><div class="row">${group("age_band", "age", "Age range")}${group("shift", "shift", "Arrival shift")}</div></div>
 <div class="metrics">${metric("Visits", num(total("visits")), "", "Selected cohort", "UsersRound")}${metric("Mean wait", num(avg("wait_sum", "known_wait")), "min", num(total("known_wait")) + " measured", "Clock3", "blue")}${metric("Mean stay", num(avg("stay_sum", "known_stay")), "min", num(total("known_stay")) + " measured", "BedDouble", "purple")}${metric("Admitted", num(share("admitted")), "%", "Recorded admissions", "Hospital", "orange")}</div>
 <div class="panel stack">${heading("Cohort breakdown")}${table(sub.map((r) => ({ Age: r.age_band, Shift: r.shift, Visits: r.visits, "Mean wait (min)": num(r.known_wait ? r.wait_sum / r.known_wait : null), "Mean stay (min)": num(r.known_stay ? r.stay_sum / r.known_stay : null), Admitted: r.admitted, "Left unseen": r.left_unseen })))}<small>Missing values are excluded from time averages. Differences may reflect case mix, missing records or sampling. These figures do not establish cause.</small></div>`
  );
}

const resources = [
  ["nurses", "Triage nurses", 1, 3],
  ["providers", "Providers", 1, 6],
  ["bays", "Staffed bays", 1, 16],
];
const extras = [
  ["demand", "Demand (%)", 50, 180],
  ["budget", "Extra $ / day", 0, 50000],
  ["triage", "Triage (min)", 2, 25],
  ["consult", "Consult (min)", 5, 60],
  ["recovery", "Bay hold (min)", 0, 240],
  ["nurse_rate", "Nurse $ / hr", 0, 500],
  ["provider_rate", "Provider $ / hr", 0, 900],
  ["bay_rate", "Bay $ / hr", 0, 500],
];
const field = (key, title, min, max, v) =>
  `<input aria-label="${title}" type="number" name="${key}" required min="${min}" max="${max}" value="${v}">`;
function twin() {
  const header = title(
    "ED digital twin",
    "Replay patient flow from arrival through discharge.",
    result ? btn("pdf", "Download PDF", "Download") : "",
  );
  if (!result) return header + empty();
  const p = settings(),
    a = result.base,
    b = result.plan;
  const ops = [
    ["Mean time to provider", "wait", "min"],
    ["90th percentile wait", "p90", "min"],
    ["Queue before triage", "triage", "min"],
    ["Queue after triage", "bay_wait", "min"],
    ["Wait over 60 minutes", "over60", "%"],
    ["Bay occupancy", "occupancy", "%"],
    ["Departures by midnight", "finished", ""],
    ["Daily cost", "cost", "$"],
  ];
  return (
    header +
    context() +
    `<div class="layout"><div class="stack"><div class="stage"><div style="position:relative"><div id="world" class="world" aria-label="Interactive emergency department with waiting chairs, triage and staffed beds"></div>
 <div class="overlay"><div class="seg">${["base", "plan"].map((k, i) => `<button data-act="${k}" class="${state.mode === k ? "on" : ""}">${i ? "Proposed" : "Baseline"}</button>`).join("")}</div><div class="clock"><span class="dot">●</span><span id="clock"></span></div></div>
 <div class="zoom">${toggle("plus", "ZoomIn", "Zoom in")}${toggle("minus", "ZoomOut", "Zoom out")}${toggle("resetcam", "RotateCcw", "Reset camera")}</div></div>
 <div class="live">${["Waiting", "In triage", "In bays", "Departed"].map((s, i) => `<div><b id="live${i}"></b><small>${s}</small></div>`).join("")}</div>
 <div class="ticker">${toggle("play", state.playing ? "Pause" : "Play", "Play or pause simulation", "primary")}<input aria-label="Minute of day" class="time" id="minute" type="range" min="0" max="1439" value="${Math.floor(state.minute)}"><select id="speed" aria-label="Simulated minutes per second">${[1, 5, 15, 60].map((n) => `<option value="${n}" ${n === state.speed ? "selected" : ""}>${n} m/s</option>`).join("")}</select></div>
 </div><small>${dateLabel(sourceDate())} · ${num(result.counts.reduce((x, y) => x + y))} simulated arrivals · Run 1 of 30. Drag the floor to rotate. The first 15 waiting patients are drawn. Counts include everyone.</small></div>
 <form id="inputs" class="panel controls">${heading("Staffing & capacity", toggle("defaults", "RotateCcw", "Reset simulation"))}<div class="field"><b>Per shift</b><b>Baseline</b><b>Proposed</b></div>
 ${resources.map(([k, t, l, h]) => `<div class="field"><span>${t}</span>${["base", "plan"].map((j) => field(j + "_" + k, j + " " + t, l, h, p[j][k])).join("")}</div>`).join("")}
 <div class="sep"></div><div class="settings">${extras
   .slice(0, 2)
   .map(([k, t, l, h]) => `<label>${t}${field(k, t, l, h, p[k])}</label>`)
   .join("")}</div>
 <details><summary>Service times & rates</summary><div class="settings" style="margin-top:10px">${extras
   .slice(2)
   .map(([k, t, l, h]) => `<label>${t}${field(k, t, l, h, p[k])}</label>`)
   .join("")}</div></details>
 ${btn("simulate", "Compare plans", "Play", "primary")}${btn("search", "Find plan within budget", "Search")}
 <small id="dirty">Search replaces the proposed plan. The budget applies only to the search.</small></form></div>
 ${result.tested ? `<div class="panel stack">${heading("Budget search", pill(result.tested + " options"))}<p>Lowest mean wait over eight matched runs, breaking ties by cost. The top choice is now your proposed plan. The full comparison uses 30 runs.</p>${table(result.options, ["nurses", "providers", "bays", "wait", "extra"], ["Nurses", "Providers", "Bays", "Wait (min)", "Extra $ / day"])}</div>` : ""}
 <div class="panel stack">${heading("Plan comparison", pill(diff()))}<p>Mean results from 30 paired simulations. The middle 80% of daily mean waits spans ${a.low}–${a.high} min for baseline and ${b.low}–${b.high} min for proposed staffing.</p>
 ${table(ops.map(([label, k, u]) => ({ Measure: label, Baseline: u === "$" ? money(a[k]) : num(a[k], 2) + " " + u, Proposed: u === "$" ? money(b[k]) : num(b[k], 2) + " " + u, Change: num(b[k] - a[k], 2) })))}
 <details><summary>Assumptions and limits</summary><p>Each day starts empty. Hourly arrivals are spread randomly within each hour. We allocate the next available triage nurse, then a provider and a bay in order of triage completion. Providers are released after consult. Patients keep the bay for the additional hold time. Each duration varies from half to 1.5 times its setting. Queues drain past midnight. Costs assume 24 hours at fixed rates and exclude overtime.</p><p>The search tests up to one additional nurse, two providers and four bays. This experiment excludes acuity, shift changes, boarding, transfers and patients who leave early. It is for learning only.</p></details></div>`
  );
}
function readSettings() {
  const form = $("#inputs");
  if (!form) return settings();
  if (!form.checkValidity()) {
    form.querySelectorAll("details").forEach((d) => (d.open = true));
    form.reportValidity();
    throw Error("Review the highlighted setting.");
  }
  const fd = new FormData(form),
    p = { ...settings() };
  for (const [k] of extras) p[k] = Number(fd.get(k));
  for (const j of ["base", "plan"])
    p[j] = Object.fromEntries(
      resources.map(([k]) => [k, Number(fd.get(j + "_" + k))]),
    );
  return p;
}
function counter() {
  if (!$("#clock") || !selected()) return;
  const m = state.minute,
    c = [0, 0, 0, 0];
  for (const e of selected().events)
    if (e.arr <= m)
      c[
        m >= e.leave ? 3 : m >= e.seen ? 2 : m >= e.start && m < e.ready ? 1 : 0
      ]++;
  $("#clock").textContent = time(m);
  $("#minute").value = Math.floor(m);
  c.forEach((v, i) => ($("#live" + i).textContent = v));
}
function mount() {
  const host = $("#world");
  if (!host) return;
  const hero = page() === "home";
  counter();
  try {
    scene = createScene(host, hero);
    scene.set(
      selected() || { events: [] },
      settings()[state.mode] || { bays: 10, providers: 2, nurses: 1 },
    );
  } catch (err) {
    console.warn(err);
    host.innerHTML =
      '<div class="loading">Enable WebGL 2 for 3D replay. The metrics and controls remain available.</div>';
  }
  let t,
    last = performance.now(),
    dirty = true;
  function paint() {
    t = requestAnimationFrame(paint);
    const now = performance.now(),
      elapsed = now - last;
    if (!hero && state.playing && elapsed >= 65) {
      last = now;
      state.minute =
        (state.minute + Math.min(1, elapsed / 1000) * state.speed) % 1440;
      dirty = true;
    } else if (!state.playing || hero) last = now;
    if (dirty) {
      dirty = false;
      counter();
      scene?.draw(state.minute);
    }
  }
  const mark = () => (dirty = true);
  const ro = new ResizeObserver(mark);
  ro.observe(host);
  for (const ev of ["pointermove", "wheel", "pointerdown"])
    host.addEventListener(ev, mark);
  host.refresh = mark;
  paint();
  cleanup = () => {
    ro.disconnect();
    cancelAnimationFrame(t);
    scene?.dispose();
    scene = null;
  };
}

const prompts = [
  "Which three hours were busiest on the selected date?",
  "Compare waits and costs for my two staffing plans.",
  "Find the best plan under my extra daily budget.",
  "Which age band has the longest average wait? Show sample sizes.",
];
const chatIds = ["groq", "openai", "gemini"];
function picker() {
  return `<label>Hosted provider<select id="provider">${chatIds.map((k) => `<option value="${k}" ${state.provider === k ? "selected" : ""}>${names[k]}${config.services[k].configured ? "" : " · key required"}</option>`).join("")}</select></label>`;
}
function copilot() {
  const info = config.services[state.provider];
  return `${title("AI copilot", "Ask about demand, capacity, cost or observed cohorts.", picker())}
 <div class="notice row between"><span>Need a budgeted staffing comparison from all six agents?</span>${link("team", "Open agent team", "Waypoints", "plain")}</div><div class="panel stack">${heading(names[state.provider], pill(info.configured ? info.model : "Key required", info.configured ? "" : "amber"))}
 <p>Your question, recent conversation, date, table definitions and tool results go to the selected provider. Use public or de-identified data only. Calls may incur charges. Verify claims using the evidence below each response.</p>
 ${info.configured ? "" : note("Enter <b>" + info.field + "</b> in the project's .env file and restart. " + link("settings", "Connection guide", "KeyRound"))}
 <div class="row">${prompts.map((p, i) => btn("prompt" + i, p, null, "chip")).join("")}</div>
 <div class="stack" id="thread">${state.chat.map((t) => `<div class="msg ${t.role}">${esc(t.content)}${t.trace ? `<details><summary>${esc(names[t.provider])} · ${esc(t.model)} · View tool results</summary>${t.trace.map((x) => `<b>${esc(x.tool)}</b><pre>${esc(JSON.stringify(x.evidence, null, 2))}</pre>`).join("")}</details>` : ""}</div>`).join("")}</div>
 <form id="chat" class="stack"><textarea aria-label="Ask about operations" placeholder="Ask a question about your data…" maxlength="1600" rows="3" id="question" required>${esc(state.draft)}</textarea>
 <div class="row between">${btn("clear", "Clear chat", "RotateCcw")}${btn("send", "Ask " + names[state.provider], "Send", "primary")}</div></form>
 <small>Uses your last applied scenario. Chat stays in this tab until cleared or reloaded. Keep identifying and clinical details out of prompts.</small></div>`;
}
const setupLinks = {
  groq: "https://console.groq.com/keys",
  gemini: "https://aistudio.google.com/apikey",
  openai: "https://platform.openai.com/api-keys",
  nixtla: "https://dashboard.nixtla.io/",
  azure: "https://portal.azure.com/",
};
function connections() {
  return (
    title(
      "Connections",
      "Choose a hosted AI provider and connect optional services.",
      picker(),
    ) +
    `<div class="panel stack">${heading("Configure your .env file", pill("Server only"))}<p>Open <b>.env</b> beside run.py in VS Code. Enter your key after the equals sign, set <b>AI_PROVIDER</b> to groq, openai or gemini, then save and restart. Set only the services you use. Keep credentials private.</p>
 <p>One chat provider runs all six agents, the copilot and SQL drafting. Nixtla handles hourly forecasts. Azure can archive individual reports in an existing private container. No model weights run on this computer.</p></div>
 <div class="grid3">${Object.entries(config.services)
   .map(
     ([id, s]) =>
       `<div class="panel connection">${heading(names[id])}<div>${pill(state.checks[id] ? "Check passed" : s.configured ? "Key added" : "Not configured", s.configured ? "" : "gray")}</div><code>${esc(s.field)}=</code><p>${esc(s.model)}</p>${btn("check-" + id, "Test connection", "Cloud")}<a class="plain" href="${setupLinks[id]}" target="_blank" rel="noopener noreferrer">Provider console ${icon("ArrowUpRight", 14)}</a></div>`,
   )
   .join("")}</div>
 <small>Tests check access to the configured service or model listing. A live request may also need model permissions and available quota. Changing the provider above applies to this session and clears the chat.</small>`
  );
}
function dataView() {
  const m = overview.meta;
  return (
    title(
      "Data & reports",
      "Bring in hospital activity, explore the database and export your results.",
    ) +
    `<div class="grid2"><div class="panel stack">${heading("Import a CSV", pill("Up to 500 MB", "gray"))}
 <div class="upload" id="drop">${icon("Upload", 26)}<b>Drop your CSV here</b><p>Comma-separated · UTF-8</p><label class="btn primary">Choose file<input id="upload" type="file" accept=".csv,text/csv"></label><progress hidden class="progress" max="100"></progress><small id="progress"></small></div>
 <label class="row"><input type="checkbox" id="fill" style="min-height:auto">Count empty visit hours as zero on recorded days</label><p>Enable only for complete visit logs. Use de-identified records only. A successful import replaces the active dataset in this workspace. Raw files are removed after processing. Aggregated counts remain until reset.</p>
 <div class="row"><a href="./hourly-template.csv" download class="plain">${icon("Download", 15)}Hourly template</a><a href="./visits-template.csv" download class="plain">${icon("Download", 15)}Visit template</a></div>
 <details><summary>File format and validation</summary><p>Fictional template rows demonstrate the formats. Use ISO dates and 24-hour times in a single timezone. Hourly data needs timestamp and arrivals, one count on each hour. Optional wait_minutes is the mean for all visits in that hour. Include zero counts.</p><p>Visit data needs arrival_time. Optional columns include provider_time, departure_time, age, admitted and left_unseen. Flags use 0 or 1. Empty hours remain missing unless you choose to count them as zero. Use hourly files to record zero arrivals explicitly.</p></details></div>
 <div class="panel stack">${heading("Current workspace", pill(src()))}<div><h2>${num(m.arrivals)} arrivals</h2><p>${num(m.rows)} rows · ${num(m.hours)} recorded hours ${m.filled ? " · " + num(m.filled) + " zeros added" : ""}</p><p>${dateLabel(m.first.slice(0, 10))} – ${dateLabel(m.last.slice(0, 10))}</p></div>
 <p>${demo() ? "Arrival counts come from an Iowa emergency department. Cohorts come from a separate CDC survey. Neither source represents a Dallas hospital." : "Only the imported aggregates are active. Restore public data to remove this import."}</p>
 <div class="row">${btn("hourlycsv", "Hourly CSV", "Download")}${btn("cohortcsv", "Cohort CSV", "Download")}${demo() ? "" : btn("reset", "Restore public data", "RotateCcw")}</div>
 <div class="sep"></div><h3>Shift comparison report</h3>
 ${result ? `<p>Last applied scenario · ${dateLabel(sourceDate())} · ${diff()}</p><div class="row">${btn("pdf", "Download PDF", "FileText", "primary")}${btn("archive", "Save to Azure", "Cloud")}</div>` : "<p>Select a day available for simulation to enable reports.</p>"}
 <small>Use the two CSV exports with the Power BI resources in the powerbi folder.</small></div></div>
 <div class="panel stack">${heading("SQL workspace", pill("Read-only · SQLite"))}
 <p>Write one SELECT query against the active database. Results are limited to 200 rows. Use one table per query without comments or a trailing semicolon.</p>
 <details><summary>Tables and columns</summary><pre>hourly (ts, arrivals, wait_minutes, known_wait)
cohorts (age_band, shift, visits, known_wait, wait_sum, known_stay, stay_sum, admitted, left_unseen)</pre><small>ts is YYYY-MM-DD HH:00:00. Time sums are in minutes. Use known counts for averages.</small></details>
 <div class="row"><input id="request" aria-label="Ask for SQL" maxlength="1600" placeholder="Which five dates have the most arrivals?" style="flex:1;min-width:180px">${btn("draft", "Draft with " + names[state.provider], "Sparkles")}</div><small>Drafting sends the question and schema to the selected provider. Review the query before running it.</small>
 <textarea class="code" aria-label="SQL query" rows="4" spellcheck="false" id="sql">${esc(state.query)}</textarea>
 <div class="row">${btn("run", "Run query", "Play", "primary")}${btn("examples", "Show cohort example", "UsersRound")}</div>
 <div id="results" class="stack"></div></div>`
  );
}
function guide() {
  modal(
    "How Vitalytics Flow works",
    `<p>Explore one question. Could a change in emergency staffing reduce time to first provider within a fixed budget?</p>
 <h3>1 · Choose a day</h3><p>Start with the public Iowa arrival counts or import a de-identified CSV. The national survey cohorts are separate examples.</p>
 <h3>2 · Run a comparison</h3><p>In Digital twin, change staff or bays. Compare both plans or search under a budget. Play the 3D day and review waits, occupancy and costs across 30 runs.</p>
 <h3>3 · Run the agent team</h3><p>Enter one hosted provider key in .env and restart. Choose Agent team to test a surge within budget. Review each handoff before opening the selected plan in 3D.</p>\n <h3>4 · Check the evidence</h3><p>Compare estimates against observed waits in Analytics. Use SQL or download a PDF in Data & reports. Add your own hosted keys in Connections for AI and demand forecasts.</p>
 ${note("Educational simulator. All layouts, times and costs are illustrative unless supplied. Do not use for patient care or live staffing.")}
 ${btn("close", "Got it", "Check", "primary")}`,
  );
}

function render() {
  if (!overview) return;
  cleanup?.();
  cleanup = null;
  sidebar();
  const view = preview && ["team","settings","copilot"].includes(page())
    ? '<div class="panel"><h2>' + pages[page()][0] + '</h2><p>Waiting for the server to check available AI connections. You can explore the historical example in the meantime.</p><a class="plain" href="#twin">Open digital twin</a></div>'
    : {
    home,
    dashboard,
    twin,
    cohorts: cohortView,
    data: dataView,
    settings: connections,
    copilot,
    team: team.view,
  }[page()]();
  $("#view").innerHTML =
    `<div class="page">${view}<div class="foot">Vitalytics Flow · Emergency department operations · Educational use only</div></div>`;
  $("aside").classList.remove("open");
  mount();
  if (preview) {
    document.querySelectorAll("#date,#view input:not(#minute),#view textarea,#view select:not(#speed),#view button").forEach(el => {
      if (!["play","plus","minus","resetcam","base","plan"].includes(el.dataset.act)) el.disabled = true;
    });
  }
  if ($("#drop")) {
    $("#drop").ondragover = (e) => e.preventDefault();
    $("#drop").ondrop = (e) => {
      e.preventDefault();
      upload(e.dataTransfer.files[0]);
    };
  }
}
async function action(fn, el) {
  if (busy) return toast("Please wait for the current operation to finish.");
  busy = true;
  const prev = el?.innerHTML;
  if (el) {
    el.disabled = true;
    el.textContent = "Working…";
  }
  document.body.classList.add("busy");
  try {
    await fn();
  } catch (e) {
    toast(e.message);
  } finally {
    busy = false;
    document.body.classList.remove("busy");
    if (el?.isConnected) {
      el.innerHTML = prev;
      el.disabled = false;
    }
  }
}
async function switchDataset() {
  projection = null;
  state.age = state.shift = "All";
  state.draft = "";
  state.chat = [];
  await refresh();
  render();
}
function upload(file) {
  if (preview) return toast("Please wait for the server before uploading.");
  if (!file) return;
  if ($("#upload")) $("#upload").value = "";
  if (
    !file.name.toLowerCase().endsWith(".csv") ||
    file.size > 500000000 ||
    !file.size
  )
    return toast("Select a non-empty CSV file up to 500 MB.");
  if (
    !demo() &&
    !confirm(
      "Replace the current imported dataset when this file passes validation?",
    )
  )
    return;
  action(async () => {
    const bar = $("progress"),
      status = $("#progress");
    bar.hidden = false;
    bar.value = 0;
    try {
      await new Promise((ok, fail) => {
        const x = new XMLHttpRequest();
        x.open("POST", backend + "/api/import?fill=" + Boolean($("#fill")?.checked));
        x.setRequestHeader("X-Flow", "1");
        if (session) x.setRequestHeader("X-Flow-Session", session);
        x.setRequestHeader("Content-Type", "text/csv");
        x.responseType = "json";
        x.upload.onprogress = (e) => {
          bar.value = (100 * e.loaded) / file.size;
          status.textContent =
            e.loaded === file.size
              ? "Validating and grouping visits…"
              : num(bar.value, 0) + "% transferred";
        };
        x.onerror = () => fail(Error("Upload interrupted. Check the server."));
        x.onload = () => {
          remember(x.getResponseHeader("X-Flow-Session"));
          if (x.status === 401) signIn();
          x.status === 200
            ? ok()
            : fail(
                Error(x.response?.detail || "Import failed. Check the server."),
              );
        };
        x.send(file);
      });
      await switchDataset();
      toast(num(overview.meta.rows) + " rows imported.");
    } catch (e) {
      bar.hidden = true;
      status.textContent = e.message;
      throw e;
    }
  });
}
async function ask() {
  const question = $("#question")?.value.trim();
  if (!question || question.length < 2) throw Error("Enter your question.");
  state.draft = question;
  const history = state.chat
    .slice(-6)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4500) }));
  const reply = await api("ask", {
    question,
    history,
    settings: settings(),
    provider: state.provider,
  });
  state.chat.push(
    { role: "user", content: question },
    { role: "assistant", content: reply.answer, ...reply },
  );
  state.draft = "";
  render();
  $("#question")?.scrollIntoView({ block: "end" });
}
async function simulate(options, search = false) {
  result = await api("simulate?search=" + search, options);
  team.reset();
  state.playing = false;
  state.mode = "plan";
  evaluation = null;
  render();
}
const team = createTeam({
  $,
  api,
  btn,
  dateLabel,
  download,
  esc,
  heading,
  icon,
  link,
  money,
  names,
  num,
  page,
  picker,
  pill,
  render,
  state,
  table,
  title,
  toast,
  context: () => ({ config, d: overview, p: settings() }),
  async applyPlan(review) {
    const data = await api(
      "overview?day=" + encodeURIComponent(review.settings.day),
    );
    if (data.revision !== overview.revision)
      throw Error("The dataset changed. Reload and start a new review.");
    const next = await api("simulate", review.replay);
    if (
      next.plan.wait !== review.selection.wait ||
      next.plan.cost !== review.selection.day_cost
    )
      throw Error("Replay values changed. Reload and repeat the review.");
    projection = review.projection;
    result = next;
    evaluation = null;
    state.chat = [];
    state.mode = "plan";
    state.minute =
      review.cards[2].evidence[review.cards[2].choice].start_hour * 60 + 30;
    state.playing = false;
    location.hash = "twin";
  },
});
async function perform(id) {
  if (id.startsWith("team-")) return team.handle(id);
  if (id === "logout") {
    await api("logout", {});
    return location.reload();
  }
  if (id === "simulate" || id === "search") {
    await simulate(readSettings(), id === "search");
    return toast(
      id === "search"
        ? result.tested + " plans tested. Proposed plan updated."
        : "Comparison updated.",
    );
  }
  if (id === "defaults" || id === "unforecast") {
    await refresh(day());
    return render();
  }
  if (id === "reset") {
    if (
      !confirm(
        "Remove your imported aggregates and restore the public datasets?",
      )
    )
      return;
    await api("reset", {});
    return switchDataset();
  }
  if (id === "pdf" || id === "archive") {
    if ($("#dirty")?.dataset.changed)
      throw Error("Apply your changes with Compare plans before exporting.");
    if (id === "pdf")
      return download(
        await api("report", settings(), true),
        "Vitalytics-" + sourceDate() + ".pdf",
      );
    if (
      confirm(
        "Upload the current PDF to the configured private Azure container?",
      )
    )
      toast(
        "Archived as " + (await api("report?archive=true", settings())).blob,
      );
  }
  if (id === "hourlycsv" || id === "cohortcsv") {
    const k = id === "hourlycsv" ? "hourly" : "cohorts";
    download(await api("export/" + k, undefined, true), k + ".csv");
  }
  if (id === "validate") {
    evaluation = await api("validate", settings());
    render();
    $("#validation")?.scrollIntoView({ block: "start" });
    return;
  }
  if (id === "forecast") {
    const f = await api("forecast?hours=" + $("#horizon").value, {});
    if (settings().forecast) await refresh(day());
    projection = f;
    render();
  }
  if (id === "forecastcsv") {
    const rows = projection.mean.map((v, k) =>
      [k, v, ...Object.values(projection.bands).map((arr) => arr[k])].join(","),
    );
    download(
      new Blob(
        [
          [
            "hours_from_start,forecast_arrivals",
            ...Object.keys(projection.bands).map((k) =>
              k.replace(/[^\w]/g, ""),
            ),
          ].join(",") +
            "\n" +
            rows.join("\n"),
        ],
        { type: "text/csv" },
      ),
      "forecast-" + projection.start.slice(0, 10) + ".csv",
    );
  }
  if (id === "useforecast") {
    await simulate({
      ...settings(),
      forecast: projection.mean.slice(0, 24),
      demand: 100,
    });
    location.hash = "twin";
  }
  if (id === "askbrief") {
    state.draft =
      "Summarize the selected date's demand, then compare my staffing plans. Identify the main tradeoff and cite numbers from your tools.";
    location.hash = "copilot";
  }
  if (id === "send") return ask();
  if (id === "draft") {
    const question = $("#request").value.trim();
    if (question.length < 2) throw Error("Enter a question to generate SQL.");
    const r = await api("draft", { provider: state.provider, question });
    state.query = r.sql;
    if ($("#sql")) {
      $("#sql").value = state.query;
      $("#results").innerHTML = note("Draft ready. Review it before running.");
    }
  }
  if (id === "run") {
    const out = $("#results");
    out.innerHTML = "";
    try {
      const r = await api("sql", { sql: state.query });
      out.innerHTML =
        `<small>${r.rows.length} rows displayed${r.truncated ? " · limit reached" : ""}</small>` +
        table(r.rows, r.columns);
      out.scrollIntoView({ block: "nearest" });
    } catch (e) {
      out.textContent = e.message;
      throw e;
    }
  }
  if (id.startsWith("check-")) {
    const k = id.slice(6);
    state.checks[k] = false;
    try {
      await api("check/" + k, {});
      state.checks[k] = true;
      toast(names[k] + " connection checked.");
    } finally {
      render();
    }
  }
}
document.addEventListener("click", (e) => {
  if (
    $("aside").classList.contains("open") &&
    (!e.target.closest("aside") || e.target.closest("a"))
  )
    $("aside").classList.remove("open");
  const b = e.target.closest("[data-act]");
  if (!b) return;
  e.preventDefault();
  const id = b.dataset.act;
  if (id === "team-pause") return team.pause();
  if (id === "openmenu") return $("aside").classList.add("open");
  if (id === "closemenu") return $("aside").classList.remove("open");
  if (id === "close") return $("dialog").close();
  if (id === "guide") return guide();
  if (id === "plus" || id === "minus" || id === "resetcam") {
    if (id === "resetcam") scene?.reset();
    else scene?.zoom(id === "plus" ? 1.22 : 1 / 1.22);
    return $("#world").refresh();
  }
  if (id === "play") {
    state.playing = !state.playing;
    b.innerHTML = icon(state.playing ? "Pause" : "Play");
    return;
  }
  if (id === "plan" || id === "base") {
    state.mode = id;
    scene?.set(selected(), settings()[id]);
    $$(".seg button").forEach((x) => x.classList.toggle("on", x === b));
    return $("#world").refresh();
  }
  if (id === "examples") {
    state.query =
      "SELECT age_band, SUM(visits) AS visits,\nROUND(SUM(wait_sum) * 1.0 / NULLIF(SUM(known_wait), 0), 2) AS mean_wait\nFROM cohorts GROUP BY age_band ORDER BY visits DESC";
    $("#sql").value = state.query;
    $("#results").innerHTML = "";
    return;
  }
  if (id.startsWith("prompt")) {
    $("#question").value = state.draft = prompts[+id.slice(6)];
    $("#question").focus();
    return;
  }
  if (id === "clear") {
    if (!busy) {
      state.chat = [];
      state.draft = "";
      render();
    }
    return;
  }
  action(() => perform(id), b);
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "teamform") return action(() => perform("team-start"));
  if (e.target.id === "chat" || e.target.id === "inputs")
    action(() => perform(e.target.id === "chat" ? "send" : "simulate"));
});
document.addEventListener("input", (e) => {
  const { id, value } = e.target;
  if (e.target.closest("#teamform")) team.sync();
  if (id === "sql") state.query = value;
  if (id === "question") state.draft = value;
  if (id === "minute") {
    state.minute = +value;
    $("#world").refresh();
  }
  if (e.target.closest("#inputs")) {
    $("#dirty").textContent =
      "Changes pending. Apply a comparison to update the replay.";
    $("#dirty").dataset.changed = "1";
  }
});
document.addEventListener("change", (e) => {
  const { id, value } = e.target;
  if (e.target.name === "source" && e.target.closest("#teamform")) {
    team.sync();
    team.redraw();
    return;
  }
  if (id === "upload") return upload(e.target.files[0]);
  if (id === "speed") {
    state.speed = +value;
    return;
  }
  if (busy && ["age", "shift", "date", "provider"].includes(id)) {
    e.target.value = id === "date" ? day() : state[id];
    return;
  }
  if (id === "age" || id === "shift") {
    state[id] = value;
    render();
  }
  if (id === "provider") {
    state.chat = [];
    team.reset();
    state.provider = value;
    render();
  }
  if (id === "date")
    action(async () => {
      state.chat = [];
      await refresh(value);
      render();
    });
});
window.addEventListener("hashchange", () => {
  $("#notice").classList.remove("open");
  state.playing = false;
  render();
  scrollTo(0, 0);
});
async function openPages() {
  const banner = document.getElementById("connection");
  let ready = false;
  const sample = fetch("./example.json").then(r=>r.json()).then(data=>{
    if (ready) return;
    config = data.config;
    overview = data.overview;
    result = data.result;
    render();
  }).catch(()=>{});
  async function connect() {
    banner.textContent = "Public data preview · Connecting to Render. Uploads, AI and new simulations will unlock automatically.";
    try {
      // Wake the service with a simple GET before sending a preflight request.
      const health = await fetch(backend + "/health", {
        cache:"no-store", credentials:"omit", signal:AbortSignal.timeout(85000)
      });
      if (!health.ok || !(await health.json()).ready) throw Error("Server is starting");
      const connection = await api("status", undefined, false, true);
      if (!session || connection.locked) throw Error("Public demo unavailable");
      const current = await api("overview", undefined, false, true);
      const valid = current.day.hours === 24 && current.day.arrivals > 0 && current.day.arrivals <= 2000;
      const currentPlan = valid ? await api("simulate", {day: current.day.day}, false, true) : null;
      ready = true;
      config = connection;
      state.provider = chatIds.includes(config.default) ? config.default : "groq";
      overview = current;
      result = currentPlan;
      preview = false;
      render();
      banner.hidden = true;
    } catch {
      await sample;
      banner.innerHTML = 'Server unavailable · <button type="button">Retry connection</button> · <a href="https://vitalytics-flow.onrender.com/">Open on Render</a>';
      banner.querySelector("button").onclick = connect;
    }
  }
  await connect();
}
async function start() {
  if (backend) return openPages();
  try {
    config = await api("status");
    state.provider = chatIds.includes(config.default) ? config.default : "groq";
    await refresh();
    render();
  } catch (e) {
    $("#view").innerHTML = note(esc(e.message));
    console.error(e);
  }
}
start();
