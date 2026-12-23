"""Integration tests use synthetic network responses only. All tools run unmodified."""

import json as codec
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

import cloud
import run
import storage
import team_api


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "STATE", tmp_path)
    monkeypatch.setattr(storage, "DEMO", tmp_path / "public.db")
    monkeypatch.setattr(storage, "ACTIVE", tmp_path / "active.db")
    monkeypatch.setattr(run, "password", "")
    monkeypatch.setattr(run, "production", False)
    team_api.clear_reviews()
    for k in cloud.config()["services"]:
        monkeypatch.delenv(cloud.field(k), raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "placeholder-test-key")
    with TestClient(run.app, headers={"X-Flow": "1"}) as session:
        yield session
    team_api.clear_reviews()


class Provider:
    def __init__(self):
        self.calls = []
        self.timegpt = []
        self.action_overrides = {}

    def request(self, method, url, headers, json, timeout):
        assert method == "POST"
        if url.endswith("/v2/forecast"):
            self.timegpt.append(json["series"]["y"])
            return httpx.Response(200, json={"mean": [3] * 24})
        assert url.endswith("/chat/completions")
        assert len(json["messages"]) == 2
        content = codec.loads(json["messages"][1]["content"])
        choices = content["allowed"]
        facts = content["evidence"]
        assert "events" not in str(facts) and "arrival_time" not in str(facts)
        if json["response_format"]["type"] == "json_schema":
            assert (
                list(choices)
                == json["response_format"]["json_schema"]["schema"]["properties"]["choice"]["enum"]
            )
        index = len(self.calls)
        self.calls.append((json["messages"][0]["content"], facts, choices))
        if index in self.action_overrides:
            choice = self.action_overrides[index]
        elif "mean" in choices:
            choice = "tail"
        elif "flag" in choices:
            choice = "flag"
        elif "sustained" in choices:
            choice = "sustained"
        elif "providers" in choices:
            choice = "providers"
        elif "finalists" in facts:
            choice = facts["reviews"]["finance"]["choice"]
        elif "optimizer" in facts:
            choice = list(choices)[max(0, len(choices) - 2)]
        else:
            choice = list(choices)[-1]
        if choice == "rate-limit":
            return httpx.Response(429)
        body = codec.dumps(dict(choice=choice, finding=f"Test observation from step {index}."))
        if choice == "empty":
            body = "{}"
        return httpx.Response(200, json={"choices": [{"message": {"content": body}}]})


@pytest.fixture
def ai(monkeypatch):
    provider = Provider()
    monkeypatch.setattr(httpx, "request", provider.request)
    return provider


def create(client, provider="groq", source="history", **changes):
    overview = client.get("/api/overview").json()
    settings = {"day": overview["day"]["day"], "budget": 5000, "demand": 130, **changes}
    return client.post(
        "/api/team/start",
        json=dict(
            revision=overview["revision"],
            provider=provider,
            source=source,
            settings=settings,
            question="Reduce the longest waits under the spending limit.",
        ),
    )


def advance(client, record, index=None):
    if index is None:
        index = len(record["cards"])
    return client.post(f"/api/team/{record['id']}/step", json=dict(index=index))


def finish(client, record):
    while record["status"] == "active":
        r = advance(client, record)
        assert r.status_code == 200, r.text[:200]
        record = r.json()
    return record


@pytest.mark.parametrize("provider", ["groq", "openai", "gemini"])
def test_roles_share_verified_evidence(client, ai, monkeypatch, provider):
    monkeypatch.setenv(cloud.field(provider), "placeholder-test-key")
    initial = create(client, provider).json()
    assert not initial["cards"] and not ai.calls
    assert client.get("/api/team/" + initial["id"] + "/report").status_code == 422
    record = finish(client, initial)
    assert len(ai.calls) == 7 and not ai.timegpt
    assert [c["agent"] for c in record["cards"]] == [
        "Supervisor",
        "Data Quality",
        "Forecasting",
        "Simulation",
        "Optimization",
        "Financial Intelligence",
        "Supervisor",
    ]
    assert ai.calls[1][1]["supervisor"]["finding"] == record["cards"][0]["finding"]
    assert ai.calls[2][1]["quality"]["choice"] == "flag"
    assert ai.calls[3][1]["window"] == record["cards"][2]["evidence"]["sustained"]
    assert ai.calls[4][1]["sensitivity"]["providers"] == 3
    assert ai.calls[5][1]["optimizer"]["choice"] == record["cards"][4]["choice"]
    assert len(ai.calls[6][1]["reviews"]) == 6
    assert (
        ai.calls[6][1]["reviews"]["finance"]["choice"]
        != ai.calls[6][1]["reviews"]["optimization"]["choice"]
    )
    assert record["selection"]["id"] == record["cards"][5]["choice"]
    assert record["selection"]["extra"] <= 5000
    assert (
        record["cards"][6]["evidence"]["audit"]["remaining"] == 5000 - record["selection"]["extra"]
    )
    assert "placeholder-test-key" not in codec.dumps(record)
    sim = client.post("/api/simulate", json=record["replay"]).json()
    assert sim["plan"]["wait"] == record["selection"]["wait"]
    assert sim["plan"]["cost"] == record["selection"]["day_cost"]
    assert sum(sim["counts"]) == 143
    assert all(r["extra"] <= 5000 for r in record["cards"][4]["evidence"]["plans"].values())
    pdf = client.get("/api/team/" + record["id"] + "/report")
    assert pdf.content.startswith(b"%PDF-") and len(pdf.content) > 3500
    assert advance(client, record, 6).json() == record and len(ai.calls) == 7


