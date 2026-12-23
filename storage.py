"""Streaming CSV -> on-disk DuckDB reduction -> read-only SQLite analysis tables."""

import csv
import secrets
import time
from contextvars import ContextVar
import json
import os
import sqlite3
import tempfile
import threading
from contextlib import closing
from pathlib import Path

import duckdb
import sqlglot
from sqlglot import exp

ROOT = Path(__file__).resolve().parent
STATE = Path(os.getenv("STATE_DIR", ROOT / "state")).resolve()
DEMO = STATE / "iowa-v1.db"
ACTIVE = STATE / "import.db"
WRITE = threading.Lock()
HOUR = "ts arrivals wait_minutes known_wait"
COHORT = "age_band shift visits known_wait wait_sum known_stay stay_sum admitted left_unseen"
LIMIT = 500_000_000


class Visitor:
    def __init__(self):
        self.path = STATE / (secrets.token_hex(24) + ".db")
        self.revision = secrets.token_hex(12)
        self.last = time.monotonic()
        self.busy = 0


visitor = ContextVar("visitor", default=None)


def active_path():
    session = visitor.get()
    return session.path if session else ACTIVE


def build(path, target, demo=False, fill=False):
    with open(path, encoding="utf-8-sig", newline="") as f:
        if len(f.readline(65537)) > 65536:
            raise ValueError("CSV header exceeds 64 KB.")
        f.seek(0)
        raw = next(csv.reader(f), [])
    names = [s.strip().lower() for s in raw]
    if not 1 <= len(names) <= 120 or len(set(names)) != len(names) or "" in names:
        raise ValueError("Use 1 to 120 unique headers.")
    visits = "arrival_time" in names
    if not visits and not {"timestamp", "arrivals"}.issubset(names):
        raise ValueError(
            "Use timestamp and arrivals for hourly counts, or arrival_time for visit rows. Download a template for examples."
        )
    with tempfile.TemporaryDirectory(dir=STATE) as tmp:
        dest = Path(tmp) / "aggregate.db"
        with (
            closing(
                duckdb.connect(
                    config={
                        "threads": 1 if visitor.get() else 2,
                        "memory_limit": "160MB" if visitor.get() else "512MB",
                        "temp_directory": tmp,
                    }
                )
            ) as conn,
            closing(sqlite3.connect(dest)) as db,
        ):
            try:
                # Only known names can enter SQL, never text from a user-provided header.
                for name in (
                    "timestamp",
                    "arrival_time",
                    "arrivals",
                    "provider_time",
                    "departure_time",
                    "age",
                    "admitted",
                    "left_unseen",
                    "wait_minutes",
                ):
                    if name in names and raw[names.index(name)] != name:
                        raise ValueError(f"Use the exact lowercase header {name} without spaces.")

                def col(key):
                    return f"""nullif(trim("{key}"),'')""" if key in names else "NULL"

                t = col("arrival_time" if visits else "timestamp")
                start = f"try_cast({t} AS timestamp)"

                def num(key, kind="double"):
                    return f"try_cast({col(key)} AS {kind})"

                def elapsed(key):
                    return f"epoch(try_cast({col(key)} AS timestamp)-{start})/60"

                count = "1" if visits else num("arrivals")
                wait = elapsed("provider_time") if visits else num("wait_minutes")
                stay = elapsed("departure_time") if visits else "NULL::DOUBLE"
                age = num("age") if visits else "NULL::DOUBLE"
                adm = num("admitted") if visits else "NULL::DOUBLE"
                left = num("left_unseen") if visits else "NULL::DOUBLE"
                conditions = [
                    "dt is null",
                    "not isfinite(dt)",
                    "yr not between 1900 and 2100",
                    "n is null",
                    "n not between 0 and 10000000",
                    "n!=floor(n)",
                    "w not between 0 and 100800",
                    "stay not between 0 and 100800",
                    "w>stay",
                    "ageval not between 0 and 120",
                    "ad not in (0,1)",
                    "lw not in (0,1)",
                ]
                optional = (
                    {
                        "provider_time": "w",
                        "departure_time": "stay",
                        "age": "ageval",
                        "admitted": "ad",
                        "left_unseen": "lw",
                    }
                    if visits
                    else {"wait_minutes": "w"}
                )
                for k, v in optional.items():
                    if k in names:
                        conditions.append(f"({col(k)} is not null and {v} is null)")
                if set(names) & set("invalid dt yr n w stay ageval ad lw".split()):
                    raise ValueError(
                        "Rename extra columns that use reserved names invalid, dt, yr, n, w, stay, ageval, ad or lw."
                    )
                if not visits:
                    conditions.append("dt != date_trunc('hour',dt)")
                conn.execute(
                    f"""CREATE TEMP TABLE events AS SELECT dt,n,w,stay,ageval,ad,lw, {" OR ".join(conditions)} AS invalid FROM (
                 SELECT *,{start} as dt,year({start}) as yr,{count} AS n,{wait} AS w,{stay} as stay,{age} as ageval,{adm} as ad,{left} as lw FROM read_csv(?,header=true,delim=',',quote='"',escape='"',all_varchar=true,strict_mode=true,compression='none',parallel=false,max_line_size=1048576))""",
                    [str(path)],
                )
                total, bad = conn.execute(
                    "select count(*),count(*) filter(where invalid) from events"
                ).fetchone()
                if not total or bad:
                    raise ValueError(
                        f"{bad:,} invalid rows in {total:,}. Check timestamps, order, age, nonnegative counts, 0/1 flags and hour boundaries. Nothing imported."
                    )
                series = conn.execute("""SELECT strftime(date_trunc('hour',dt),'%Y-%m-%d %H:00:00') AS ts,sum(n)::bigint,
                  round(sum(n*w)/nullif(sum(n) filter(where w is not null),0),3),coalesce(sum(n) filter(where w is not null),0)::bigint
                  FROM events GROUP BY 1 ORDER BY 1""").fetchall()
                if not visits and len(series) != total:
                    raise ValueError("Duplicate timestamps. Use one row per hour.")
                filled = 0
                if visits and fill:
                    hours = {r[0]: r for r in series}
                    days = sorted({s[:10] for s in hours})
                    series = [
                        hours.get(t, (t, 0, None, 0))
                        for d in days
                        for h in range(24)
                        for t in [f"{d} {h:02}:00:00"]
                    ]
                    filled = len(series) - len(hours)
                if not sum(r[1] for r in series):
                    raise ValueError("No arrivals found.")
                cohorts = []
                if demo:
                    with open(ROOT / "datasets/cohorts.csv", encoding="utf8") as f:
                        cohorts = list(csv.reader(f))[1:]
                elif visits:
                    cohorts = conn.execute("""select case when ageval is null then 'Unknown' when ageval<18 then '0-17' when ageval<45 then '18-44' when ageval<65 then '45-64' else '65+' end,
                    case when hour(dt)<6 then 'Night' when hour(dt)<12 then 'Morning' when hour(dt)<18 then 'Afternoon' else 'Evening' end,
                    count(*),count(w),round(sum(w),2),count(stay),round(sum(stay),2),
                    case when count(ad)=count(*) then sum(ad) end,case when count(lw)=count(*) then sum(lw) end
                    from events group by 1,2 order by 1,2""").fetchall()
            except duckdb.Error:
                raise ValueError(
                    "CSV parse failed. Use a comma-delimited UTF-8 file, consistent columns, simple headers and ISO timestamps."
                ) from None
            db.executescript("""create table hourly(ts text primary key,arrivals integer,wait_minutes real,known_wait integer);
            create table cohorts(age_band text,shift text,visits integer,known_wait integer,wait_sum real,known_stay integer,stay_sum real,admitted integer,left_unseen integer);
            create table metadata(body text);""")
            db.executemany("insert into hourly values(?,?,?,?)", series)
            db.executemany("insert into cohorts values(?,?,?,?,?,?,?,?,?)", cohorts)
            meta = dict(
                kind="demo" if demo else "visits" if visits else "hourly",
                rows=total,
                filled=filled,
                hours=len(series),
                arrivals=sum(x[1] for x in series),
                first=series[0][0],
                last=series[-1][0],
            )
            db.execute("insert into metadata values(?)", (json.dumps(meta),))
            db.commit()
        os.replace(dest, target)
        return meta


