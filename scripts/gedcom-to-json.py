#!/usr/bin/env python3
"""Convert the published, deceased-only GEDCOM files into data/family.json.

Living status is decided upstream by the sync filter, which replaces living
people with "Living /Private/" stubs (see PRIVACY.md for the deceased rules).
This converter does not reclassify anyone; it marks those stubs as
living_placeholder and people marked "1 _LIVING Y" as living_published.

Python 3 standard library only. The output is deterministic: keys are sorted,
lists have a stable order, and meta.generated comes from the GEDCOM header
dates rather than the clock, so regenerating unchanged input is byte-identical.

Usage (from anywhere):
    python3 scripts/gedcom-to-json.py            # write data/family.json
    python3 scripts/gedcom-to-json.py --check    # exit 1 if data/family.json differs
    python3 scripts/gedcom-to-json.py --out DIR  # write DIR/family.json instead
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

SCHEMA_VERSION = "1.0.0"
REPO_ROOT = Path(__file__).resolve().parent.parent
TREES = [("buff", "gedcom/Buff-verified.ged"), ("patten", "gedcom/Patten-verified.ged")]
LFS_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".tif", ".tiff", ".pdf", ".docx", ".rtf"}

EVENT_LABELS = {
    "BIRT": "Birth",
    "CHR": "Christening",
    "BAPM": "Baptism",
    "DEAT": "Death",
    "BURI": "Burial",
    "CREM": "Cremation",
    "RESI": "Residence",
    "OCCU": "Occupation",
    "CENS": "Census",
    "NATU": "Naturalization",
    "IMMI": "Immigration",
    "EMIG": "Emigration",
    "MARR": "Marriage",
    "DIV": "Divorce",
    "EVEN": "Event",
    "_MILT": "Military service",
    "PROB": "Probate",
    "WILL": "Will",
    "GRAD": "Graduation",
    "RETI": "Retirement",
}
EVENT_TAGS = set(EVENT_LABELS)
# Lower sorts first on the same date.
EVENT_ORDER = {
    "BIRT": 0, "CHR": 1, "BAPM": 1, "EVEN": 5, "RESI": 5, "OCCU": 5, "CENS": 5,
    "NATU": 5, "IMMI": 5, "EMIG": 5, "MARR": 5, "_MILT": 5, "DEAT": 8, "BURI": 9, "CREM": 9,
}

MONTHS = {
    "JAN": 1, "FEB": 2, "MAR": 3, "APR": 4, "MAY": 5, "JUN": 6,
    "JUL": 7, "AUG": 8, "SEP": 9, "OCT": 10, "NOV": 11, "DEC": 12,
    "JANUARY": 1, "FEBRUARY": 2, "MARCH": 3, "APRIL": 4, "JUNE": 6, "JULY": 7,
    "AUGUST": 8, "SEPTEMBER": 9, "SEPT": 9, "OCTOBER": 10, "NOVEMBER": 11, "DECEMBER": 12,
}
QUALIFIERS = {
    "ABT": "ABT", "ABOUT": "ABT", "CIRCA": "ABT", "CA": "ABT", "C": "ABT",
    "BEF": "BEF", "BEFORE": "BEF",
    "AFT": "AFT", "AFTER": "AFT",
    "CAL": "CAL", "CALCULATED": "CAL",
    "EST": "EST", "ESTIMATED": "EST",
}

URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>\"']+", re.I)
LOCAL_PREFIXES = ("/home/box/genealogy/", "/home/box/Notes/Hobbies/Genealogy/")


class Node:
    __slots__ = ("level", "tag", "xref", "value", "children")

    def __init__(self, level: int, tag: str, xref: str | None, value: str):
        self.level = level
        self.tag = tag
        self.xref = xref
        self.value = value
        self.children: list[Node] = []

    def kids(self, tag: str) -> list[Node]:
        return [c for c in self.children if c.tag == tag]

    def kid(self, tag: str) -> Node | None:
        for c in self.children:
            if c.tag == tag:
                return c
        return None

    def text(self, tag: str) -> str | None:
        k = self.kid(tag)
        if k is None:
            return None
        v = k.value.strip()
        return v or None


LINE_RE = re.compile(r"^(\d+)\s+(?:(@[^@]+@)\s+)?(\S+)(?:\s(.*))?$")


def parse_gedcom(path: Path) -> list[Node]:
    """Parse a GEDCOM file, joining CONC/CONT into the preceding logical line."""
    logical: list[tuple[int, str | None, str, str]] = []
    raw = path.read_text(encoding="utf-8-sig").splitlines()
    for lineno, line in enumerate(raw, 1):
        if not line.strip():
            continue
        m = LINE_RE.match(line.rstrip("\r"))
        if not m:
            raise SystemExit(f"{path}:{lineno}: cannot parse line")
        level, xref, tag, value = int(m.group(1)), m.group(2), m.group(3), m.group(4) or ""
        if tag in ("CONC", "CONT") and logical:
            pl, px, pt, pv = logical[-1]
            if pt == "OBJE" and px is None and value_is_pointer(pv):
                # Malformed continuation whose NOTE line is missing: keep it as a note.
                logical.append((level, None, "NOTE", value))
                continue
            logical[-1] = (pl, px, pt, pv + ("" if tag == "CONC" else "\n") + value)
            continue
        logical.append((level, xref, tag, value))

    roots: list[Node] = []
    stack: list[Node] = []
    for level, xref, tag, value in logical:
        node = Node(level, tag, xref, value)
        while stack and stack[-1].level >= level:
            stack.pop()
        if stack:
            stack[-1].children.append(node)
        else:
            roots.append(node)
        stack.append(node)
    return roots


def value_is_pointer(value: str) -> bool:
    return bool(re.fullmatch(r"@[^@]+@", value.strip()))


def pointer(value: str) -> str:
    return value.strip().strip("@")


# ---------------------------------------------------------------- dates

def _month(token: str) -> int | None:
    return MONTHS.get(token.rstrip(".").upper())


def _parse_single(text: str) -> tuple[str | None, str]:
    """Return (sortable, precision) for one date without a qualifier."""
    t = text.strip().rstrip(".")
    t = re.sub(r"\s+\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)?$", "", t, flags=re.I).strip()
    if not t:
        return None, "unknown"
    m = re.fullmatch(r"(\d{4})", t)
    if m:
        return m.group(1), "year"
    m = re.fullmatch(r"(\d{1,2})\s+([A-Za-z.]+)\s+(\d{3,4})", t)
    if m and _month(m.group(2)):
        return f"{int(m.group(3)):04d}-{_month(m.group(2)):02d}-{int(m.group(1)):02d}", "day"
    m = re.fullmatch(r"([A-Za-z.]+)\s+(\d{1,2}),?\s+(\d{3,4})", t)
    if m and _month(m.group(1)):
        return f"{int(m.group(3)):04d}-{_month(m.group(1)):02d}-{int(m.group(2)):02d}", "day"
    m = re.fullmatch(r"([A-Za-z.]+)\s+(\d{3,4})", t)
    if m and _month(m.group(1)):
        return f"{int(m.group(2)):04d}-{_month(m.group(1)):02d}", "month"
    m = re.fullmatch(r"(\d{1,2})\s+([A-Za-z.]+)", t)
    if m and _month(m.group(2)):
        return None, "unknown"
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", t)
    if m:
        a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        # Slash dates are month/day/year unless the first number cannot be a month.
        month, day = (b, a) if a > 12 else (a, b)
        if 1 <= month <= 12 and 1 <= day <= 31:
            return f"{y:04d}-{month:02d}-{day:02d}", "day"
    return None, "unknown"


def parse_date(original: str | None) -> dict:
    result = {"sort": None, "end": None, "precision": "unknown", "qualifier": "exact"}
    if not original or not original.strip():
        return result
    t = " ".join(original.split())
    m = re.fullmatch(r"BET\s+(.+?)\s+AND\s+(.+)", t, re.I)
    if m:
        s, p = _parse_single(m.group(1))
        e, _ = _parse_single(m.group(2))
        return {"sort": s, "end": e, "precision": "range", "qualifier": "BET"}
    m = re.fullmatch(r"FROM\s+(.+?)(?:\s+TO\s+(.+))?", t, re.I)
    if m:
        s, p = _parse_single(m.group(1))
        e, _ = _parse_single(m.group(2)) if m.group(2) else (None, "unknown")
        return {"sort": s, "end": e, "precision": "range", "qualifier": "FROM"}
    m = re.fullmatch(r"(\d{4})\s*[-\u2013]\s*(\d{4})", t)
    if m:
        return {"sort": m.group(1), "end": m.group(2), "precision": "range", "qualifier": "BET"}
    qualifier = "exact"
    parts = t.split(" ", 1)
    if len(parts) == 2 and parts[0].rstrip(".").upper() in QUALIFIERS:
        qualifier = QUALIFIERS[parts[0].rstrip(".").upper()]
        t = parts[1]
    s, p = _parse_single(t)
    return {"sort": s, "end": None, "precision": p, "qualifier": qualifier}


def sort_key_for(date: dict) -> str | None:
    s = date.get("sort")
    if not s:
        return None
    bits = s.split("-")
    while len(bits) < 3:
        bits.append("00")
    return "-".join(bits)


# ---------------------------------------------------------------- text

def extract_urls(text: str) -> list[str]:
    urls = []
    for m in URL_RE.finditer(text):
        u = m.group(0).rstrip(".,;:)")
        if u not in urls:
            urls.append(u)
    return urls


class Cleaner:
    """Removes URLs and rewrites or removes local filesystem paths in text."""

    def __init__(self, tracked: set[str]):
        self.tracked = tracked

    def local_path(self, raw: str) -> str | None:
        p = raw.rstrip(".,;:)")
        for prefix in LOCAL_PREFIXES:
            if p.startswith(prefix):
                rel = p[len(prefix):]
                if prefix.startswith("/home/box/Notes"):
                    return None
                return rel if rel in self.tracked else None
        return None

    def clean(self, text: str | None) -> tuple[str | None, list[str], list[str]]:
        """Return (clean text, urls, repo-relative local files mentioned)."""
        if text is None:
            return None, [], []
        urls = extract_urls(text)
        files: list[str] = []

        def repl_local(m: re.Match) -> str:
            raw = m.group(0)
            rel = self.local_path(raw)
            tail = raw[len(raw.rstrip(".,;:)")):]
            if rel:
                if rel not in files and not rel.endswith("/"):
                    files.append(rel)
                return rel + tail
            return "[local file not published]" + tail

        out = re.sub(r"/home/box/[^\s;,)]*", repl_local, text)
        out = URL_RE.sub("", out)
        out = re.sub(r"[ \t]{2,}", " ", out)
        out = re.sub(r"\s+([,;.])", r"\1", out)
        out = re.sub(r"([:;,])\s*(?=[;,]|$)", "", out, flags=re.M)
        out = "\n".join(line.strip() for line in out.split("\n")).strip()
        return (out or None), urls, files


def note_kind(text: str) -> str:
    t = text.strip()
    low = t.lower()
    if "conflict" in low[:80] or low.startswith("birth year conflict"):
        return "conflict"
    if low.startswith("unverified") or "unverified" in low[:60] or "unresolved" in low[:60]:
        return "unverified"
    if "flagged" in low[:40]:
        return "flagged"
    if low.startswith("archive verification"):
        return "verification"
    return "general"


# ---------------------------------------------------------------- media index

class RepoFiles:
    def __init__(self, root: Path):
        self.root = root
        self.tracked = self._tracked()

    def _tracked(self) -> set[str]:
        try:
            out = subprocess.run(
                ["git", "-C", str(self.root), "ls-files", "-z"],
                check=True, capture_output=True,
            ).stdout.decode("utf-8")
            files = {p for p in out.split("\0") if p}
            if files:
                return files
        except (OSError, subprocess.CalledProcessError):
            pass
        return {str(p.relative_to(self.root)) for p in self.root.rglob("*") if p.is_file()}

    def resolve(self, raw: str) -> str | None:
        p = raw.strip().replace("\\", "/")
        if not p:
            return None
        if p.startswith("/home/box/genealogy/"):
            p = p[len("/home/box/genealogy/"):]
        p = p.lstrip("./")
        return p


def is_lfs(path: str) -> bool:
    return Path(path).suffix.lower() in LFS_EXTENSIONS


# ---------------------------------------------------------------- conversion

class TreeConverter:
    def __init__(self, tree: str, ged_rel: str, files: RepoFiles):
        self.tree = tree
        self.ged_rel = ged_rel
        self.files = files
        self.cleaner = Cleaner(files.tracked)
        self.records = parse_gedcom(files.root / ged_rel)
        self.by_xref: dict[str, Node] = {}
        for r in self.records:
            if r.xref:
                self.by_xref[pointer(r.xref)] = r
        self.media_by_path: dict[str, str] = {}
        self.media: list[dict] = []
        self.warnings: list[str] = []

    def gid(self, xref: str) -> str:
        return f"{self.tree}:{pointer(xref)}"

    # media -----------------------------------------------------------
    def build_media(self) -> None:
        for r in self.records:
            if r.tag != "OBJE" or not r.xref:
                continue
            mid = self.gid(r.xref)
            raw = (r.value or "").strip()
            file_node = r.kid("FILE")
            if file_node is not None:
                raw = file_node.value.strip()
            rel = self.files.resolve(raw) if raw else None
            available = bool(rel and rel in self.files.tracked)
            title = None
            fmt = None
            if file_node is not None:
                title = file_node.text("TITL")
                fmt = file_node.text("FORM")
            title = title or r.text("TITL")
            fmt = fmt or r.text("FORM")
            desc = r.text("_DSCR")
            date = r.text("DATE")
            clean_title, urls_t, _ = self.cleaner.clean(title)
            clean_desc, urls_d, _ = self.cleaner.clean(desc)
            entry = {
                "id": mid,
                "tree": self.tree,
                "xref": r.xref,
                "path": rel if available else None,
                "available": available,
                "lfs": bool(available and is_lfs(rel)),
                "title": clean_title,
                "description": clean_desc,
                "format": (fmt or (Path(rel).suffix.lstrip(".") if rel else "") or None),
                "date": date,
                "external_refs": sorted(set(urls_t + urls_d)),
            }
            if entry["format"]:
                entry["format"] = entry["format"].lower()
            self.media.append(entry)
            if available and rel not in self.media_by_path:
                self.media_by_path[rel] = mid

    def media_for_paths(self, paths: list[str]) -> list[str]:
        ids = []
        for p in paths:
            mid = self.media_by_path.get(p)
            if mid and mid not in ids:
                ids.append(mid)
        return ids

    def archive_paths_in(self, text: str) -> list[str]:
        """Find published archive files named in citation text."""
        found: list[str] = []
        base = f"ancestry-archive/{self.tree}/"
        pattern = re.compile(
            r"(?:ancestry-archive/(?:buff|patten)/)?(?:people/)?([A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+\.[A-Za-z0-9]{2,5})"
        )
        for m in pattern.finditer(text):
            tail = m.group(1)
            for cand in (base + tail, base + "people/" + tail, m.group(0)):
                cand = cand.lstrip("./")
                if cand in self.files.tracked:
                    if cand not in found:
                        found.append(cand)
                    break
        for m in re.finditer(r"\band\s+(media-[A-Za-z0-9\-]+\.[A-Za-z0-9]{2,5})", text):
            if found:
                sibling = str(Path(found[-1]).parent / m.group(1))
                if sibling in self.files.tracked and sibling not in found:
                    found.append(sibling)
        for m in re.finditer(r"records/[A-Za-z0-9_./\-]+\.[A-Za-z0-9]{2,5}", text):
            if m.group(0) in self.files.tracked and m.group(0) not in found:
                found.append(m.group(0))
        return found

    # citations -------------------------------------------------------
    def citation(self, node: Node) -> dict:
        src = node.value.strip()
        source_id = self.gid(src) if value_is_pointer(src) else None
        page_raw = node.text("PAGE")
        texts: list[str] = []
        urls: list[str] = []
        media_ids: list[str] = []
        data = node.kid("DATA")
        if data is not None:
            if data.value.strip():
                texts.append(data.value.strip())
            for t in data.kids("TEXT"):
                if t.value.strip():
                    texts.append(t.value.strip())
            for w in data.kids("WWW"):
                urls.extend(extract_urls(w.value) or ([w.value.strip()] if w.value.strip() else []))
        for w in node.kids("WWW"):
            urls.extend(extract_urls(w.value) or ([w.value.strip()] if w.value.strip() else []))
        page, page_urls, page_files = self.cleaner.clean(page_raw)
        urls.extend(page_urls)
        clean_texts = []
        files = list(page_files)
        for t in texts:
            ct, tu, tf = self.cleaner.clean(t)
            urls.extend(tu)
            files.extend(tf)
            if ct:
                clean_texts.append(ct)
        for candidate in [page_raw or ""] + texts:
            files.extend(self.archive_paths_in(candidate))
        for o in node.kids("OBJE"):
            if value_is_pointer(o.value):
                media_ids.append(self.gid(o.value))
        for mid in self.media_for_paths(files):
            if mid not in media_ids:
                media_ids.append(mid)
        notes = []
        for n in node.kids("NOTE"):
            ct, nu, _ = self.cleaner.clean(n.value)
            urls.extend(nu)
            if ct:
                notes.append(ct)
        cite = {
            "source_id": source_id,
            "page": page,
            "text": "\n".join(clean_texts) or None,
            "media_ids": media_ids,
            "external_refs": sorted(set(urls)),
        }
        if source_id is None and src:
            cite["source_text"] = self.cleaner.clean(src)[0]
        if notes:
            cite["notes"] = notes
        return cite

    def citations(self, node: Node) -> list[dict]:
        return [self.citation(c) for c in node.kids("SOUR")]

    def notes(self, node: Node) -> list[dict]:
        out = []
        for n in node.kids("NOTE"):
            text, urls, _ = self.cleaner.clean(n.value)
            if not text:
                continue
            item = {"kind": note_kind(text), "text": text}
            if urls:
                item["external_refs"] = sorted(set(urls))
            out.append(item)
        return out

    def event(self, node: Node, order: int) -> dict:
        tag = node.tag
        label = EVENT_LABELS.get(tag, tag)
        type_text = node.text("TYPE")
        value = node.value.strip()
        if tag in ("EVEN",) and value:
            label = value
        original = node.text("DATE")
        date = parse_date(original)
        place, place_urls, _ = self.cleaner.clean(node.text("PLAC"))
        addr, _, _ = self.cleaner.clean(node.text("ADDR"))
        ev_notes = self.notes(node)
        media_ids = [self.gid(o.value) for o in node.kids("OBJE") if value_is_pointer(o.value)]
        cites = self.citations(node)
        for c in cites:
            for mid in c["media_ids"]:
                if mid not in media_ids:
                    media_ids.append(mid)
        ev = {
            "type": tag.lstrip("_"),
            "label": label,
            "event_type": type_text,
            "value": self.cleaner.clean(value)[0] if value and tag not in ("EVEN",) else None,
            "date": original,
            "date_parsed": date,
            "sort_key": sort_key_for(date),
            "place": place,
            "address": addr,
            "notes": ev_notes,
            "citations": cites,
            "media_ids": media_ids,
            "_order": order,
        }
        if place_urls:
            ev["external_refs"] = sorted(set(place_urls))
        return ev

    @staticmethod
    def sort_events(events: list[dict]) -> list[dict]:
        def key(ev: dict):
            sk = ev["sort_key"]
            return (
                sk is None,
                sk or "",
                EVENT_ORDER.get("_" + ev["type"] if ev["type"] == "MILT" else ev["type"], 5),
                ev["_order"],
            )
        out = sorted(events, key=key)
        for ev in out:
            ev.pop("_order", None)
        return out

    def summary(self, events: list[dict], tag: str) -> dict | None:
        for ev in events:
            if ev["type"] == tag:
                return {
                    "date": ev["date"],
                    "date_parsed": ev["date_parsed"],
                    "place": ev["place"],
                    "citations": ev["citations"],
                }
        return None

    # people ----------------------------------------------------------
    def person(self, r: Node) -> dict:
        names = r.kids("NAME")
        living = any(n.value.strip() == "Living /Private/" for n in names)
        living_published = (not living) and any(
            c.tag == "_LIVING" and c.value.strip().upper() in ("Y", "YES", "1")
            for c in r.children
        )

        def name_obj(n: Node) -> dict:
            full = n.value.strip()
            given = n.text("GIVN")
            surname = n.text("SURN")
            if given is None or surname is None:
                m = re.match(r"^(.*?)\s*/([^/]*)/\s*(.*)$", full)
                if m:
                    given = given if given is not None else (m.group(1).strip() or None)
                    surname = surname if surname is not None else (m.group(2).strip() or None)
                    suffix = m.group(3).strip() or None
                else:
                    suffix = None
            else:
                m = re.match(r"^.*?/[^/]*/\s*(.*)$", full)
                suffix = (m.group(1).strip() or None) if m else None
            suffix = n.text("NSFX") or suffix
            obj = {
                "full": full.replace("/", "").replace("  ", " ").strip() if not living else full,
                "gedcom": full,
                "given": given,
                "surname": surname,
                "suffix": suffix,
                "nickname": n.text("NICK"),
                "type": n.text("TYPE"),
                "citations": self.citations(n),
            }
            return obj

        primary = name_obj(names[0]) if names else None
        alternates = [name_obj(n) for n in names[1:]]
        nick = r.text("NICK")
        if nick and primary is not None and not primary["nickname"]:
            primary["nickname"] = nick

        events = []
        order = 0
        for c in r.children:
            if c.tag in EVENT_TAGS:
                events.append(self.event(c, order))
                order += 1
        timeline = self.sort_events(events)

        parent_families = []
        for f in r.kids("FAMC"):
            pedi = (f.text("PEDI") or "birth").lower()
            parent_families.append({
                "family_id": self.gid(f.value),
                "pedigree": pedi,
                "citations": self.citations(f),
            })
        spouse_families = [self.gid(f.value) for f in r.kids("FAMS")]
        media_ids = []
        for o in r.kids("OBJE"):
            if value_is_pointer(o.value):
                mid = self.gid(o.value)
                if mid not in media_ids:
                    media_ids.append(mid)
        links = []
        for w in r.kids("_WLNK"):
            title, _, _ = self.cleaner.clean(w.text("TITL"))
            urls = []
            for n in w.kids("NOTE"):
                urls.extend(extract_urls(n.value))
            links.append({"title": title, "external_refs": sorted(set(urls))})

        person = {
            "id": self.gid(r.xref),
            "tree": self.tree,
            "xref": r.xref,
            "living_placeholder": living,
            "living_published": living_published,
            "name": primary,
            "alternate_names": alternates,
            "sex": r.text("SEX"),
            "birth": self.summary(timeline, "BIRT"),
            "death": self.summary(timeline, "DEAT"),
            "burial": self.summary(timeline, "BURI"),
            "timeline": timeline,
            "parent_families": parent_families,
            "spouse_families": spouse_families,
            "media_ids": media_ids,
            "notes": self.notes(r),
            "citations": self.citations(r),
            "links": links,
        }
        if living:
            # Placeholders carry only structure, whatever the GEDCOM holds.
            person.update({
                "alternate_names": [], "birth": None, "death": None, "burial": None,
                "timeline": [], "media_ids": [], "notes": [], "citations": [], "links": [],
            })
        return person

    # families --------------------------------------------------------
    def family(self, r: Node, people: dict[str, dict]) -> dict:
        husband = self.gid(r.kid("HUSB").value) if r.kid("HUSB") else None
        wife = self.gid(r.kid("WIFE").value) if r.kid("WIFE") else None
        fid = self.gid(r.xref)
        children = []
        for c in r.kids("CHIL"):
            cid = self.gid(c.value)
            pedi = "birth"
            cites: list[dict] = []
            child = people.get(cid)
            if child:
                for pf in child["parent_families"]:
                    if pf["family_id"] == fid:
                        pedi = pf["pedigree"]
                        cites = pf["citations"]
            children.append({"id": cid, "pedigree": pedi, "citations": cites})
        events = []
        order = 0
        for c in r.children:
            if c.tag in EVENT_TAGS:
                events.append(self.event(c, order))
                order += 1
        living_spouse = any(
            people.get(p, {}).get("living_placeholder") for p in (husband, wife) if p
        )
        fam = {
            "id": fid,
            "tree": self.tree,
            "xref": r.xref,
            "husband": husband,
            "wife": wife,
            "children": children,
            "events": self.sort_events(events),
            "notes": self.notes(r),
            "citations": self.citations(r),
            "media_ids": [self.gid(o.value) for o in r.kids("OBJE") if value_is_pointer(o.value)],
            "has_living_spouse": living_spouse,
        }
        if living_spouse:
            fam.update({"events": [], "notes": [], "citations": [], "media_ids": []})
        return fam

    def source(self, r: Node) -> dict:
        title, tu, _ = self.cleaner.clean(r.text("TITL"))
        author, au, _ = self.cleaner.clean(r.text("AUTH"))
        publ, pu, _ = self.cleaner.clean(r.text("PUBL"))
        text, xu, _ = self.cleaner.clean(r.text("TEXT"))
        urls = tu + au + pu + xu
        repos = []
        for rp in r.kids("REPO"):
            if value_is_pointer(rp.value):
                repos.append(self.gid(rp.value))
            for c in rp.kids("CALN"):
                pass
        notes = self.notes(r)
        return {
            "id": self.gid(r.xref),
            "tree": self.tree,
            "xref": r.xref,
            "title": title,
            "author": author,
            "publication": publ,
            "text": text,
            "repository_ids": repos,
            "notes": notes,
            "external_refs": sorted(set(urls)),
        }

    def repository(self, r: Node) -> dict:
        name, _, _ = self.cleaner.clean(r.text("NAME"))
        urls = []
        addr = r.kid("ADDR")
        if addr is not None:
            urls.extend(extract_urls(addr.value))
        for w in r.kids("WWW"):
            urls.extend(extract_urls(w.value) or [w.value.strip()])
        return {
            "id": self.gid(r.xref),
            "tree": self.tree,
            "xref": r.xref,
            "name": name,
            "external_refs": sorted(set(urls)),
        }


def header_date(records: list[Node]) -> str | None:
    for r in records:
        if r.tag == "HEAD":
            d = r.text("DATE")
            parsed = parse_date(d)
            return parsed["sort"]
    return None


def build(root: Path) -> dict:
    files = RepoFiles(root)
    people: list[dict] = []
    families: list[dict] = []
    sources: list[dict] = []
    repositories: list[dict] = []
    media: list[dict] = []
    tree_meta = []
    converters = []
    for tree, rel in TREES:
        conv = TreeConverter(tree, rel, files)
        converters.append(conv)
        conv.build_media()
        tree_people = {}
        for r in conv.records:
            if r.tag == "INDI" and r.xref:
                p = conv.person(r)
                tree_people[p["id"]] = p
        people.extend(tree_people.values())
        for r in conv.records:
            if r.tag == "FAM" and r.xref:
                families.append(conv.family(r, tree_people))
            elif r.tag == "SOUR" and r.xref:
                sources.append(conv.source(r))
            elif r.tag == "REPO" and r.xref:
                repositories.append(conv.repository(r))
        media.extend(conv.media)
        data = (root / rel).read_bytes()
        tree_meta.append({
            "tree": tree,
            "file": rel,
            "sha256": hashlib.sha256(data).hexdigest(),
            "header_date": header_date(conv.records),
        })

    people.sort(key=lambda p: (p["tree"], p["id"]))
    families.sort(key=lambda f: (f["tree"], f["id"]))
    sources.sort(key=lambda s: (s["tree"], s["id"]))
    repositories.sort(key=lambda s: (s["tree"], s["id"]))
    media.sort(key=lambda s: (s["tree"], s["id"]))

    # Source usage: every person or family a source supports.
    usage: dict[str, set[str]] = {s["id"]: set() for s in sources}

    def visit_citations(cites, owner):
        for c in cites:
            if c.get("source_id") in usage:
                usage[c["source_id"]].add(owner)

    for p in people:
        visit_citations(p["citations"], p["id"])
        for n in [p["name"]] + p["alternate_names"]:
            if n:
                visit_citations(n["citations"], p["id"])
        for ev in p["timeline"]:
            visit_citations(ev["citations"], p["id"])
        for pf in p["parent_families"]:
            visit_citations(pf["citations"], p["id"])
    for f in families:
        visit_citations(f["citations"], f["id"])
        for ev in f["events"]:
            visit_citations(ev["citations"], f["id"])
    for s in sources:
        s["supports"] = sorted(usage[s["id"]])

    dates = [t["header_date"] for t in tree_meta if t["header_date"]]
    generated = max(dates) if dates else None
    events_count = sum(len(p["timeline"]) for p in people) + sum(len(f["events"]) for f in families)
    citations_count = 0

    def count_cites(cites):
        return len(cites)

    for p in people:
        citations_count += count_cites(p["citations"])
        for n in [p["name"]] + p["alternate_names"]:
            if n:
                citations_count += count_cites(n["citations"])
        for ev in p["timeline"]:
            citations_count += count_cites(ev["citations"])
        for pf in p["parent_families"]:
            citations_count += count_cites(pf["citations"])
    for f in families:
        citations_count += count_cites(f["citations"])
        for ev in f["events"]:
            citations_count += count_cites(ev["citations"])

    return {
        "meta": {
            "schema_version": SCHEMA_VERSION,
            "generator": "scripts/gedcom-to-json.py",
            "generated": generated,
            "generated_note": "Date from the GEDCOM headers, not the clock, so output is reproducible.",
            "sources": tree_meta,
            "counts": {
                "people": len(people),
                "living_placeholders": sum(1 for p in people if p["living_placeholder"]),
                "living_published": sum(1 for p in people if p["living_published"]),
                "families": len(families),
                "events": events_count,
                "sources": len(sources),
                "citations": citations_count,
                "media": len(media),
                "media_available": sum(1 for m in media if m["available"]),
                "repositories": len(repositories),
            },
        },
        "people": people,
        "families": families,
        "sources": sources,
        "media": media,
        "repositories": repositories,
    }


def dumps(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(REPO_ROOT), help="repository root")
    ap.add_argument("--out", default=None, help="output directory (default: <root>/data)")
    ap.add_argument("--check", action="store_true", help="fail if committed JSON is stale")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    out_dir = Path(args.out).resolve() if args.out else root / "data"
    text = dumps(build(root))
    target = out_dir / "family.json"
    if args.check:
        if not target.exists():
            print(f"{target} is missing; run scripts/gedcom-to-json.py", file=sys.stderr)
            return 1
        if target.read_text(encoding="utf-8") != text:
            print(f"{target} differs from regenerated output; run scripts/gedcom-to-json.py and commit", file=sys.stderr)
            return 1
        print(f"{target} is up to date")
        return 0
    out_dir.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")
    counts = json.loads(text)["meta"]["counts"]
    print(json.dumps({"wrote": str(target), "counts": counts}, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
