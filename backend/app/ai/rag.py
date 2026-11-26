"""
Local RAG retrieval for IndiaShop application guidance and return/refund policy.

The policy document is the source of truth. This module deliberately does
not invent default return windows or refund rules when the document is
missing or no relevant section can be found.
"""
from __future__ import annotations

import os
import re
from difflib import get_close_matches
from pathlib import Path
from typing import Dict, List, Optional, Tuple

# In Docker, mount the policy document at /data/return_policy.txt or set
# POLICY_PATH to its actual path. Local development uses the project data folder.
_CONFIGURED_POLICY_PATH = os.environ.get("POLICY_PATH", "/data/return_policy.txt")
_CONFIGURED_APP_HELP_PATH = os.environ.get("APP_HELP_PATH", "/data/application_help.txt")

_POLICY_SECTIONS: List[Dict[str, str]] = []
_POLICY_SOURCE: Optional[Path] = None
_POLICY_MTIME: Optional[float] = None


def _candidate_paths() -> List[Path]:
    """Return policy locations in priority order, without duplicate paths."""
    candidates = [Path(_CONFIGURED_POLICY_PATH).expanduser()]
    module_path = Path(__file__).resolve()
    candidates.extend((
        module_path.parents[3] / "data" / "return_policy.txt",
        module_path.parents[2] / "data" / "return_policy.txt",
    ))

    unique: List[Path] = []
    seen = set()
    for path in candidates:
        normalized = str(path.resolve())
        if normalized not in seen:
            seen.add(normalized)
            unique.append(path)
    return unique


def _app_help_candidate_paths() -> List[Path]:
    module_path = Path(__file__).resolve()
    candidates = [
        Path(_CONFIGURED_APP_HELP_PATH).expanduser(),
        module_path.parents[3] / "data" / "application_help.txt",
        module_path.parents[2] / "data" / "application_help.txt",
    ]
    unique: List[Path] = []
    seen = set()
    for path in candidates:
        normalized = str(path.resolve())
        if normalized not in seen:
            seen.add(normalized)
            unique.append(path)
    return unique


def _find_policy_file() -> Optional[Path]:
    for path in _candidate_paths():
        if path.is_file():
            return path
    return None


def _split_sections(policy_text: str) -> List[Dict[str, str]]:
    """
    Split a plain-text/Markdown policy into sections.

    Supports Markdown headings (# Heading), all-caps headings, and
    underlined headings (Heading followed by === or ---).
    """
    lines = policy_text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    sections: List[Dict[str, str]] = []
    title = "General policy"
    body: List[str] = []

    def flush() -> None:
        nonlocal body, title
        text = "\n".join(body).strip()
        if text:
            sections.append({"title": title.strip(), "body": text})
        body = []

    i = 0
    while i < len(lines):
        line = lines[i].strip()
        next_line = lines[i + 1].strip() if i + 1 < len(lines) else ""

        markdown_heading = re.match(r"^#{1,6}\s+(.+?)\s*#*$", line)
        underlined_heading = bool(
            line and next_line and re.fullmatch(r"(?:={3,}|-{3,})", next_line)
        )
        uppercase_heading = bool(
            line
            and len(line) <= 100
            and re.search(r"[A-Z]", line)
            and line == line.upper()
            and re.search(r"[A-Z]", line)
            and not line.startswith(("-", "*", "•"))
        )

        if markdown_heading or underlined_heading or uppercase_heading:
            flush()
            if markdown_heading:
                title = markdown_heading.group(1).strip()
            else:
                title = line
            i += 2 if underlined_heading else 1
            continue

        body.append(lines[i])
        i += 1

    flush()
    if not sections and policy_text.strip():
        sections.append({"title": "Return and refund policy", "body": policy_text.strip()})
    return sections


def _load_policy(force_reload: bool = False) -> Tuple[List[Dict[str, str]], Optional[Path]]:
    """Load policy sections and reload if the file changes."""
    global _POLICY_SECTIONS, _POLICY_SOURCE, _POLICY_MTIME

    source = _find_policy_file()
    if source is None:
        _POLICY_SECTIONS = []
        _POLICY_SOURCE = None
        _POLICY_MTIME = None
        return [], None

    try:
        mtime = source.stat().st_mtime
        if (
            not force_reload
            and _POLICY_SOURCE == source
            and _POLICY_MTIME == mtime
            and _POLICY_SECTIONS
        ):
            return _POLICY_SECTIONS, source

        text = source.read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        return [], source

    sections = _split_sections(text)
    _POLICY_SECTIONS = sections
    _POLICY_SOURCE = source
    _POLICY_MTIME = mtime
    return sections, source