def init():
    STATE.mkdir(exist_ok=True, parents=True)
    if not DEMO.exists():
        build(ROOT / "datasets/iowa.csv", DEMO, True)


def connect():
    path = active_path()
    if not path.exists():
        path = DEMO
    db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    return db


def summary(day=None):
    with closing(connect()) as db:
        meta = json.loads(db.execute("select body from metadata").fetchone()[0])
        history = [
            dict(r)
            for r in db.execute(
                """select substr(ts,1,10) as day,sum(arrivals) as arrivals, count(*) as hours,round(sum(wait_minutes*known_wait)/nullif(sum(known_wait),0),3) as wait, sum(known_wait) as measured from hourly group by 1 order by 1"""
            )
        ]
        if not day:
            day = history[-1]["day"]
        record = next((x for x in history if x["day"] == day), None)
        if record is None:
            raise ValueError("Choose an available date.")
        hours = [None] * 24
        for ts, n in db.execute("select ts,arrivals from hourly where ts like ?", (day + "%",)):
            hours[int(ts[11:13])] = n
        return dict(
            meta=meta,
            history=history,
            day=record,
            hours=hours,
            cohorts=[dict(r) for r in db.execute("select * from cohorts")],
        )


def validation_days(end):
    """Latest eligible days ending at selection. Fetch hourly series in one read transaction."""
    with closing(connect()) as db:
        records = db.execute(
            """WITH dates AS (
          SELECT substr(ts,1,10) AS day, SUM(wait_minutes*known_wait)/sum(known_wait) AS observed,
                 SUM(known_wait) AS measured
          FROM hourly WHERE ts<=? GROUP BY 1
          HAVING count(*)=24 AND sum(arrivals) between 1 and 2000 AND observed>0
          ORDER BY 1 DESC LIMIT 14)
          SELECT dates.day, observed, measured, hourly.arrivals FROM dates
          JOIN hourly ON hourly.ts BETWEEN dates.day||' 00:00:00' AND dates.day||' 23:00:00'
          ORDER BY hourly.ts""",
            (end + " 23:00:00",),
        )
        days = {}
        for day, obs, n, a in records:
            d = days.setdefault(day, dict(observed=obs, measured=n, hours=[]))
            d["hours"].append(a)
        return days


