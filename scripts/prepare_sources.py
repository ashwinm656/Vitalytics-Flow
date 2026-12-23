"""Recreate the two independent public reference tables. Requires openpyxl."""

import csv
import io
import sys
import zipfile
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen

from openpyxl import load_workbook

DATA = Path(__file__).resolve().parents[1] / "datasets"


def get(url, name):
    if len(sys.argv) > 1:
        return (Path(sys.argv[1]) / name).read_bytes()
    with urlopen(url, timeout=90) as response:
        return response.read()


def write(name, headers, rows):
    with (DATA / name).open("w", newline="", encoding="utf8") as f:
        w = csv.writer(f)
        w.writerow(headers.split())
        w.writerows(rows)


book = load_workbook(
    io.BytesIO(
        get(
            "https://zenodo.org/records/5021567/files/Supplementary%20file%201.xlsx?download=1",
            "arrivals.xlsx",
        )
    ),
    data_only=True,
)
s = list(book.active.values)
out = []
for y in (6, 31, 56):
    for j in range(3, 717, 2):
        if s[y][j] is None:
            continue
        day = datetime.strptime(s[2][j] + "-" + s[y][0], "%d-%b-%Y")
        hourly = [int(s[y + h + 1][j] or 0) for h in range(24)]
        assert sum(hourly) == s[y][j]
        for h, count in enumerate(hourly):
            out.append([day.replace(hour=h).isoformat(" "), count])
assert len({r[0] for r in out}) == len(out)
write("iowa.csv", "timestamp arrivals", out)
print(len(out), sum(r[1] for r in out))
raw = get("https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Datasets/NHAMCS/ed2022.zip", "ed.zip")
groups = defaultdict(list)
for row in zipfile.ZipFile(io.BytesIO(raw)).read("ed2022").decode("latin1").splitlines():
    age = int(row[15:18])
    arrival = int(row[3:7])
    band = next(b for n, b in [(18, "0-17"), (45, "18-44"), (65, "45-64"), (100, "65+")] if age < n)
    shift = (
        "Unknown" if arrival < 0 else ["Night", "Morning", "Afternoon", "Evening"][arrival // 600]
    )
    groups[band, shift].append((int(row[7:11]), int(row[11:15]), int(row[498]), int(row[490])))
cohorts = []
for (age, shift), items in sorted(groups.items()):
    wait = [a for a, b, c, d in items if a >= 0]
    stay = [b for a, b, c, d in items if b >= 0]
    assert len(items) >= 10
    cohorts.append(
        [
            age,
            shift,
            len(items),
            len(wait),
            sum(wait),
            len(stay),
            sum(stay),
            sum(c == 1 for a, b, c, d in items),
            sum(d == 1 for a, b, c, d in items),
        ]
    )
write(
    "cohorts.csv",
    "age_band shift visits known_wait wait_sum known_stay stay_sum admitted left_unseen",
    cohorts,
)
print(len(cohorts), sum(x[2] for x in cohorts))
