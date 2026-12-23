"""Vitalytics Flow. Optional public mode with one temporary workspace per browser."""

import asyncio
import csv
import io
import os
import secrets
import tempfile
import time
from contextlib import asynccontextmanager, closing
from pathlib import Path
from urllib.parse import urlparse

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import Field

HERE = Path(__file__).resolve().parent
load_dotenv(HERE / ".env")
import cloud
import storage
from engine import Scenario, Strict, simulate
from reports import brief
from team_api import clear_reviews, revision
from team_api import router as team_router

public_demo = os.getenv("PUBLIC_DEMO", "").strip().lower() == "true"
password = "" if public_demo else os.getenv("WORKSPACE_PASSWORD", "")
production = os.getenv("PRODUCTION", "false").lower() == "true"
ticket = secrets.token_urlsafe(32)
hosted = production or os.getenv("BIND_HOST", "127.0.0.1") not in ("localhost", "127.0.0.1")
if hosted and not public_demo and len(password) < 16:
    raise RuntimeError("Set WORKSPACE_PASSWORD to 16+ characters or set PUBLIC_DEMO=true.")


PAGES_ORIGIN = "https://ashwinm656.github.io"
visitors = {}


def session_for(req):
    # Only the event loop updates the registry. Never use a cookie as a filename.
    now = time.monotonic()
    for key, item in list(visitors.items()):
        if not item.busy and now - item.last >= 3600:
            item.path.unlink(missing_ok=True)
            del visitors[key]
    key = (req.headers.get("x-flow-session") if req.headers.get("origin") == PAGES_ORIGIN
           else req.cookies.get("flow_session"))
    if key not in visitors:
        if len(visitors) >= 256:
            return None, None
        key = secrets.token_urlsafe(32)
        visitors[key] = storage.Visitor()
    return key, visitors[key]


@asynccontextmanager
async def lifespan(app):
    if not public_demo:
        storage.init()
        yield
        return

    # Use a fresh copy of the bundled data. Never expose the private import database.
    original = storage.STATE, storage.DEMO, storage.ACTIVE
    with tempfile.TemporaryDirectory(prefix="flow-demo-") as folder:
        try:
            storage.STATE = Path(folder)
            storage.DEMO = storage.STATE / "iowa-v1.db"
            storage.ACTIVE = storage.STATE / "import.db"
            storage.init()
            yield
        finally:
            clear_reviews()
            visitors.clear()
            storage.STATE, storage.DEMO, storage.ACTIVE = original


app = FastAPI(
    title="Vitalytics Flow", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None
)


def error(msg, code=422):
    return JSONResponse({"detail": msg}, code)


@app.middleware("http")
async def access(req: Request, next_handler):
    path = req.url.path
    if path.startswith("/api/"):
        if req.headers.get("x-flow") != "1":
            return error("Open the app from the server homepage.", 403)
        if not production and req.url.hostname not in ("127.0.0.1", "localhost", "testserver"):
            return error("Unknown host.", 403)
        origin = req.headers.get("origin")
        pages_request = public_demo and origin == PAGES_ORIGIN
        if origin and not pages_request and urlparse(origin).netloc != req.headers.get("host"):
            return error("Origin mismatch.", 403)
        if (
            password
            and path != "/api/login"
            and not secrets.compare_digest(req.cookies.get("flow", "").encode(), ticket.encode())
        ):
            return error("Enter the workspace password.", 401)
        if req.method == "POST":
            length = req.headers.get("content-length", "")
            if not length.isdigit() or int(length) > (
                storage.LIMIT if path == "/api/import" else 65536
            ):
                return error("Request too large or missing length.", 413)
    session = None
    if public_demo and path.startswith("/api/"):
        key, session = session_for(req)
        if session is None:
            return error("Demo is busy. Please try later.", 503)
        session.busy += 1
        token = storage.visitor.set(session)
    try:
        res = await next_handler(req)
    except Exception as ex:
        print("Request failed", type(ex).__name__)
        return error(
            "The operation failed. Check your server settings and available disk space.", 500
        )
    finally:
        if session is not None:
            storage.visitor.reset(token)
            session.busy -= 1
            session.last = time.monotonic()
    if session is not None and req.headers.get("origin") == PAGES_ORIGIN:
        res.headers["X-Flow-Session"] = key
    elif session is not None:
        res.set_cookie("flow_session", key, httponly=True, secure=production,
                       samesite="strict", max_age=3600)
    res.headers.update(
        {
            "Cache-Control": "no-store" if path.startswith("/api") else "no-cache",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
        }
    )
    return res


# The Pages site uses a per-tab token because cross-site cookies may be blocked.
# Install outside the access middleware so the browser can preflight requests.
if public_demo:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[PAGES_ORIGIN],
        allow_methods=["GET", "POST"],
        allow_headers=["X-Flow", "X-Flow-Session", "Content-Type"],
        expose_headers=["X-Flow-Session"],
    )


