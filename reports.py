"""Server-generated research brief, independent of cloud AI."""

from io import BytesIO

from reportlab.lib.colors import HexColor
from reportlab.pdfgen.canvas import Canvas


def brief(result, data):
    out = BytesIO()
    c = Canvas(out, pagesize=(612, 792))
    c.setTitle("Vitalytics Flow | Shift comparison")
    ink = "#112c42"
    teal = "#007e79"

    def rect(x, y, w, h, color):
        c.setFillColor(HexColor(color))
        c.roundRect(x, y, w, h, 3, stroke=0, fill=1)

    def txt(x, y, s, size=10, color=ink, bold=False):
        c.setFillColor(HexColor(color))
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        c.drawString(x, y, str(s))

    a, b = result["base"], result["plan"]
    p = result["settings"]
    rect(0, 660, 612, 132, ink)
    txt(
        40,
        752,
        "VITALYTICS     /     FLOW                                      EMERGENCY DEPARTMENT",
        11,
        "#6ae3d6",
        True,
    )
    txt(40, 707, "Capacity comparison", 27, "#ffffff", True)
    source = (
        "Hosted forecast scenario"
        if p["forecast"] is not None
        else "Iowa historical arrivals"
        if data["meta"]["kind"] == "demo"
        else "Imported arrival counts"
    )
    txt(
        40,
        681,
        source
        + "   /   "
        + ("Next 24 hours" if p["forecast"] else p["day"])
        + "   /   "
        + str(p["demand"])
        + "% volume   /   30 paired runs",
        11,
        "#d3eef1",
    )
    txt(
        40,
        630,
        "01    Arrivals by hour   /   " + str(sum(result["counts"])) + " visits",
        13,
        teal,
        True,
    )
    for h, n in enumerate(result["counts"]):
        x = 42 + h * 22
        height = 56 * n / max(result["counts"])
        if n:
            rect(x, 535, 16, height, teal)
        txt(x + 1, 540 + height, n, 8)
        txt(x, 521, f"{h:02}", 8)
    txt(40, 488, "02    Resource plan and simulated outcomes", 13, teal, True)
    for x, v in [(45, "Measure"), (320, "Baseline"), (408, "Proposed"), (496, "Change")]:
        txt(x, 464, v, 10, ink, True)
    rows = [
        ("Triage nurses", "nurses"),
        ("Providers", "providers"),
        ("Staffed bays", "bays"),
        ("Mean arrival to provider (min)", "wait"),
        ("Mean of daily 90th percentiles (min)", "p90"),
        ("Visits waiting over 60 min (%)", "over60"),
        ("Mean bay occupancy (%)", "occupancy"),
        ("Completed before midnight", "finished"),
        ("Assumed daily resource cost (USD)", "cost"),
    ]
    for i, (label, k) in enumerate(rows):
        y = 440 - i * 22
        if i % 2 == 0:
            rect(40, y - 5, 532, 20, "#edf5f6")
        m = a.get(k, p["base"].get(k))
        n = b.get(k, p["plan"].get(k))
        txt(45, y, label)
        txt(320, y, f"{m:,}")
        txt(408, y, f"{n:,}")
        txt(496, y, f"{n - m:+,.2f}", 10, teal, True)
    txt(40, 231, "03    How to read this comparison", 13, teal, True)
    gap = result["error_pct"]
    for i, line in enumerate(
        [
            f"Middle 80% of run means (minutes)     Baseline {a['low']} to {a['high']}     Proposed {b['low']} to {b['high']}",
            f"Observed mean {result['observed']} min across {result['known']} visits. Baseline absolute error {gap}%."
            if gap is not None
            else "No comparable positive wait supplied for this volume. Baseline accuracy is unverified.",
            f"Assumed minutes    Triage {p['triage']}    Provider {p['consult']}    Additional bay time {p['recovery']}",
            f"Hourly costs (USD)    Triage nurse {p['nurse_rate']}    Provider {p['provider_rate']}    Bay {p['bay_rate']}",
            "Starts empty. One day of arrivals with continuous staffing. The queue drains after midnight.",
            "First come, first served at each stage. No acuity, boarding, breaks or departures before service.",
            "Costs cover 24 hours of listed resources only. For educational planning only.",
            "Review assumptions with operations staff. No patient-specific decisions or verified savings.",
        ]
    ):
        txt(40, 207 - 17 * i, line, 9.4)
    rect(40, 61, 532, 1, "#d6e1e8")
    txt(40, 40, "Developed by Ashwin Mullidaran", 9, ink, True)
    txt(431, 40, "Research and planning only", 9, teal)
    c.showPage()
    c.save()
    return out.getvalue()


