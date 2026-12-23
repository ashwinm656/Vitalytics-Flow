"""Reproducible input examples. All entries are fictional."""

import csv
from datetime import datetime, timedelta
from pathlib import Path
from random import Random
from statistics import mean

root = Path(__file__).resolve().parents[1] / "public"
random = Random(466)
with (
    (root / "hourly-template.csv").open("w", newline="") as f,
    (root / "visits-template.csv").open("w", newline="") as g,
):
    a = csv.writer(f)
    b = csv.writer(g)
    a.writerow(["timestamp", "arrivals", "wait_minutes"])
    b.writerow(
        ["arrival_time", "provider_time", "departure_time", "age", "admitted", "left_unseen"]
    )
    for h in range(24 * 14):
        hour = datetime(2025, 1, 1) + timedelta(hours=h)
        n = random.randint(1, 4) + (1 if 7 <= hour.hour < 12 else 4 if 12 <= hour.hour < 21 else 0)
        waits = []
        for k in range(n):
            at = hour + timedelta(minutes=random.randrange(60))
            w = random.randint(6, 18) + 2 * n
            pt = at + timedelta(minutes=w)
            dt = pt + timedelta(minutes=random.randint(30, 160))
            b.writerow([at, pt, dt, random.randrange(90), int(random.random() < 0.13), 0])
            waits.append(w)
        a.writerow([hour, n, round(mean(waits), 3)])