def _tokens(value: str) -> List[str]:
    return re.findall(r"[a-z0-9₹]+", (value or "").lower())


_HINGLISH_ALIASES = {
    "mera": "my order", "mere": "my order", "meri": "my order",
    "saman": "order product", "samaan": "order product",
    "parcel": "order package shipment", "kahan": "where", "kaha": "where",
    "kidhar": "where", "kab": "when", "ayega": "arrive delivery",
    "aayega": "arrive delivery", "pahuncha": "delivered", "pahucha": "delivered",
    "paise": "money refund", "paisa": "money refund", "wapas": "refund return back",
    "chahiye": "want need", "khareedna": "buy purchase", "kharidna": "buy purchase",
    "mangwana": "order purchase", "dikhao": "show", "batao": "tell",
    "kaise": "how", "badhao": "increase quantity", "ghatao": "decrease quantity",
    "nahi": "not", "shikayat": "complaint ticket support",
}

def _normalize_query(value: str) -> str:
    text = (value or "").lower()
    for source, target in sorted(_HINGLISH_ALIASES.items(), key=lambda item: len(item[0]), reverse=True):
        text = re.sub(rf"(?<![a-z]){re.escape(source)}(?![a-z])", target, text)
    return text


def _search_sections(
    sections: List[Dict[str, str]],
    query: str,
    synonym_groups: List[set[str]],
    limit: int,
) -> List[Dict[str, str]]:
    stop_words = {
        "the", "and", "for", "with", "from", "that", "this", "what", "when",
        "how", "can", "could", "would", "does", "do", "is", "are", "it",
        "you", "your", "about", "please", "tell", "me", "i", "my", "a", "an",
        "to", "of", "in", "on", "at", "be", "will", "would", "like",
    }
    normalized_query = _normalize_query(query)
    query_terms = {
        term for term in _tokens(normalized_query)
        if len(term) > 1 and term not in stop_words
    }
    # Lightweight typo tolerance for common misspellings (e.g. "ordr",
    # "delivry", "refnd"). Match only against vocabulary actually present
    # in the local document, and keep the original term for exact scoring.
    document_vocabulary = set()
    for section in sections:
        document_vocabulary.update(_tokens(section["title"]))
        document_vocabulary.update(_tokens(section["body"]))
    fuzzy_terms = set()
    for term in query_terms:
        if len(term) >= 4 and term not in document_vocabulary:
            fuzzy_terms.update(get_close_matches(term, document_vocabulary, n=1, cutoff=0.78))
    expanded_terms = set(query_terms) | fuzzy_terms
    for group in synonym_groups:
        if query_terms & group:
            expanded_terms.update(group)

    scored: List[Tuple[int, int, Dict[str, str]]] = []
    for index, section in enumerate(sections):
        title_tokens = set(_tokens(section["title"]))
        body_tokens = set(_tokens(section["body"]))
        exact_title_score = len(query_terms & title_tokens)
        exact_body_score = len(query_terms & body_tokens)
        synonym_title_score = len((expanded_terms - query_terms) & title_tokens)
        synonym_body_score = len((expanded_terms - query_terms) & body_tokens)
        exact_coverage = len(query_terms & (title_tokens | body_tokens))
        score = (
            exact_title_score * 7
            + exact_body_score * 3
            + synonym_title_score * 2
            + synonym_body_score
            + exact_coverage * 8
        )
        if score:
            scored.append((score, -index, section))

    scored.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [item[2] for item in scored[:limit]]


