"""Private in-memory reviews. One independent hosted call per step."""

import secrets
import threading
import time
from dataclasses import dataclass, field

from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import Field

import storage
from agents import Review, ReviewRequest
from engine import Strict
from reports import team_brief

router = APIRouter(prefix="/api/team")
TTL = 1800
CAP = 6
guard = threading.Lock()
generation = secrets.token_hex(12)


@dataclass
class Ticket:
    review: Review
    owner: object = field(default_factory=storage.visitor.get)
    touched: float = field(default_factory=time.monotonic)
    lock: threading.Lock = field(default_factory=threading.Lock)


reviews: dict[str, Ticket] = {}


class Step(Strict):
    index: int = Field(ge=0, le=6)


def revision():
    owner = storage.visitor.get()
    return owner.revision if owner else generation


def clear_reviews():
    global generation
    with guard:
        owner = storage.visitor.get()
        if owner is None:
            generation = secrets.token_hex(12)
            reviews.clear()
        else:
            owner.revision = secrets.token_hex(12)
            for key, item in list(reviews.items()):
                if item.owner is owner:
                    reviews.pop(key)


def stale():
    return ValueError(
        "The review expired or the dataset changed. Reload the workspace and start a new review."
    )


def prune():
    now = time.monotonic()
    for name, ticket in list(reviews.items()):
        if now - ticket.touched > TTL and not ticket.lock.locked():
            reviews.pop(name)


def snapshot(name, ticket):
    with guard:
        if reviews.get(name) is not ticket:
            raise stale()
        ticket.touched = time.monotonic()
        return {"id": name, **ticket.review.public()}


def get_ticket(name):
    with guard:
        prune()
        ticket = reviews.get(name)
        if not ticket or ticket.owner is not storage.visitor.get():
            raise stale()
        return ticket


@router.post("/start")
def start(req: ReviewRequest):
    with storage.WRITE:
        if req.revision != revision():
            raise stale()
        review = Review(req, storage.summary(req.settings.day), storage.series())
        ticket = Ticket(review)
        name = secrets.token_hex(16)
        with guard:
            prune()
            if len(reviews) >= CAP:
                available = [k for k, t in reviews.items() if not t.lock.locked() and t.owner is storage.visitor.get()]
                if not available:
                    raise ValueError("Too many active reviews. Wait for one to finish.")
                reviews.pop(min(available, key=lambda k: reviews[k].touched))
            reviews[name] = ticket
        return snapshot(name, ticket)


@router.post("/{name}/step")
def advance(name: str, step: Step):
    ticket = get_ticket(name)
    if not ticket.lock.acquire(blocking=False):
        raise ValueError("This step is already running. Wait before resuming.")
    try:
        snapshot(name, ticket)
        done = len(ticket.review.cards)
        if step.index > done:
            raise ValueError("An earlier review step must finish first.")
        if step.index == done:
            ticket.review.advance()
        # A retry of an already completed index returns the stored result at no cost.
        return snapshot(name, ticket)
    finally:
        ticket.lock.release()


@router.get("/{name}/report")
def download(name: str):
    ticket = get_ticket(name)
    with ticket.lock:
        record = snapshot(name, ticket)
    if record["status"] != "complete":
        raise ValueError("Finish the review before downloading a report.")
    return Response(
        team_brief(record),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=Vitalytics-Team.pdf"},
    )


@router.post("/{name}/clear")
def remove(name: str):
    with guard:
        if name in reviews and reviews[name].owner is storage.visitor.get():
            reviews.pop(name, None)
    return {"ok": True}
