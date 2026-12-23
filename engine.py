"""Paired discrete-event experiment. All randomness is seeded. No learned weights."""

from heapq import heapify, heappop, heappush
from math import ceil
from random import Random
from statistics import fmean

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Capacity(Strict):
    nurses: int = Field(1, ge=1, le=3)
    providers: int = Field(2, ge=1, le=6)
    bays: int = Field(10, ge=1, le=16)


class Scenario(Strict):
    day: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    base: Capacity = Capacity()
    plan: Capacity = Capacity(nurses=2, providers=3, bays=12)
    demand: int = Field(100, ge=50, le=180)
    triage: int = Field(8, ge=2, le=25)
    consult: int = Field(21, ge=5, le=60)
    recovery: int = Field(65, ge=0, le=240)
    budget: int = Field(6500, ge=0, le=50000)
    nurse_rate: int = Field(55, ge=0, le=500)
    provider_rate: int = Field(150, ge=0, le=900)
    bay_rate: int = Field(18, ge=0, le=500)
    forecast: list[FiniteFloat] | None = Field(None, min_length=24, max_length=24)


def workload(hours, p):
    if p.forecast is not None:
        hours = p.forecast
    if any(x is None for x in hours):
        raise ValueError(
            "A replay needs all 24 hourly buckets. For visit files, include hourly counts with explicit zeros for quiet hours."
        )
    if any(x < 0 or x > 4000 for x in hours) or sum(hours) * p.demand / 100 > 2000:
        raise ValueError(
            "Select a department with at most 2,000 arrivals per simulated day after scaling."
        )
    counts = []
    for j in range(24):
        counts.append(round(sum(hours[: j + 1]) * p.demand / 100) - sum(counts))
    if not sum(counts):
        raise ValueError("Choose a day with arrivals.")
    return counts


def visitors(counts, p, seed):
    rng = Random(seed)

    def draw(t):
        return rng.triangular(0.5 * t, 1.5 * t, t) if t else 0

    return sorted(
        (60 * h + rng.random() * 60, draw(p.triage), draw(p.consult), draw(p.recovery))
        for h, n in enumerate(counts)
        for _ in range(n)
    )


def pool(n):
    a = [(0, i) for i in range(n)]
    heapify(a)
    return a


def replay(v, c, trace=False):
    nurses = pool(c.nurses)
    docs = pool(c.providers)
    bays = pool(c.bays)
    ready = []
    for i, (arr, t, work, hold) in enumerate(v):
        free, n = heappop(nurses)
        start = max(free, arr)
        end = start + t
        heappush(nurses, (end, n))
        ready.append((end, i, arr, start, n, work, hold))
    events = []
    delays = []
    triage = []
    occupied = 0
    finished = 0
    for end, i, arr, start, n, work, hold in sorted(ready):
        doc, d = heappop(docs)
        bed, b = heappop(bays)
        seen = max(end, doc, bed)
        done = seen + work
        leave = done + hold
        heappush(docs, (done, d))
        heappush(bays, (leave, b))
        delays.append(seen - arr)
        triage.append(start - arr)
        occupied += max(0, min(1440, leave) - seen)
        finished += int(leave <= 1440)
        if trace:
            events.append(
                dict(
                    id=i,
                    arr=round(arr, 3),
                    start=round(start, 3),
                    ready=round(end, 3),
                    seen=round(seen, 3),
                    done=round(done, 3),
                    leave=round(leave, 3),
                    nurse=n,
                    provider=d,
                    bay=b,
                )
            )
    return dict(
        wait=fmean(delays),
        p90=sorted(delays)[ceil(len(v) * 0.9) - 1],
        triage=fmean(triage),
        bay_wait=fmean(delays) - fmean(triage) - fmean(x[1] for x in v),
        occupancy=100 * occupied / (c.bays * 1440),
        finished=finished,
        over60=100 * sum(x > 60 for x in delays) / len(v),
    ), events


def cost(c, p):
    return 24 * (c.nurses * p.nurse_rate + c.providers * p.provider_rate + c.bays * p.bay_rate)


def summarize(c, p, draws, trace=True):
    runs = [replay(v, c, trace and i == 0) for i, v in enumerate(draws)]
    means = {k: round(fmean(x[k] for x, _ in runs), 2) for k in runs[0][0]}
    waits = sorted(x["wait"] for x, _ in runs)
    return dict(
        **means,
        low=round(waits[int(len(waits) * 0.1)], 1),
        high=round(waits[ceil(len(waits) * 0.9) - 1], 1),
        cost=cost(c, p),
        events=runs[0][1],
    )


def screen(base, p, draws):
    """Enumerate capacity increments and evaluate paired screening runs."""
    options = []
    a = p.base
    for n in range(a.nurses, min(a.nurses + 1, 3) + 1):
        for d in range(a.providers, min(a.providers + 2, 6) + 1):
            for b in range(a.bays, min(a.bays + 4, 16) + 1):
                c = Capacity(nurses=n, providers=d, bays=b)
                delta = cost(c, p) - base["cost"]
                if delta <= p.budget:
                    r = summarize(c, p, draws[:8], False)
                    options.append(
                        dict(**c.model_dump(), wait=r["wait"], p90=r["p90"], extra=delta)
                    )
    return options


def simulate(data, p, find=False):
    counts = workload(data["hours"], p)
    draws = [visitors(counts, p, 8760 + j) for j in range(30)]
    base = summarize(p.base, p, draws)
    options = []
    if find:
        options = screen(base, p, draws)
        options.sort(key=lambda x: (x["wait"], x["extra"]))
        p = p.model_copy(
            update={"plan": Capacity(**{k: options[0][k] for k in Capacity.model_fields})}
        )
    plan = summarize(p.plan, p, draws)
    measured = data["day"]["wait"] if p.demand == 100 and p.forecast is None else None
    return dict(
        base=base,
        plan=plan,
        counts=counts,
        settings=p.model_dump(),
        runs=len(draws),
        tested=len(options),
        options=options[:5],
        observed=measured,
        known=data["day"]["measured"] if measured is not None else None,
        error_pct=round(100 * abs(base["wait"] - measured) / measured, 2) if measured else None,
    )


def evaluate(days, p):
    """Score the same staffing assumptions on all eligible days without fitting to them."""
    if not days:
        raise ValueError(
            "No eligible observed waits. Import visit times or hourly wait_minutes, then choose a complete day."
        )
    rows = []
    errors = []
    ratios = []
    for day, d in days.items():
        draws = [visitors(d["hours"], p, 8760 + j) for j in range(30)]
        mean = summarize(p.base, p, draws, False)["wait"]
        obs = d["observed"]
        errors.append(abs(mean - obs))
        ratios.append(100 * errors[-1] / obs)
        rows.append(
            dict(
                day=day,
                arrivals=sum(d["hours"]),
                measured=d["measured"],
                observed=round(obs, 2),
                estimate=mean,
                error=round(ratios[-1], 2),
            )
        )
    return dict(
        rows=rows,
        mae=round(fmean(errors), 2),
        mape=round(fmean(ratios), 2),
        hits=sum(r <= 10 for r in ratios),
    )
