"""Self-contained API, simulation and adapter checks. Does not contact cloud services."""

from pathlib import Path
from unittest.mock import MagicMock

import httpx
import pytest
from fastapi.testclient import TestClient

import cloud
import run
import storage

ROOT = Path(__file__).resolve().parents[1]
DAY = "2016-12-30"


@pytest.fixture()
def app(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "STATE", tmp_path)
    monkeypatch.setattr(storage, "DEMO", tmp_path / "public.db")
    monkeypatch.setattr(storage, "ACTIVE", tmp_path / "private.db")
    monkeypatch.setattr(run, "password", "")
    monkeypatch.setattr(run, "production", False)
    for k in cloud.config()["services"]:
        monkeypatch.delenv(cloud.field(k), raising=False)
    with TestClient(run.app, headers={"X-Flow": "1"}) as c:
        yield c


def test_history_and_coverage(app):
    data = app.get("/api/overview").json()
    assert data["meta"]["arrivals"] == 101473
    assert data["meta"]["hours"] == 25512
    assert sum(r["visits"] for r in data["cohorts"]) == 16025
    assert data["day"]["day"] == DAY
    assert data["day"]["wait"] is None
    assert app.get("/.env").status_code == 404
    assert app.get("/api/export/cohorts").text.startswith("age_band,shift")
    assert app.get("/api/export/hourly").text.count("\n") == 25513


def test_capacity(app):
    def sim(**kw):
        r = app.post("/api/simulate?search=true", json=dict(day=DAY, **kw))
        assert r.status_code == 200, r.text[:200]
        return r.json()

    data = sim()
    assert data == sim()
    assert data["tested"] >= 2
    assert data["plan"]["cost"] - data["base"]["cost"] <= data["settings"]["budget"]
    assert data["error_pct"] is None
    for mode in ["plan", "base"]:
        a = data[mode]
        assert 0 <= a["occupancy"] <= 100
        assert len(a["events"]) == sum(data["counts"]) == 110
        for e in a["events"]:
            assert e["arr"] <= e["start"] <= e["ready"] <= e["seen"] <= e["done"] <= e["leave"]
        for field, u, v in [
            ("nurse", "start", "ready"),
            ("provider", "seen", "done"),
            ("bay", "seen", "leave"),
        ]:
            horizon = {}
            for e in sorted(a["events"], key=lambda e: e[u]):
                assert e[u] >= horizon.get(e[field], 0)
                horizon[e[field]] = e[v]
    free = sim(budget=0)
    assert free["plan"] == free["base"]
    assert sum(sim(demand=150)["counts"]) == 165
    assert app.post("/api/simulate", json=dict(day=DAY, forecast=[5] * 23)).status_code == 422
    assert app.post("/api/simulate", json=dict(day=DAY, forecast=[100] * 24)).status_code == 422


@pytest.mark.parametrize("kind", ["hourly", "visits"])
def test_templates(app, kind):
    r = app.post("/api/import", content=(ROOT / "public" / f"{kind}-template.csv").read_bytes())
    assert r.status_code == 200, r.text
    data = app.get("/api/overview").json()
    assert data["meta"]["kind"] == kind
    assert bool(data["cohorts"]) == (kind == "visits")
    scenario = dict(day=data["day"]["day"])
    assert app.post("/api/simulate", json=scenario).json()["error_pct"] is not None
    assert app.post("/api/simulate", json=dict(**scenario, demand=125)).json()["error_pct"] is None
    pdf = app.post("/api/report", json=scenario)
    assert pdf.content.startswith(b"%PDF-") and len(pdf.content) > 3000
    assert len(list(storage.STATE.iterdir())) == 2
    for payload in [
        b"timestamp,arrivals\n2025-01-01,4\n2025-01-01,6\n",
        b"arrival_time,provider_time\n2025-02-02,2025-02-01\n",
        b"foo\n123",
        b"timestamp,arrivals\n2026-12-01,-1\n",
        b"timestamp,arrivals\n2026-12-01,NaN\n",
    ]:
        assert app.post("/api/import", content=payload).status_code == 422
        assert app.get("/api/overview").json() == data
    app.post("/api/reset", json={})
    assert not storage.ACTIVE.exists()


def test_visit_missing_hours(app):
    payload = b"arrival_time\n2025-01-02 15:04:30\n2025-01-02 16:20:00\n"
    assert app.post("/api/import", content=payload).json()["hours"] == 2
    assert app.post("/api/simulate", json={"day": "2025-01-02"}).status_code == 422
    assert app.post("/api/import?fill=true", content=payload).json()["filled"] == 22
    data = app.get("/api/overview").json()
    assert data["hours"][0] == 0
    assert data["cohorts"][0]["admitted"] is None
    assert data["day"]["wait"] is None


def test_over_2mb(app):
    rows = 200000
    data = (
        b"arrival_time,provider_time,age\n" + b"2025-03-01 08:10:00,2025-03-01 08:19:00,25\n" * rows
    )
    assert len(data) > 8_000_000
    r = app.post("/api/import", content=data)
    assert r.status_code == 200, r.text
    assert r.json()["rows"] == rows
    d = app.get("/api/overview").json()
    assert d["day"]["wait"] == 9 and d["day"]["arrivals"] == rows
    assert d["cohorts"][0]["age_band"] == "18-44"
    assert "arrival_time" not in app.get("/api/export/hourly").text