def search_application_help(query: str) -> str:
    """Retrieve verified IndiaShop application guidance for a customer question."""
    source = next((path for path in _app_help_candidate_paths() if path.is_file()), None)
    if source is None:
        return (
            "APPLICATION_HELP_UNAVAILABLE: The IndiaShop application guide was not found. "
            "Do not invent application steps; ask support to verify."
        )
    try:
        sections = _split_sections(source.read_text(encoding="utf-8"))
    except (OSError, UnicodeError):
        return (
            "APPLICATION_HELP_UNAVAILABLE: The IndiaShop application guide could not be read. "
            "Do not invent application steps; ask support to verify."
        )

    if not sections:
        return (
            "APPLICATION_HELP_UNAVAILABLE: The IndiaShop application guide is empty. "
            "Do not invent application steps; ask support to verify."
        )

    synonym_groups = [
        {"delivery", "shipping", "shipment", "address", "location", "destination", "dispatch", "arrive", "arrival", "where", "when"},
        {"eta", "arrival", "arrive", "date", "delivered", "delivery", "tracking", "track"},
        {"login", "signin", "sign", "register", "registration", "account", "password", "access"},
        {"order", "purchase", "buy", "checkout", "cart", "basket", "package", "parcel"},
        {"ticket", "support", "help", "issue", "escalation", "complaint"},
        {"product", "item", "catalog", "stock", "availability", "price", "saman", "samaan"},
        {"quantity", "amount", "count", "increase", "decrease", "change", "update"},
    ]
    selected = _search_sections(sections, query, synonym_groups, limit=len(sections))
    normalized_terms = set(_tokens(_normalize_query(query)))
    preferred_titles = []
    if normalized_terms & {"order", "orders", "purchase", "package", "parcel", "shipment", "tracking", "track", "where", "delivery"}:
        preferred_titles.append("orders and order status")
    if normalized_terms & {"cart", "basket", "quantity", "increase", "decrease", "remove"}:
        preferred_titles.append("cart")
    if normalized_terms & {"login", "signin", "password", "register", "account"}:
        preferred_titles.append("sign in and registration")
    if normalized_terms & {"ticket", "support", "complaint", "escalation"}:
        preferred_titles.append("support tickets")
    if normalized_terms & {"product", "products", "catalog", "stock", "availability", "price", "buy"}:
        preferred_titles.append("products and catalog")
    preferred = [
        section for title in preferred_titles for section in selected
        if title in section["title"].lower()
    ]
    ordered = []
    for section in preferred + selected:
        if section not in ordered:
            ordered.append(section)
    selected = ordered[:3]
    if not selected:
        return (
            "APPLICATION_HELP_NOT_FOUND: The IndiaShop guide has no verified instructions "
            "for this question. Do not guess; ask the customer to clarify or contact support."
        )
    return "\n\n".join(
        f'[{section["title"]}]\n{section["body"]}' for section in selected
    )


def search_return_policy(category: str = "", query: str = "") -> str:
    """
    Retrieve the most relevant policy sections.

    Returns exact policy text with section headings. If the policy file is
    missing or no matching rule exists, returns an explicit unavailable
    message. Callers must not treat that message as an eligibility approval.
    """
    sections, source = _load_policy()

    if source is None:
        return (
            "POLICY_UNAVAILABLE: The local return_policy.txt document was not "
            "found. Do not guess or apply a default return window. Ask a human "
            "support agent to verify the policy before processing a refund."
        )

    if not sections:
        return (
            "POLICY_UNAVAILABLE: The configured return_policy.txt could not "
            "be read or contains no usable policy sections. Do not process a "
            "refund until the policy document is fixed."
        )

    synonym_groups = [
        {"return", "refund", "exchange", "cancellation", "money", "back"},
        {"delivery", "shipping", "shipment", "arrive", "arrival", "delivered"},
        {"days", "day", "window", "period", "deadline", "eligible"},
        {"defective", "damaged", "broken", "incorrect", "faulty"},
        {"opened", "unused", "packaging", "condition", "tags"},
    ]
    query_text = f"{category} {_normalize_query(query)}"
    selected = _search_sections(
        sections,
        query_text,
        synonym_groups,
        limit=max(5, len(sections)),
    )
    if category:
        category_words = set(_tokens(_normalize_query(category)))
        category_matches = [
            section for section in selected
            if category_words & set(_tokens(section["title"]))
        ]
        general_matches = [
            section for section in selected
            if any(term in section["title"].lower() for term in ("general return", "refund amount", "refund eligibility"))
        ]
        ordered = []
        for section in category_matches + general_matches + selected:
            if section not in ordered:
                ordered.append(section)
        selected = ordered[:3]
    else:
        selected = selected[:3]
    if not selected and not {
        term for term in _tokens(query_text)
        if len(term) > 1 and term not in {
            "the", "and", "for", "with", "from", "that", "this", "what",
            "when", "how", "can", "could", "would", "does", "do", "is",
            "are", "it", "you", "your", "about", "please", "tell", "me",
            "i", "my", "a", "an", "to", "of", "in", "on", "at", "be",
            "will", "like",
        }
    }:
        selected = [
            section for section in sections
            if any(
                term in f'{section["title"]} {section["body"]}'.lower()
                for term in ("return", "refund", "exchange")
            )
        ][:3]
    if not selected:
        return (
            "POLICY_NOT_FOUND: The policy document exists, but no section "
            "matching this product category or question was found. Do not "
            "invent a rule or process the refund based on an assumption. "
            "Ask a human support agent to verify the applicable policy."
        )

    return "\n\n".join(
        f'[{section["title"]}]\n{section["body"]}' for section in selected
    )
