# How to interpret Vitalytics Flow

## Decision and scope

The decision is how to allocate a fixed daily increase in spending among triage nurses, first-contact providers and staffed bays. The primary output is the difference in simulated mean minutes from arrival to first provider. Secondary outcomes include the tail of the wait distribution, occupancy, queue components, departures by midnight and daily resource cost.

The design takes inspiration from [Arventiq Labs, HLT-07, Digital twin of a hospital emergency department](https://arventiqlabs.com/problem-statements/HLT-07/). The 10% error criterion is a comparison target. No independent hospital validation or clinical effectiveness is claimed. The project is a replay and scenario prototype. There is no live hospital telemetry, clinical triage, diagnostic model, EHR connection or staffing mandate.

## Sources and provenance

| Asset | What it contains | How to use it |
| --- | --- | --- |
| `datasets/iowa.csv` | 101,473 historical arrivals over 25,512 hours on 1,063 available days between January 2014 and December 2016 | Observed volume, hourly pattern, demand forecast inputs and replay workload |
| `datasets/cohorts.csv` | 20 aggregated age-by-shift cells from 16,025 unweighted emergency visit records in the 2022 U.S. NHAMCS public-use file | Descriptive cohort exploration independent of Iowa |
| `public/hourly-template.csv` and `public/visits-template.csv` | Two versions of a 14-day fictional example from a fixed seed | Format examples, functional tests and a demonstration of validation mechanics |

The public datasets describe different populations, places and years. Do not join them, attribute them to Dallas, or use survey waits to claim the Iowa replay is accurate.

### Historical arrivals

Avishek Choudhury and Estefania Urena, emergency department arrival data, [Dryad DOI](https://doi.org/10.5061/dryad.q57d4g4) and [Zenodo source workbook](https://zenodo.org/records/5021567), CC0. The extraction takes the count columns for 2014–2016 from the workbook pivot and checks every day against the author's daily total. Within a reported day, blank hour cells contribute zero only when the sum agrees. Omitted dates and blank days stay absent. The 2017 block is excluded. Missing days are not imputed. Displayed day histories omit gaps. The forecast uses only the consecutive suffix.

### U.S. visit survey

National Center for Health Statistics, [National Hospital Ambulatory Medical Care Survey](https://www.cdc.gov/nchs/nhamcs/about/index.html), 2022 emergency department file. See the [public-use codebook](https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Dataset_Documentation/NHAMCS/doc22-ed-508.pdf) and [source archive](https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Datasets/NHAMCS/ed2022.zip). Only grouped counts and sums are distributed. Age groups are 0–17, 18–44, 45–64 and 65+. Arrival shifts begin at 00:00, 06:00, 12:00 and 18:00. Unknown arrival times form a separate shift.

The script reads ARRTIME, WAITTIME, LOV, AGE, LWBS and ADMITHOS. Negative missing or inapplicable time values are excluded from the respective means. Admission counts use the ADMITHOS flag alone. Left unseen counts use LWBS. These are sample statistics without survey weights, strata or clustering adjustments. They are unsuitable as national estimates or measures of local performance. The public source agencies do not endorse this application.

Rebuild both public tables in a development environment with `python scripts/prepare_sources.py`. Alternatively, supply a directory containing `arrivals.xlsx` and `ed.zip` as its argument. Rebuilding overwrites the two CSVs. Stop the service and remove only the generated `state/iowa-v1.db` cache for it to refresh on startup. The fictional templates can be regenerated with `python scripts/make_templates.py`.

## Simulation design

1. Start at midnight with free resources and no inherited queue. Scale the 24 arrival counts by the demand percentage and round cumulative totals to conserve the rounded daily count. Forecast replays use the first 24 projected hourly means instead of recorded counts.
2. Spread arrivals independently and uniformly inside each hour. Use symmetric triangular service durations with minimum 0.5, mode 1 and maximum 1.5 times the entered value. A zero hold is exactly zero. Baseline and proposed plans share the same simulated visits and durations in each run.
3. Assign each arrival to the next available triage nurse. Sort people by triage completion and give each the next available provider and bay together. The provider is free at the end of the consult. The bay stays occupied for the additional hold. Patients do not abandon the queue.
4. Continue to serve people who arrived before midnight until their visits finish. Measure occupancy and completions only inside the 24-hour window. Calculate wait for all arrivals, including those seen after midnight. Daily resource cost equals 24 multiplied by the sum of each resource count times its assumed hourly cost. This proxy excludes overtime, other staff, overhead and capital costs.
5. Replay 30 seeded runs, pairing baseline and proposed results. The visual clock shows run one, with a maximum of 15 waiting figures for readability. The live counters include all active visitors. The displayed 90th percentile is the average of the daily nearest-rank 90th percentiles. The middle 80% range takes the fourth through 27th ordered daily means. This describes modeled randomness only.
6. For a budget search, test every feasible combination from baseline through one more nurse, two more providers and four more staffed bays within the input bounds. Include the unchanged baseline. Exclude plans over the incremental daily budget. Rank by mean wait over eight paired runs, rounded to hundredths of a minute, then by incremental cost. Re-evaluate the selected plan over all 30 runs. The first eight overlap with the search, so this is a comparison, not an independent test of the winner.

Staffing is constant over the day. Default durations, hourly costs, clinical resources, floor plan and within-hour timing are illustrative assumptions. Real departments have arrivals with different urgencies, shift changes, boarding, inpatient capacity limits, handoffs, patients leaving early and carryover from earlier days. Those factors are outside this simulator. Estimated changes and costs cannot be presented as actual improvements or savings.

## Evaluation

- For visit data, observed wait is the interval between arrival and first provider. The hourly format treats a supplied mean as covering all arrivals in that bucket. Daily means weight hours by the number of measured waits. Time averages always exclude missing values.
- The single-day check uses a positive measured mean and 100% observed demand. Absolute percentage error is 100 times the absolute difference between simulated and observed mean wait divided by the observed mean. The portal shows measurement coverage.
- The multi-day check uses up to the last 14 eligible dates through the selected date, the applied baseline settings and actual counts. Dates need 24 buckets, a positive observed mean and between 1 and 2,000 visits. Each date has equal weight. MAE is mean absolute error in minutes. MAPE averages daily absolute percentage error. The count within 10% is shown separately. Missing waits may be systematic, and very small observed means make percentages unstable.
- For an honest retrospective study, set the service assumptions using earlier dates or independent time studies. Freeze them before examining later dates. Verify time coverage and case mix, compare ordinary and peak days, and report poor results as well as good ones. A replay supplied with actual arrivals measures simulation fit. It does not measure forecast accuracy.
- Demand forecasts use up to the latest 672 consecutive hourly observations and require at least 216. The first hosted call withholds the last 24 hours. Its mean absolute count error is compared to the observed count 168 hours earlier for each held-out hour. The second call uses the whole window for the selected horizon. Negative predicted counts are clipped to zero. One holdout is limited evidence. Future staffing tests based on forecasts use point estimates only and do not propagate full forecast uncertainty.

## Agent team

The **Agent team** screen runs a separate multi-agent process that extends the standard search. See [AGENTS-GUIDE.md](AGENTS-GUIDE.md) for its objectives, evidence, forecast selection, rechecks and financial constraints. The regular search on the **Digital twin** page remains available without a hosted model.

## Verification record

- A development run on Python 3.12 passed 26 tests covering agent handoffs, adversarial or invalid model choices, key checks, retries, interrupted reviews, imports, invalid files and replacement, hour completeness, SQL, event ordering, resource conflicts, costs, report generation, multi-day evaluation, workspace access and cloud adapters.
- A separate stress check submitted 495,800,067 bytes over HTTP. The generated input contained 7.4 million repeated visit rows to stress the ingestion path. The returned count and nine-minute mean matched the input. A subsequent invalid upload left the aggregate intact. This is one throughput test with low cardinality. It does not guarantee performance on every dataset or host.
- Chromium checks covered desktop and phone-width layouts, CSV import, replay controls, staffing search, SQL, missing-key behavior, multi-day evaluation, PDF download and dataset reset. The team workflow was checked in Chromium with mocked cloud endpoints, including pause, resume, selection, 3D replay and downloads. PDFs were rendered for visual inspection.
- The cloud adapters were exercised with mocked responses. No live credentials were provided. Nineteen Power BI report definition documents passed schema checks. Windows launcher execution, Power BI Desktop rendering and Docker hosting were not tested here.

