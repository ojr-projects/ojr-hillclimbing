#!/usr/bin/env python3
"""Validate every cards/<slug>/card.json and compile them into feed.json.

Stdlib only. Run from anywhere:  python3 scripts/build.py
Exit code 1 (and nothing written) if any card is invalid.
"""
from __future__ import annotations

import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CARDS = ROOT / "cards"
OUT = ROOT / "feed.json"

STATUSES = {"success", "ongoing", "failure"}
KINDS = {"data", "step", "pass", "warn", "fail", "stop"}
VERDICTS = {"killed", "parked", "dropped"}
REQUIRED = {
    "failure": ["verdict", "tried", "why_failed"],
    "ongoing": ["stage", "trying", "impact", "big_picture"],
    "success": ["did", "impact", "big_picture", "headline"],
}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def check(card: dict, folder: Path) -> list[str]:
    errs: list[str] = []
    need = ["slug", "status", "title", "date", "process"]
    for k in need:
        if not card.get(k):
            errs.append(f"missing '{k}'")
    if errs:
        return errs
    if card["slug"] != folder.name:
        errs.append(f"slug '{card['slug']}' != folder name '{folder.name}'")
    st = card["status"]
    if st not in STATUSES:
        return errs + [f"status must be one of {sorted(STATUSES)}"]
    if not DATE.match(str(card["date"])):
        errs.append("date must be YYYY-MM-DD")
    for k in REQUIRED[st]:
        if not card.get(k):
            errs.append(f"{st} card missing '{k}'")
    if st == "failure" and card.get("verdict") not in VERDICTS:
        errs.append(f"verdict must be one of {sorted(VERDICTS)}")
    if st == "ongoing" and len(card.get("stage", "")) > 120:
        errs.append("stage should be a one-liner (<= 120 chars)")
    if card.get("repo_url") and not re.fullmatch(r"https://github\.com/[\w.-]+/[\w.-]+/?", card["repo_url"]):
        errs.append("repo_url must be a https://github.com/<owner>/<repo> URL")
    if st in ("success", "ongoing") and not card.get("tool"):
        errs.append(f"{st} card missing 'tool' (the tool/package name shown in the title)")
    if st == "success":
        if not (card.get("doi") or card.get("preprint_url")):
            errs.append("success card needs 'doi' or 'preprint_url'")
        imgs = card.get("headline") or []
        if not 1 <= len(imgs) <= 3:
            errs.append("headline must have 1-3 images")
        for im in imgs:
            src = im.get("src", "")
            if not src.startswith(("http://", "https://")) and not (folder / src).is_file():
                errs.append(f"headline image not found: {src}")

    proc = card["process"]
    if proc.get("svg"):
        if not (folder / proc["svg"]).is_file():
            errs.append(f"process.svg not found: {proc['svg']}")
        return errs
    if "events" in proc:
        return errs + check_timeline(proc)
    nodes = proc.get("nodes") or []
    ids = [n.get("id") for n in nodes]
    if not nodes:
        errs.append("process.nodes is empty")
    if len(set(ids)) != len(ids):
        errs.append("process node ids must be unique")
    for n in nodes:
        if not n.get("id") or not n.get("label"):
            errs.append(f"process node needs id + label: {n}")
        if n.get("kind", "step") not in KINDS:
            errs.append(f"node '{n.get('id')}' kind must be one of {sorted(KINDS)}")
    for e in proc.get("edges") or []:
        if len(e) < 2 or e[0] not in ids or e[1] not in ids:
            errs.append(f"bad edge {e}")
    # cycle check (layout needs a DAG)
    adj = {i: [] for i in ids}
    for e in proc.get("edges") or []:
        if len(e) >= 2 and e[0] in adj:
            adj[e[0]].append(e[1])
    state: dict = {}

    def dfs(u) -> bool:
        state[u] = 1
        for v in adj.get(u, []):
            if state.get(v) == 1 or (v not in state and dfs(v)):
                return True
        state[u] = 2
        return False

    if any(i not in state and dfs(i) for i in ids):
        errs.append("process edges contain a cycle")
    return errs


