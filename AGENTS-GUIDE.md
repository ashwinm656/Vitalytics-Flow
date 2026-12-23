# How the agent team works

The application coordinates six role-specific agents in a bounded workflow. Each call uses the hosted model selected in **Agent team**, with its own role instructions, evidence and allowed actions. The five specialists are separate from the supervisor, which runs twice. The application controls the sequence, enforces constraints and performs the numerical work. There are no model weights on the user's machine.

## A concrete example

Select the public reference day of December 30, 2016 and **Try a 30% surge**. The 110 arrivals in the source become 143 arrivals in the simulation. The extra spending limit is $5,000 per day. A staffed bay costs $18 per hour by default, so adding two bays costs $864 per day. Adding a provider costs another $3,600. The combined $4,464 increase is feasible. Which plan the agents choose depends on the simulated alternatives, their objective and the provider's response. These rates are examples.

## What each agent can decide

| Step | Agent | Evidence, decision and handoff |
| --- | --- | --- |
| 1 | Supervisor | Reads the question and constraints. Chooses mean wait, long waits or value for money. It can stop for clarification if the question conflicts with the controls. |
| 2 | Data Quality | Receives the brief and aggregate coverage. Checks measured waits, inserted zero counts, continuity and accuracy limitations. It can proceed, flag uncertainty or stop. Mechanical import checks still run separately. |
| 3 | Forecasting | Uses the actual hourly profile or a newly requested TimeGPT forecast with holdout error. Selects the busiest one-hour or three-hour interval. This choice controls the next agent's peak analysis and replay clock. |
| 4 | Simulation | Receives the selected window, baseline, manually proposed staffing and queue delays. Selects a test that adds one nurse, one provider or one bay to baseline. A diagnostic probe may exceed the spending cap. Its outcome is forwarded to Optimization. At maximum capacity the agent reports that no increase is possible. |
| 5 | Optimization | Scores feasible combinations and reads the numerical result of the sensitivity test. Selects a rechecked plan based on the supervisor's objective. |
| 6 | Financial Intelligence | Receives the optimizer's proposal and a separate check of each added resource cost. Can endorse that proposal or offer a plan with equal or lower cost, including baseline. |
| 7 | Supervisor | Receives all previous findings and the verified baseline and proposals. Chooses among those options and explains the tradeoff. The backend verifies the selected cost again before reporting it. |

**Selecting a plan.** Baseline is A. The bounded search covers additions of up to one triage nurse, two providers and four bays, subject to the resource maxima and extra daily budget. Candidates are screened over eight common runs. Long-wait reviews rank the mean daily 90th percentile. Other reviews initially rank the mean wait. The shortlist includes baseline, the top three screened plans, the best within one-third and two-thirds of the spending cap, and eligible manual and diagnostic plans. A manually entered option can extend beyond the incremental grid while remaining within the cost cap and capacity limits. Decreases from baseline are excluded from the team shortlist.

Each unique finalist is evaluated on the same 30 seeded runs as the digital twin. A plan is removed if another is at least as good on cost, mean wait and 90th percentile and strictly better on at least one. Baseline is always retained. The model can choose only a returned plan ID. For the value objective the model weighs costs against wait improvements. No global optimum, actual savings or improved care is guaranteed. The first eight runs overlap with the recheck. These are simulation comparisons.

**Forecast mode.** The default historical review requires a complete selected day. A fresh forecast requires a consecutive final history of at least 216 hours ending at 23:00. TimeGPT receives up to 672 hourly counts and a start timestamp. One call withholds 24 hours and the other forecasts 24 hours. The review flags a higher holdout error than a prior-week reference. The volume multiplier applies to the point forecast. The date shown in the final plan is the forecast day. The reference day displayed under Data Quality is historical.

## Evidence and limits

The server keeps forecasts, measured waits, assumed inputs, simulated outcomes and AI commentary separate. In the timeline, expand **Evidence** to inspect the actual metrics and handoffs. Wait values are minutes, occupancy and over60 are percentages, costs are USD per 24 hours and window end hours are exclusive. Peak window waits in the Simulation evidence are from the first run only. The plan table and report use 30 runs. The **Evidence JSON** includes the aggregate inputs, selected settings and outputs. It excludes access credentials and the review ID.

Each hosted response must have an allowed choice and a short finding. Rejected or malformed responses pause the workflow. The server enforces allowed actions and computes costs and waits. The generated text may still misinterpret those figures. Check it before use. No agent can publish a report, alter a hospital schedule, write to the SQL database or give an individual clinical decision through these tools.

## Code and testing

- `agents.py` defines role instructions, handoffs, allowed decisions, scenario analysis and financial auditing. `engine.py` contains the shared queue simulation and capacity search.
- `team_api.py` serves `POST /api/team/start`, indexed `POST /api/team/{id}/step`, `GET /api/team/{id}/report` and `POST /api/team/{id}/clear`. Each step runs one hosted chat request. A duplicate completed index returns the stored state. An invalid index is rejected. The server holds a per-review lock.
- `web/team.js` displays progress and submits one step at a time. Pause stops new calls after the running step. `reports.py` creates a PDF from the completed server record.
- Run `python -m pip install -r requirements-dev.txt` and `python -m pytest -q` using the same environment. The test provider lives only in the test suite. The models were tested with simulated API responses. Real provider access, quotas and reasoning quality depend on your account.