def test_no_key_no_network_no_fallback(client, ai, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY")
    r = create(client)
    assert r.status_code == 422 and "GROQ_API_KEY" in r.text
    assert not ai.calls


def test_blocks_invalid_or_out_of_budget_choice(client, ai):
    rec = create(client, budget=0).json()
    for _ in range(4):
        rec = advance(client, rec).json()
    ai.action_overrides[4] = "Z"
    response = advance(client, rec)
    assert response.status_code == 422 and "invalid decision" in response.text
    assert list(ai.calls[4][2]) == ["A"]
    record = finish(client, rec)
    assert record["selection"]["id"] == "A" and record["selection"]["extra"] == 0


def test_pause_rejects_skips_retry_uses_same_step(client, ai):
    record = create(client).json()
    assert advance(client, record, 1).status_code == 422
    updated = advance(client, record).json()
    assert advance(client, record, 0).json() == updated
    assert len(ai.calls) == 1
    ai.action_overrides[1] = "rate-limit"
    r = advance(client, updated)
    assert r.status_code == 422 and "rate limit" in r.text
    ai.action_overrides[2] = "empty"
    assert advance(client, updated).status_code == 422
    assert advance(client, updated).json()["cards"][1]["agent"] == "Data Quality"
    assert len(ai.calls) == 4


@pytest.mark.parametrize(("index", "action"), [(0, "clarify"), (1, "stop")])
def test_early_exit(client, ai, index, action):
    ai.action_overrides[index] = action
    r = finish(client, create(client).json())
    assert r["status"] == "stopped" and len(ai.calls) == index + 1
    assert r["selection"] is None and r["replay"] is None
    assert advance(client, r).json() == r
    assert len(ai.calls) == index + 1


def test_forecast_is_explicit_and_reused_on_retry(client, ai, monkeypatch):
    r = create(client, source="timegpt")
    assert r.status_code == 422 and "NIXTLA_API_KEY" in r.text
    monkeypatch.setenv("NIXTLA_API_KEY", "forecast-placeholder")
    record = create(client, source="timegpt", demand=100).json()
    for _ in range(2):
        record = advance(client, record).json()
    assert not ai.timegpt
    ai.action_overrides[2] = "rate-limit"
    assert advance(client, record).status_code == 422
    r = finish(client, record)
    assert len(ai.timegpt) == 2 and ai.timegpt[0] == ai.timegpt[-1][:-24]
    assert r["day"] == "2016-12-31" and r["projection"]["mean"] == r["replay"]["forecast"]
    sim = client.post("/api/simulate", json=r["replay"]).json()
    assert sum(sim["counts"]) == 72 and sim["plan"]["wait"] == r["selection"]["wait"]


def test_incomplete_day_no_calls_and_invalidation(client, ai):
    record = create(client).json()
    assert (
        client.post("/api/import", content=b"arrival_time\n2025-01-02 08:15:00\n").status_code
        == 200
    )
    assert advance(client, record).status_code == 422
    assert create(client).status_code == 422
    assert not ai.calls
    template = Path(__file__).resolve().parents[1] / "public" / "visits-template.csv"
    assert client.post("/api/import", content=template.read_bytes()).status_code == 200
    rec = finish(client, create(client, demand=100).json())
    assert rec["cards"][1]["evidence"]["measured_waits"] == 104
    assert rec["cards"][3]["evidence"]["baseline_error_pct"] is not None
    assert client.post("/api/reset", json={}).status_code == 200
    assert client.get("/api/team/" + rec["id"] + "/report").status_code == 422


def test_expired_and_discarded(client, ai):
    rec = create(client).json()
    team_api.reviews[rec["id"]].touched -= team_api.TTL + 1
    assert advance(client, rec).status_code == 422
    second = create(client).json()
    assert client.post("/api/team/" + second["id"] + "/clear", json={}).status_code == 200
    assert advance(client, second).status_code == 422
    assert not ai.calls