@app.exception_handler(RequestValidationError)
async def invalid(req, e):
    return error("Check the input fields, allowed ranges and date.")


@app.exception_handler(ValueError)
async def problem(req, e):
    return error(str(e)[:350])


class Login(Strict):
    password: str


@app.post("/api/login")
def login(body: Login):
    if public_demo:
        return {"ok": True}
    if not secrets.compare_digest(password.encode(), body.password.encode()):
        return error("Incorrect password.", 401)
    r = JSONResponse({"ok": True})
    r.set_cookie("flow", ticket, max_age=28800, httponly=True, samesite="strict", secure=production)
    return r


@app.post("/api/logout")
def logout():
    r = JSONResponse({"ok": True})
    r.delete_cookie("flow")
    return r


@app.get("/health")
def health():
    return {"ready": storage.DEMO.exists()}


@app.get("/api/status")
def status():
    return dict(**cloud.config(), locked=bool(password))


@app.get("/api/overview")
def overview(day: str | None = None):
    with storage.WRITE:
        data = storage.summary(day)
        data["revision"] = revision()
    return data


@app.post("/api/import")
async def upload(req: Request, fill: bool = False):
    if not storage.WRITE.acquire(False):
        return error("Another import is active.", 409)
    try:
        with tempfile.TemporaryDirectory(dir=storage.STATE) as tmp:
            path = Path(tmp) / "upload.csv"
            with path.open("wb") as f:
                async for block in req.stream():
                    f.write(block)
                    if f.tell() > storage.LIMIT:
                        return error("CSV exceeds 500 MB.", 413)
            meta = await asyncio.to_thread(storage.build, path, storage.active_path(), False, fill)
            clear_reviews()
            return meta
    finally:
        storage.WRITE.release()


@app.post("/api/reset")
def reset():
    with storage.WRITE:
        storage.active_path().unlink(missing_ok=True)
        clear_reviews()
    return {"ok": True}


@app.post("/api/simulate")
def run(p: Scenario, search: bool = False):
    return simulate(storage.summary(p.day), p, search)


@app.post("/api/validate")
def validate(p: Scenario):
    from engine import evaluate

    return evaluate(storage.validation_days(p.day), p)


class SQL(Strict):
    sql: str


@app.post("/api/sql")
def sql(b: SQL):
    return storage.query(b.sql)


@app.post("/api/check/{name}")
def check(name: str):
    return cloud.check(name)


@app.post("/api/forecast")
def predict(hours: int = 24):
    if hours not in [24, 48, 72]:
        raise ValueError("Choose 24, 48 or 72 hours.")
    return cloud.forecast(hours)


class Question(Strict):
    provider: str
    question: str = Field(min_length=2, max_length=1600)


class Turn(Strict):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(max_length=4500)


class Ask(Question):
    settings: Scenario
    history: list[Turn] = Field(default_factory=list, max_length=6)


@app.post("/api/draft")
def draft(b: Question):
    return cloud.draft_sql(b.provider, b.question)


@app.post("/api/ask")
def ask(b: Ask):
    return cloud.assistant(b.provider, b.question, b.settings, [x.model_dump() for x in b.history])


@app.post("/api/report")
def report(p: Scenario, archive: bool = False):
    if public_demo and archive:
        return error("Use Download PDF in the public demo.", 403)
    data = storage.summary(p.day)
    payload = brief(simulate(data, p), data)
    if archive:
        return {"blob": cloud.azure(payload)}
    return Response(
        payload,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=Vitalytics-Flow.pdf"},
    )


@app.get("/api/export/{kind}")
def export(kind: str):
    if kind not in ("hourly", "cohorts"):
        raise ValueError("Unknown table.")
    out = io.StringIO()
    with closing(storage.connect()) as db:
        cur = db.execute("select * from " + kind)
        w = csv.writer(out)
        w.writerow([f[0] for f in cur.description])
        w.writerows(cur)
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={kind}.csv"},
    )


app.include_router(team_router)
app.mount("/", StaticFiles(directory=HERE / "public", html=True), name="site")
if __name__ == "__main__":
    import sys
    import threading
    import time
    import webbrowser

    port = int(os.getenv("PORT", "8000"))
    url = f"http://localhost:{port}"
    if not production:
        print(f"Vitalytics Flow  -  {url}", flush=True)
    server = uvicorn.Server(
        uvicorn.Config(
            app,
            host=os.getenv("BIND_HOST", "127.0.0.1"),
            port=port,
            access_log=False,
            proxy_headers=False,
        )
    )
    if "--open" in sys.argv and not production:

        def launch_when_ready():
            while not server.started:
                if server.should_exit:
                    return
                time.sleep(0.1)
            webbrowser.open(url)

        threading.Thread(target=launch_when_ready, daemon=True).start()
    server.run()