def team_brief(review):
    """Verified numerical comparison plus a paginated, escaped handoff log."""
    from xml.sax.saxutils import escape

    from reportlab.lib.styles import ParagraphStyle
    from reportlab.platypus import (
        KeepTogether,
        PageBreak,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    out = BytesIO()
    ink = "#133448"
    teal = "#047c71"
    mint = "#e6f5f1"
    gray = "#496174"
    doc = SimpleDocTemplate(
        out,
        pagesize=(612, 792),
        rightMargin=40,
        leftMargin=40,
        topMargin=88,
        bottomMargin=64,
        title="Vitalytics Flow | Agent team review",
        author="Ashwin Mullidaran",
    )

    def frame(c, doc):
        c.saveState()
        c.setFillColor(HexColor(ink))
        c.rect(0, 728, 612, 64, fill=1, stroke=0)
        c.setFont("Helvetica-Bold", 13)
        c.setFillColor(HexColor("#71e4d6"))
        c.drawString(45, 752, "VITALYTICS   /   FLOW")
        c.setFont("Helvetica", 10)
        c.setFillColor(HexColor("#ffffff"))
        c.drawRightString(567, 752, "EMERGENCY DEPARTMENT     /     AGENT TEAM")
        c.setStrokeColor(HexColor("#c9dbde"))
        c.line(46, 50, 566, 50)
        c.setFont("Helvetica", 9)
        c.setFillColor(HexColor(gray))
        c.drawString(46, 32, "Developed by Ashwin Mullidaran")
        c.drawRightString(566, 32, "Educational simulation     /     " + str(doc.page))
        c.restoreState()

    def para(text, size=10, color=ink, bold=False, space=6):
        clean = str(text).encode("cp1252", "replace").decode("cp1252")
        style = ParagraphStyle(
            "text",
            fontName="Helvetica-Bold" if bold else "Helvetica",
            fontSize=size,
            textColor=HexColor(color),
            leading=size * 1.33,
            spaceAfter=space,
            splitLongWords=True,
        )
        return Paragraph(escape(clean), style)

    def grid(rows, widths):
        t = Table(rows, colWidths=widths, repeatRows=1, hAlign="LEFT")
        t.setStyle(
            TableStyle(
                [
                    ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("TEXTCOLOR", (0, 0), (-1, -1), HexColor(ink)),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [HexColor("#f2f6f8"), HexColor("#ffffff")],
                    ),
                    ("BACKGROUND", (0, 0), (-1, 0), HexColor(mint)),
                    ("TEXTCOLOR", (0, 0), (-1, 0), HexColor(teal)),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        return t

    cards = review["cards"]
    evidence = [c["evidence"] for c in cards]
    pick = review["selection"]
    pool = evidence[4]["plans"]
    base = pool["A"]
    p = review["settings"]
    src = "TimeGPT forecast" if review["source"] == "timegpt" else "Historical replay"
    source = {"demo": "Iowa public data", "hourly": "Imported counts", "visits": "Imported visits"}[
        evidence[1]["source"]
    ]
    lines = [
        para(
            f"{src}   /   {review['day']}   /   {source}   /   {p['demand']}% demand",
            10,
            teal,
            True,
        ),
        para("Staffing review", 24, ink, True),
        para(review["question"], 11, gray),
        Spacer(1, 6),
        para(f"Supervisor selection     Plan {pick['id']}", 14, teal, True),
        para(cards[-1]["finding"], 11),
        para(
            f"{evidence[2]['scenario_arrivals']:,} simulated arrivals across 24 hours. Changes below are relative to baseline.",
            10,
            gray,
        ),
    ]
    rows = [["Measure", "Baseline", "Selected", "Change"]]
    for label, k, fmt in [
        ("Triage nurses", "nurses", ",d"),
        ("Providers", "providers", ",d"),
        ("Staffed bays", "bays", ",d"),
        ("Mean time to provider (min)", "wait", ",.2f"),
        ("Mean daily 90th percentile (min)", "p90", ",.2f"),
        ("Resource cost per day (USD)", "day_cost", ",d"),
    ]:
        rows.append(
            [
                label,
                format(base[k], fmt),
                format(pick[k], fmt),
                format(pick[k] - base[k], "+" + fmt),
            ]
        )
    audit = evidence[6]["audit"]
    lines.extend(
        [
            grid(rows, [218, 104, 98, 100]),
            Spacer(1, 12),
            para("Budget check", 13, teal, True),
            para(
                f"Daily increase ${pick['extra']:,} against an additional ${p['budget']:,} allowed. Unused budget ${audit['remaining']:,}."
            ),
            para(
                f"Assumed rates per hour in USD     Nurse {p['nurse_rate']}     Provider {p['provider_rate']}     Staffed bay {p['bay_rate']}.",
                10,
                gray,
            ),
            para(
                f"Assumed minutes     Triage {p['triage']}     Consult {p['consult']}     Additional bay hold {p['recovery']}.",
                10,
                gray,
            ),
            para("Interpretation", 13, teal, True),
        ]
    )
    for warning in review["warnings"]:
        lines.append(para(warning, 9.5, gray))
    lines.extend(
        [
            para(
                "The experiment starts empty, holds capacity constant and omits acuity, boarding and overtime. Review every estimate and AI comment. Do not use this demonstration for care or live staffing.",
                9.5,
                gray,
            ),
            PageBreak(),
            para("Agent handoffs", 22, ink, True),
            para(
                f"{review['provider']}   /   {review['model']}   /   {review['started'][:16].replace('T', ' ')} UTC",
                10,
                teal,
            ),
        ]
    )
    for i, c in enumerate(cards):
        label = "Opening brief" if i == 0 else "Final review" if i == 6 else c["agent"]
        lines.append(
            KeepTogether(
                [
                    para(
                        f"{i + 1:02}    {label}    /    {c['choice'].replace('_', ' ')}",
                        11,
                        teal,
                        True,
                        3,
                    ),
                    para(c["finding"], 10, ink, False, 9),
                ]
            )
        )
    rows = [["Plan", "Nurses", "Providers", "Bays", "Mean min", "P90 min", "Extra USD"]]
    for k, r in pool.items():
        rows.append(
            [
                k,
                r["nurses"],
                r["providers"],
                r["bays"],
                f"{r['wait']:.2f}",
                f"{r['p90']:.2f}",
                f"{r['extra']:,}",
            ]
        )
    lines.append(
        KeepTogether(
            [
                para("Verified alternatives", 13, teal, True),
                para(
                    f"Screened {evidence[4]['screened']} combinations over eight runs. Rechecked {evidence[4]['rechecked']} combinations over 30 paired runs including baseline. The table retains baseline and non-dominated alternatives.",
                    9,
                    gray,
                ),
                grid(rows, [47, 61, 82, 53, 91, 85, 101]),
            ]
        )
    )
    doc.build(lines, onFirstPage=frame, onLaterPages=frame)
    return out.getvalue()