def test_sql(app):
    def execute(s):
        return app.post("/api/sql", json={"sql": s})

    assert execute("SELECT SUM(arrivals) AS n FROM hourly").json()["rows"] == [dict(n=101473)]
    r = execute("SELECT * FROM hourly").json()
    assert r["truncated"] and len(r["rows"]) == 200
    for s in [
        "DELETE FROM hourly",
        "SELECT * FROM metadata",
        "SELECT * FROM hourly JOIN cohorts",
        "SELECT * FROM hourly; SELECT * FROM hourly",
        "SELECT * FROM (SELECT * FROM hourly)",
    ]:
        assert execute(s).status_code == 422


def test_no_keys_no_fake_answer(app):
    for p in ["groq", "gemini", "openai"]:
        r = app.post(
            "/api/ask",
            json=dict(provider=p, question="Which hour is busiest?", settings=dict(day=DAY)),
        )
        assert r.status_code == 422 and p.upper() + "_API_KEY" in r.text
    assert app.post("/api/forecast", json={}).status_code == 422
    assert app.post("/api/report?archive=true", json=dict(day=DAY)).status_code == 422


@pytest.mark.parametrize("service", ["groq", "gemini", "openai"])
def test_tool_sequence(app, monkeypatch, service):
    token = "test-placeholder-only"
    monkeypatch.setenv(cloud.field(service), token)
    requests = []

    def call(method, url, headers, json, timeout):
        assert (
            url.startswith(cloud.CHAT[service][0]) and headers["Authorization"] == "Bearer " + token
        )
        if method == "GET":
            return httpx.Response(200, json={"data": [dict(id=cloud.model(service))]})
        requests.append(url)
        if "tools" in json:
            msg = {
                "tool_calls": [
                    {
                        "id": "m1",
                        "type": "function",
                        "function": {
                            "name": "read_metrics",
                            "arguments": '{"sql":"SELECT SUM(arrivals) AS visits FROM hourly"}',
                        },
                    }
                ]
            }
        elif json["messages"][-1]["role"] == "tool":
            assert "101473" in json["messages"][-1]["content"]
            msg = {"content": "Provider test response"}
        else:
            msg = {"content": "SELECT SUM(arrivals) FROM hourly;"}
        return httpx.Response(200, json={"choices": [{"message": msg}]})

    monkeypatch.setattr(cloud.httpx, "request", call)
    assert app.post("/api/check/" + service, json={}).status_code == 200
    assert token not in app.get("/api/status").text
    b = dict(provider=service, question="How many visits?")
    r = app.post("/api/ask", json=dict(**b, settings=dict(day=DAY))).json()
    assert r["trace"][0]["evidence"]["rows"] == [dict(visits=101473)]
    assert r["answer"] == "Provider test response" and len(requests) == 2
    assert app.post("/api/draft", json=b).json()["sql"] == "SELECT SUM(arrivals) FROM hourly"


def test_forecast_adapter(app, monkeypatch):
    monkeypatch.setenv("NIXTLA_API_KEY", "test-placeholder")
    calls = []

    def transport(method, url, headers, json, timeout):
        assert url == cloud.NIX + "/v2/forecast"
        calls.append(json["series"]["y"])
        return httpx.Response(200, json={"mean": [5] * json["h"]})

    monkeypatch.setattr(cloud.httpx, "request", transport)
    r = app.post("/api/forecast?hours=72", json={})
    assert r.status_code == 200, r.text
    f = r.json()
    assert calls[0] == calls[1][:-24]
    assert f["start"] == "2016-12-31T00:00:00" and len(f["mean"]) == 72
    assert f["mae"] == round(sum(abs(5 - x) for x in f["actual"]) / 24, 2)


def test_private_archive(app, monkeypatch):
    from azure.storage.blob import BlobServiceClient

    monkeypatch.setenv("AZURE_STORAGE_CONNECTION_STRING", "mock")
    client = MagicMock()
    container = client.__enter__.return_value.get_container_client.return_value
    monkeypatch.setattr(BlobServiceClient, "from_connection_string", lambda *a, **kw: client)
    container.get_container_properties.return_value = {"public_access": "blob"}
    assert app.post("/api/report?archive=true", json=dict(day=DAY)).status_code == 422
    container.upload_blob.assert_not_called()
    container.get_container_properties.return_value = {}
    assert app.post("/api/report?archive=true", json=dict(day=DAY)).json()["blob"].endswith(".pdf")
    assert container.upload_blob.call_args.args[1].startswith(b"%PDF")


def test_private_workspace(app, monkeypatch):
    monkeypatch.setattr(run, "password", "this is just a test")
    assert app.get("/api/overview").status_code == 401
    assert app.post("/api/login", json={"password": "this is just a test"}).status_code == 200
    assert app.get("/api/overview").status_code == 200
    assert app.post("/api/logout", json={}).status_code == 200
    assert app.get("/api/overview").status_code == 401


def test_multiday_coverage(app):
    assert app.post("/api/validate", json=dict(day=DAY)).status_code == 422
    app.post("/api/import", content=(ROOT / "public" / "visits-template.csv").read_bytes())
    r = app.post("/api/validate", json=dict(day="2025-01-14", demand=145)).json()
    assert len(r["rows"]) == 14 and r["mape"] > 0
    assert app.post("/api/validate", json=dict(day="2025-01-14")).json() == r
    assert all(x["measured"] == x["arrivals"] for x in r["rows"])
    assert len(app.post("/api/validate", json=dict(day="2025-01-03")).json()["rows"]) == 3