def series():
    with closing(connect()) as db:
        return [
            tuple(x)
            for x in db.execute("select ts,arrivals from hourly order by ts desc limit 672")
        ][::-1]


def query(sql):
    import math
    import time

    if (
        not sql
        or len(sql) > 2000
        or sql.count("(") > 35
        or ";" in sql
        or "--" in sql
        or "/*" in sql
    ):
        raise ValueError("Enter a single short SELECT without comments or a final semicolon.")
    try:
        tree = sqlglot.parse_one(sql, read="sqlite")
    except (ValueError, sqlglot.errors.SqlglotError, RecursionError):
        raise ValueError("Check SQL syntax.") from None
    tables = list(tree.find_all(exp.Table))
    if (
        not isinstance(tree, exp.Select)
        or len(tables) != 1
        or tables[0].name not in ("hourly", "cohorts")
        or tables[0].db
        or tree.find(exp.Join, exp.Subquery, exp.With, exp.Into)
        or len(list(tree.find_all(exp.Select))) != 1
    ):
        raise ValueError("Use SELECT on hourly or cohorts without joins or subqueries.")

    def authorize(action, a, b, *_):
        ok = (
            action == sqlite3.SQLITE_SELECT
            or (action == sqlite3.SQLITE_READ and a in ("hourly", "cohorts"))
            or (
                action == sqlite3.SQLITE_FUNCTION
                and b
                in "avg count max min sum substr round abs cast date strftime ifnull nullif coalesce total length lower upper".split()
            )
        )
        return sqlite3.SQLITE_OK if ok else sqlite3.SQLITE_DENY

    with closing(connect()) as db:
        db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 20000)
        db.setlimit(sqlite3.SQLITE_LIMIT_COLUMN, 30)
        db.execute("pragma query_only=on")
        db.set_authorizer(authorize)
        start = time.monotonic()
        db.set_progress_handler(lambda: int(time.monotonic() - start > 8), 1000)
        try:
            cur = db.execute(sql)
            rows = cur.fetchmany(201)
            keys = [x[0] for x in cur.description]
            if len(set(keys)) != len(keys):
                raise ValueError("Give each result column a unique name.")
            if any(
                isinstance(v, bytes) or isinstance(v, float) and not math.isfinite(v)
                for r in rows
                for v in r
            ):
                raise ValueError("Return finite numbers or text.")
            return dict(rows=[dict(r) for r in rows[:200]], columns=keys, truncated=len(rows) > 200)
        except sqlite3.Error:
            raise ValueError(
                "Query rejected or timed out. Check names and permitted functions."
            ) from None
