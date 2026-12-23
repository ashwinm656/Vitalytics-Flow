"""Build an editable Power BI project from the two active CSV exports or public defaults."""

import base64
import csv
import json
import re
import sys
import zlib
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / "powerbi"
report = out / "Flow.Report"
model = out / "Flow.SemanticModel"
definition = report / "definition"
schema = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/"


def save(file, body):
    file.parent.mkdir(exist_ok=True, parents=True)
    file.write_text(json.dumps(body, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def item(file, format_path, **options):
    save(definition / file, {"$schema": schema + format_path + "/schema.json", **options})


def table(name, spec, rows, measures):
    columns = []
    m_types = []
    for key, typ in spec.items():
        columns.append(dict(name=key, sourceColumn=key, dataType=typ, summarizeBy="none"))
        m_types.append(
            key
            + " = "
            + {"string": "text", "int64": "Int64.Type", "double": "nullable number"}[typ]
        )
    payload = json.dumps(rows, separators=(",", ":"), allow_nan=False).encode()
    compressed = zlib.compressobj(wbits=-15)
    content = base64.b64encode(compressed.compress(payload) + compressed.flush()).decode()
    chunks = [content[i : i + 8000] for i in range(0, len(content), 8000)]
    expression = [
        "let",
        "    Encoded = Text.Combine({",
        *[
            '        "' + c + '"' + ("," if i < len(chunks) - 1 else "")
            for i, c in enumerate(chunks)
        ],
        "    }),",
        "    Rows = Json.Document(Binary.Decompress(Binary.FromText(Encoded, BinaryEncoding.Base64), Compression.Deflate)),",
        "    Data = Table.FromRows(Rows, type table [" + ", ".join(m_types) + "])",
        "in",
        "    Data",
    ]
    return dict(
        name=name,
        columns=columns,
        partitions=[dict(name=name, mode="import", source=dict(type="m", expression=expression))],
        measures=[
            dict(name=k, expression=expr, formatString=fmt) for k, (expr, fmt) in measures.items()
        ],
    )


def page(index, title, tab, graphs, columns):
    uid = f"ae{index:018x}"
    folder = Path("pages") / uid
    item(
        folder / "page.json",
        "page/2.0.0",
        name=uid,
        displayName=title,
        displayOption="FitToPage",
        width=1280,
        height=720,
    )
    measures = [m["name"] for m in tab["measures"]]

    def field(k):
        assert k in measures or k in [c["name"] for c in tab["columns"]]
        name = tab["name"]
        kind = "Measure" if k in measures else "Column"
        return dict(
            field={kind: dict(Expression=dict(SourceRef=dict(Entity=name)), Property=k)},
            queryRef=name + "." + k,
            nativeQueryRef=k,
        )

    def lit(value):
        return dict(expr=dict(Literal=dict(Value=value)))

    def draw(seq, visual, heading, rect, **roles):
        tag = f"ca{index:09x}{seq:09x}"
        x, y, w, h = rect
        props = dict(show=lit("true"), text=lit("'" + heading + "'"), fontSize=lit("12D"))
        query = {key: dict(projections=[field(k) for k in keys]) for key, keys in roles.items()}
        item(
            folder / "visuals" / tag / "visual.json",
            "visualContainer/2.1.0",
            name=tag,
            position=dict(x=x, y=y, width=w, height=h, z=seq * 1000, tabOrder=seq * 1000),
            visual=dict(
                visualType=visual,
                query=dict(queryState=query),
                visualContainerObjects=dict(title=[dict(properties=props)]),
                drillFilterOtherVisuals=True,
            ),
        )

    for i, m in enumerate(measures[:4]):
        draw(i, "card", m, (18 + 314 * i, 14, 302, 122), Values=[m])
    for i, (cat, metric) in enumerate(graphs):
        draw(
            4 + i,
            ["clusteredColumnChart", "clusteredBarChart"][i],
            metric + " by " + cat,
            (18 + 628 * i, 150, 614, 290),
            Category=[cat],
            Y=[metric],
        )
    draw(6, "tableEx", title + "  |  Detail", (18, 454, 1242, 250), Values=columns + measures)
    return uid


def read(path):
    with path.open(encoding="utf-8-sig", newline="") as h:
        yield from csv.DictReader(h)


def main():
    custom = len(sys.argv) > 1
    folder = Path(sys.argv[1]) if custom else root / "datasets"
    source = folder / ("hourly.csv" if custom else "iowa.csv")
    counts = defaultdict(lambda: [0, 0, 0, 0.0])
    for row in read(source):
        ts = row.get("ts") or row["timestamp"]
        if not re.fullmatch(r"\d{4}-\d\d-\d\d \d\d:00:00", ts):
            raise ValueError("Expected an hourly export")
        v = counts[ts[:7], ts[11:13]]
        v[0] += int(row["arrivals"])
        v[1] += 1
        known = int(row.get("known_wait") or 0)
        v[2] += known
        v[3] += known * float(row.get("wait_minutes") or 0)
    n = "#,0"
    dec = "0.00"
    hours = table(
        "Demand",
        dict(
            Month="string",
            Hour="string",
            Volume="int64",
            Buckets="int64",
            Measured="int64",
            WaitSum="double",
        ),
        [[m, h] + v for (m, h), v in sorted(counts.items())],
        {
            "Arrivals": ("SUM(Demand[Volume])", n),
            "Hours observed": ("SUM(Demand[Buckets])", n),
            "Arrivals per hour": ("DIVIDE([Arrivals], [Hours observed])", dec),
            "Peak hourly average": ("MAXX(VALUES(Demand[Hour]), [Arrivals per hour])", dec),
            "Measured wait in minutes": (
                "DIVIDE(SUM(Demand[WaitSum]), SUM(Demand[Measured]))",
                dec,
            ),
        },
    )
    group_rows = []
    for r in read(folder / "cohorts.csv"):
        group_rows.append(
            [r["age_band"], r["shift"]]
            + [
                float(r[k]) if r[k] else None
                for k in [
                    "visits",
                    "known_wait",
                    "wait_sum",
                    "known_stay",
                    "stay_sum",
                    "admitted",
                    "left_unseen",
                ]
            ]
        )
    bands = table(
        "Cohorts",
        dict(
            AgeBand="string",
            Shift="string",
            Visits="double",
            WaitCount="double",
            WaitSum="double",
            StayCount="double",
            StaySum="double",
            Admissions="double",
            Unseen="double",
        ),
        group_rows,
        {
            "Total visits": ("SUM(Cohorts[Visits])", n),
            "Average wait minutes": ("DIVIDE(SUM(Cohorts[WaitSum]),SUM(Cohorts[WaitCount]))", dec),
            "Average stay minutes": ("DIVIDE(SUM(Cohorts[StaySum]),SUM(Cohorts[StayCount]))", dec),
            "Admission share": (
                "IF(COUNTBLANK(Cohorts[Admissions]) > 0, BLANK(), DIVIDE(SUM(Cohorts[Admissions]), [Total visits]))",
                "0.0%",
            ),
            "Left unseen": (
                "IF(COUNTBLANK(Cohorts[Unseen]) > 0, BLANK(), SUM(Cohorts[Unseen]))",
                n,
            ),
        },
    )
    save(
        out / "Flow.pbip",
        dict(
            version="1.0",
            artifacts=[dict(report=dict(path="Flow.Report"))],
            settings=dict(enableAutoRecovery=True),
        ),
    )
    save(
        report / "definition.pbir",
        dict(version="4.0", datasetReference=dict(byPath=dict(path="../Flow.SemanticModel"))),
    )
    save(model / "definition.pbism", dict(version="1.0", settings={}))
    save(
        model / "model.bim",
        dict(
            name="Flow",
            compatibilityLevel=1567,
            model=dict(
                culture="en-US",
                defaultPowerBIDataSourceVersion="powerBI_V3",
                sourceQueryCulture="en-US",
                tables=[hours, bands],
            ),
        ),
    )
    item("version.json", "versionMetadata/1.0.0", version="2.0.0")
    item("report.json", "report/2.0.0", themeCollection={})
    pages = [
        page(
            1,
            "Imported demand" if custom else "Iowa hourly demand",
            hours,
            [("Hour", "Arrivals per hour"), ("Month", "Arrivals")],
            ["Month", "Hour"],
        ),
        page(
            2,
            "Imported cohorts" if custom else "U.S. survey visits 2022 (unweighted)",
            bands,
            [("AgeBand", "Average wait minutes"), ("Shift", "Total visits")],
            ["AgeBand", "Shift"],
        ),
    ]
    item("pages/pages.json", "pagesMetadata/1.0.0", pageOrder=pages, activePageName=pages[0])
    print("Wrote", out / "Flow.pbip")


if __name__ == "__main__":
    main()
