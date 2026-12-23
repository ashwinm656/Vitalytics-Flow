// One user action advances a bounded sequence. Each completed step lives on the server.
export function createTeam({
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
  context,
  applyPlan,
}) {
  const steps = [
    [
      "Supervisor",
      "Waypoints",
      "Sets the objective and checks the planning request.",
    ],
    [
      "Data Quality",
      "Database",
      "Checks hourly coverage, missing waits and filled gaps.",
    ],
    [
      "Forecasting",
      "ChartNoAxesCombined",
      "Finds the peak in a replay or checks a new TimeGPT forecast.",
    ],
    [
      "Simulation",
      "Box",
      "Tests a change to one resource across 30 paired runs.",
    ],
    [
      "Optimization",
      "SlidersHorizontal",
      "Compares staffing combinations under your daily spending limit.",
    ],
    [
      "Financial Intelligence",
      "ChartColumn",
      "Audits the cost and considers a cheaper alternative.",
    ],
    [
      "Supervisor",
      "Check",
      "Resolves the tradeoff and prepares the joint report.",
    ],
  ];
  const defaultGoal =
    "Which staffing change would reduce average wait the most within my daily budget?";
  let review = null,
    form = null,
    running = false,
    pausing = false,
    error = "";
  const labels = {
    mean: "Mean wait",
    tail: "Long waits",
    value: "Cost efficiency",
    clarify: "Revise goal",
    flag: "Caution",
    proceed: "Usable",
    stop: "Stopped",
    hour: "Peak hour",
    sustained: "Three-hour peak",
    nurses: "+1 triage nurse",
    providers: "+1 provider",
    bays: "+1 bay",
    fixed: "At capacity",
  };
  function setup() {
    const { p } = context();
    return {
      goal: defaultGoal,
      demand: p.demand ?? 100,
      budget: p.budget ?? 6500,
      source: "history",
    };
  }
  function brief() {
    form ??= setup();
    const { config, d, p } = context();
    const service = config.services[state.provider];
    const future = form.source === "timegpt";
    const ready =
      service.configured && (!future || config.services.nixtla.configured);
    const ref = review?.settings ?? p;
    const base = ref.base ?? { nurses: 1, providers: 2, bays: 10 };
    const locked = review || running;
    let controls = "";
    if (running)
      controls = `<button type="button" class="btn" data-act="team-pause" ${pausing ? "disabled" : ""}>${icon("Pause", 15)}${pausing ? "Pausing after this step…" : "Pause after this step"}</button>`;
    else if (review) {
      if (review.status === "active")
        controls += btn(
          "team-resume",
          error ? "Retry step" : "Resume review",
          "Play",
          "primary",
        );
      controls += btn(
        "team-reset",
        review.status === "active" ? "Discard review" : "New review",
        "RotateCcw",
      );
    } else if (!ready)
      controls = link("settings", "Set up a connection", "KeyRound", "primary");
    else controls = btn("team-start", "Run agent team", "Sparkles", "primary");
    return `<div class="panel stack team-setup">
     ${heading("Review settings", pill(locked ? "Locked for review" : dateLabel(d.day.day), "gray"))}
     <form class="stack" id="teamform">
     <fieldset ${locked ? "disabled" : ""} class="stack">
     <label>Planning question<textarea name="goal" minlength="3" maxlength="360" required rows="3">${esc(form.goal)}</textarea></label>
     <div class="row team-presets">
       ${locked ? "" : `<button type="button" data-act="team-surge" class="chip">Try a 30% surge</button><button type="button" data-act="team-value" class="chip">Spend less</button>`}
     </div>
     <label>Demand source<select name="source">
       <option value="history" ${future ? "" : "selected"}>Replay selected day</option>
       <option value="timegpt" ${future ? "selected" : ""}>New 24-hour forecast · Nixtla</option>
     </select></label>
     <div class="settings">
       <label>Demand (%)<input min="50" max="180" step="1" required type="number" name="demand" value="${esc(form.demand)}"></label>
       <label>Extra $ per day<input min="0" max="50000" step="1" required type="number" name="budget" value="${esc(form.budget)}"></label>
     </div></fieldset></form>
     <small>${future ? `Forecast starts after the last dataset hour (${esc(d.meta.last)}). Nixtla receives up to 672 hourly counts and a start time for two API requests.` : `The source has ${num(d.day.arrivals)} arrivals on ${dateLabel(d.day.day)}. No forecast API is called.`} Set volume and budget in the fields above.</small>
     <div class="team-baseline"><div class="row between"><b>Baseline</b>${!locked ? link("twin", "Edit in twin", "Box", "plain") : ""}</div>
     <div>${base.nurses} triage nurse${base.nurses === 1 ? "" : "s"} · ${base.providers} providers · ${base.bays} staffed bays</div></div>
     ${ready ? "" : `<div class="team-key">${icon("KeyRound", 17)}<div>Add <code>${esc(!service.configured ? service.field : "NIXTLA_API_KEY")}</code> in .env and restart the server. ${future ? "" : "One chat key runs all six roles."}</div></div>`}
     ${error ? `<div class="team-error" role="alert">${esc(error)}</div>` : ""}
     ${controls}
     <small>${names[state.provider]} receives your question, aggregate metrics and agent findings. A full review uses seven hosted chat calls. Charges may apply. Keep identifying data out of the question.</small>
    </div>`;
  }
  function fact(c) {
    const e = c.evidence;
    switch (c.stage) {
      case "plan":
        return "Review date · " + dateLabel(e.target_day);
      case "quality":
        return (
          e.hours +
          " hours · " +
          num(e.measured_waits) +
          " of " +
          num(e.arrivals) +
          " reference arrivals with measured waits"
        );
      case "forecast": {
        const x = e[c.choice];
        return `${e.scenario_arrivals} scenario visits · ${String(x.start_hour).padStart(2, "0")}:00–${String(x.end_hour).padStart(2, "0")}:00 · ${x.arrivals} arrivals${e.model ? ` · Forecast MAE ${e.holdout_mae} vs ${e.prior_week_mae} prior week` : ""}`;
      }
      case "simulation":
        return `Baseline ${num(e.baseline.wait, 2)} min${e.sensitivity ? ` · Isolated change ${num(e.sensitivity.wait, 2)} min (+${money(e.sensitivity.extra)}/day)` : ""}`;
      case "optimization":
        return `${e.screened} plans screened · ${e.rechecked} rechecked · ${num(e.plans[c.choice].wait, 2)} min mean wait`;
      case "finance":
        return `${e.optimizer.choice === c.choice ? "Endorsed" : "Countered"} plan ${e.optimizer.choice} · ${money(e.finance_audit.remaining)} remaining`;
      case "decision":
        return `${money(e.audit.remaining)} under the daily limit`;
    }
  }
  function timeline() {
    const cards = review?.cards ?? [],
      done = cards.length,
      stopped = review?.status === "stopped";
    const status = stopped
      ? "Stopped"
      : running
        ? `Step ${Math.min(7, done + 1)} of 7`
        : done === 7
          ? "Complete"
          : review
            ? "Paused"
            : context().config.services[state.provider].configured
              ? "Ready"
              : "Key required";
    return `<section class="panel team-log" aria-label="Agent progress">
     <div class="row between"><div><div class="eyebrow">Six agents · Seven steps</div><h2>Team activity</h2></div><span role="status" aria-live="polite">${pill(status, stopped || error ? "amber" : review ? "" : "gray")}</span></div>
     <progress aria-label="Review progress" value="${done}" max="7"></progress>
     <ol>${steps
       .map(([name, i, description], j) => {
         const c = cards[j],
           on = running && j === done;
         return `<li class="${c ? "sent" : on ? "working" : ""}">
        <div class="role-icon">${icon(i, 18)}</div><div>
         <div class="row between"><h3>${name}${j === 6 ? " · Decision" : ""}</h3>${c ? pill(labels[c.choice] ?? "Plan " + c.choice, ["flag", "stop", "clarify"].includes(c.choice) ? "amber" : "") : on ? pill("Running") : "<small>" + String(j + 1).padStart(2, "0") + "</small>"}</div>
         <p>${esc(c?.finding ?? description)}</p>
         ${c ? `<div class="evidence-line">${esc(fact(c))}</div><details data-step="${j}"><summary>Evidence · ${c.seconds}s</summary><pre>${esc(JSON.stringify(c.evidence, null, 2))}</pre></details>` : ""}
       </div></li>`;
       })
       .join("")}</ol>
     </section>`;
  }
  function resultBlock() {
    const sel = review.selection;
    const e = review.cards[4].evidence;
    const base = e.plans.A;
    const a = review.cards[6].evidence.audit;
    const change =
      sel.improvement > 0
        ? num(sel.improvement, 2) + " min shorter"
        : sel.improvement === 0
          ? "No change in mean wait"
          : num(-sel.improvement, 2) + " min longer";
    const metric = (h, v, sub) =>
      `<div><small>${esc(h)}</small><b>${esc(v)}</b><small>${esc(sub)}</small></div>`;
    return `<section class="panel stack team-answer" id="team-answer">
      <div class="row between"><div class="eyebrow">${icon("Waypoints", 16)} Supervisor selection · ${dateLabel(review.day)}</div>${pill(review.source === "history" ? "Historical scenario" : "TimeGPT scenario")}</div>
      <div><h2>Plan ${sel.id} · ${sel.nurses} triage nurse${sel.nurses === 1 ? "" : "s"}, ${sel.providers} provider${sel.providers === 1 ? "" : "s"} and ${sel.bays} staffed bay${sel.bays === 1 ? "" : "s"}</h2><p>${esc(review.cards[6].finding)}</p></div>
      <div class="decision-metrics">
       ${metric("Simulated mean wait", num(sel.wait, 2) + " min", change)}
       ${metric("90th percentile wait", num(sel.p90, 2) + " min", "Baseline " + num(base.p90, 2) + " min")}
       ${metric("Additional daily cost", money(sel.extra), money(a.remaining) + " remaining")}
      </div>
      <div class="row">${btn("team-apply", "Open plan in 3D", "Box", "primary")}${btn("team-report", "Team PDF", "Download")}${btn("team-json", "Evidence JSON", "FileText")}</div>
      <details><summary>Compare verified plans</summary>
      ${table(Object.entries(e.plans).map(([id, p]) => ({ Plan: id + (id === "A" ? " · Baseline" : "") + (id === sel.id ? " · Selected" : ""), Nurses: p.nurses, Providers: p.providers, Bays: p.bays, "Mean min": p.wait, "P90 min": p.p90, "Extra per day": money(p.extra) })))}
      <small>Plans were compared over 30 paired simulations. P90 is the mean daily 90th percentile. The cost assumes constant staffing for 24 hours.</small></details>
      <small>Verify the AI interpretation against the calculations. This simulation is for learning only. Opening the plan replaces the proposed scenario in your digital twin.</small>
    </section>`;
  }
  function view() {
    const label = review
      ? pill(names[review.provider] + " · " + review.model, "gray")
      : picker();
    return (
      title(
        "Agent team",
        "Compare staffing options and costs with a supervisor and five specialists.",
        label,
      ) +
      `<div id="agent-area" class="stack">
      ${review?.selection ? resultBlock() : ""}
      ${review?.status === "stopped" ? `<div class="team-error">Review stopped. ${esc(review.cards.at(-1).finding)} Start a new review after adjusting your request.</div>` : ""}
      ${review?.warnings.length ? `<div class="team-warnings">${icon("Info", 17)}<div>${review.warnings.map((w) => esc(w)).join(" ")}</div></div>` : ""}
      <div class="team-layout">${brief()}${timeline()}</div></div>`
    );
  }
  function redraw() {
    if (page() !== "team") return;
    const opened = [
      ...document.querySelectorAll("#agent-area details[open][data-step]"),
    ].map((x) => x.dataset.step);
    // Preserve expanded evidence while the next hosted result arrives.
    const el = document.createElement("div");
    el.innerHTML = view();
    const current = $("#agent-area");
    if (!current) return;
    current.replaceWith(el.querySelector("#agent-area"));
    for (const id of opened) {
      const node = $(`#agent-area details[data-step="${id}"]`);
      if (node) node.open = true;
    }
  }
  async function execute() {
    pausing = false;
    running = true;
    error = "";
    redraw();
    try {
      if (!review) {
        const { p, d } = context();
        const scenario = {
          ...p,
          forecast: null,
          demand: Number(form.demand),
          budget: Number(form.budget),
        };
        review = await api("team/start", {
          settings: scenario,
          revision: d.revision,
          provider: state.provider,
          source: form.source,
          question: form.goal.trim(),
        });
        if (page() === "team") render();
      }
      while (review.status === "active" && !pausing) {
        const index = review.cards.length;
        review = await api(`team/${review.id}/step`, { index });
        if (review.cards.length <= index)
          throw Error("Review did not advance. Resume to try again.");
        redraw();
      }
      if (page() !== "team")
        toast(
          "Agent team · " +
            (review.selection ? "Report ready" : "Review paused"),
        );
    } catch (e) {
      error = e.message;
      if (page() !== "team") toast("Agent team · " + error);
    } finally {
      running = false;
      pausing = false;
      redraw();
    }
    if (page() === "team") {
      if (review?.selection || review?.status === "stopped")
        $("#agent-area")?.scrollIntoView({ block: "start" });
      else if (error) $(".team-error")?.scrollIntoView({ block: "nearest" });
    }
  }
  function reset() {
    if (review) api("team/" + review.id + "/clear", {}).catch(() => {});
    error = "";
    review = null;
    form = null;
  }
  function sync() {
    const el = $("#teamform");
    if (el && !running && !review) form = Object.fromEntries(new FormData(el));
  }
  async function handle(id) {
    if (id === "team-start") {
      sync();
      if (!$("#teamform").reportValidity()) return;
      if (form.goal.trim().length < 3)
        throw Error("Enter a planning question.");
      await execute();
    } else if (id === "team-resume") await execute();
    else if (id === "team-reset") {
      reset();
      render();
      scrollTo(0, 0);
    } else if (id === "team-apply") await applyPlan(review);
    else if (id === "team-surge" || id === "team-value") {
      const surge = id === "team-surge";
      form = {
        ...form,
        goal: surge
          ? "How can we reduce long waits during this surge without exceeding the extra daily budget?"
          : "Which lower-cost option keeps most of the waiting time improvement?",
        demand: surge ? 130 : 100,
        budget: surge ? 5000 : 2500,
      };
      redraw();
    } else if (id === "team-report") {
      const pdf = await api("team/" + review.id + "/report", undefined, true);
      download(pdf, "Vitalytics-Team-" + review.day + ".pdf");
    } else if (id === "team-json") {
      const { id: privateId, ...rest } = review;
      download(
        new Blob([JSON.stringify(rest, null, 2)], { type: "application/json" }),
        "Vitalytics-Evidence-" + review.day + ".json",
      );
    }
  }
  return {
    view,
    reset,
    handle,
    sync,
    redraw,
    pause: () => {
      pausing = true;
      redraw();
    },
  };
}