EV_TYPES = {"audit", "version", "checkpoint", "run", "lock", "end"}
VERDICTS_AUDIT = {"nogo", "go", "pass", "conditional"}
OUTCOMES = {"promoted", "ongoing", "parked", "killed", "dropped"}
ARM_ENDS = {"merge", "kill", "open"}
COMB_MARKS = {"fail", "narrow", "deviation", "gap"}
STEERS = re.compile(r"^(?:[hscprwHSCPRW][*~]?)*$")


def check_timeline(p: dict) -> list[str]:
    errs: list[str] = []
    ev = p.get("events") or []
    if len(ev) < 3:
        errs.append("process.events needs at least 3 events")
    ids = [e.get("id") for e in ev]
    if None in ids or len(set(ids)) != len(ids):
        errs.append("every event needs a unique id")
    stage_ids = {s.get("id") for s in p.get("stages") or []}
    for e in ev:
        t, eid = e.get("type"), e.get("id")
        if t not in EV_TYPES:
            errs.append(f"event '{eid}': type must be one of {sorted(EV_TYPES)}")
        if e.get("stage") and stage_ids and e["stage"] not in stage_ids:
            errs.append(f"event '{eid}': unknown stage '{e['stage']}'")
        if t == "audit" and e.get("verdict") not in VERDICTS_AUDIT:
            errs.append(f"audit '{eid}': verdict must be one of {sorted(VERDICTS_AUDIT)}")
        if t == "end" and e.get("outcome") not in OUTCOMES:
            errs.append(f"end '{eid}': outcome must be one of {sorted(OUTCOMES)}")
        if e.get("steers") and not STEERS.match(e["steers"].replace(" ", "")):
            errs.append(f"event '{eid}': steers must use letters hscprw (UPPER = blocking) with optional * or ~")
    if ev and ev[-1].get("type") != "end":
        errs.append("the last event must be type 'end'")
    pos = {i: k for k, i in enumerate(ids)}
    for a in p.get("arms") or []:
        lab = a.get("label", "?")
        if a.get("from") not in pos:
            errs.append(f"arm '{lab}': 'from' must be an event id")
        if a.get("to") and a["to"] not in pos:
            errs.append(f"arm '{lab}': 'to' must be an event id")
        if a.get("end", "merge" if a.get("to") else "open") not in ARM_ENDS:
            errs.append(f"arm '{lab}': end must be one of {sorted(ARM_ENDS)}")
        if a.get("end") == "merge" and not a.get("to"):
            errs.append(f"arm '{lab}': end 'merge' needs 'to'")
        if a.get("from") in pos and a.get("to") in pos and pos[a["to"]] < pos[a["from"]]:
            errs.append(f"arm '{lab}': 'to' comes before 'from'")
        for at, s in (a.get("tests") or {}).items():
            if at not in pos or not re.fullmatch(r"[+-]+", s):
                errs.append(f"arm '{lab}': tests must map event ids to strings of + and -")
    for c in p.get("comb") or []:
        if c.get("at") not in pos or c.get("mark") not in COMB_MARKS or not c.get("text"):
            errs.append(f"comb item needs at (event id), mark {sorted(COMB_MARKS)} and text: {c}")
    for t in p.get("tiers") or []:
        if t.get("look") and t["look"] not in pos:
            errs.append(f"tier '{t.get('label')}': look must be an event id")
    return errs


def main() -> int:
    cards, bad = [], 0
    for f in sorted(CARDS.glob("*/card.json")):
        try:
            card = json.loads(f.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            print(f"✗ {f.parent.name}: invalid JSON: {e}")
            bad += 1
            continue
        errs = check(card, f.parent)
        if errs:
            bad += 1
            for e in errs:
                print(f"✗ {f.parent.name}: {e}")
            continue
        # make image paths site-relative
        for im in card.get("headline") or []:
            if not im["src"].startswith(("http://", "https://", "/")):
                im["src"] = f"cards/{f.parent.name}/{im['src']}"
        cards.append(card)
    if bad:
        print(f"\n{bad} invalid card(s); feed.json NOT written.")
        return 1
    cards.sort(key=lambda c: c["date"], reverse=True)
    OUT.write_text(json.dumps({"built": datetime.date.today().isoformat(), "cards": cards}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    counts = {s: sum(c["status"] == s for c in cards) for s in ("success", "ongoing", "failure")}
    print(f"✓ feed.json: {len(cards)} cards  {counts}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
