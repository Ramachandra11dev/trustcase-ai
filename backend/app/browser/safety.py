"""Browser safety guardrails, URL/SSRF validation, redaction, and prompt-injection defense."""
from __future__ import annotations

import ipaddress
import re
from urllib.parse import parse_qsl, urlencode, urlparse

from app.config import settings

BLOCKED_SCHEMES = {"file", "javascript", "data", "ftp", "about", "chrome"}

NON_HTML_EXTENSIONS = {
    ".pdf", ".zip", ".rar", ".7z", ".tar", ".gz",
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".ico",
    ".mp4", ".mp3", ".wav", ".avi", ".mov",
    ".css", ".js", ".mjs", ".map", ".woff", ".woff2", ".ttf", ".json", ".xml",
}

TRACKING_QUERY_PREFIXES = ("utm_", "fbclid", "gclid", "mc_cid", "mc_eid")

DESTRUCTIVE_KEYWORDS = [
    "delete account",
    "remove account",
    "permanently delete",
    "wire transfer",
    "bank transfer",
    "real payment",
    "credit card",
    "charge card",
    "send real email",
    "terminate subscription",
    "drop database",
    "format disk",
]

SENSITIVE_FIELD_PATTERNS = re.compile(
    r"(password|passwd|pwd|secret|token|api[_-]?key|cvv|cvc|ssn|card[_-]?number)",
    re.IGNORECASE,
)


def _is_restricted_host(hostname: str) -> tuple[bool, str]:
    """Block cloud metadata endpoints always; optionally block private/loopback when ALLOW_LOCAL_TARGETS=false."""
    low = hostname.lower().strip("[]")
    # Always block cloud instance metadata hosts
    if low in ("169.254.169.254", "metadata.google.internal"):
        return True, "Access to cloud metadata endpoints is strictly blocked."
    try:
        ip = ipaddress.ip_address(low)
        if ip.is_link_local:
            return True, "Link-local addresses are blocked by safety policy."
        if not settings.ALLOW_LOCAL_TARGETS and (ip.is_private or ip.is_loopback or ip.is_reserved):
            return True, "Private/loopback targets are disabled in this deployment."
    except ValueError:
        if not settings.ALLOW_LOCAL_TARGETS and low in ("localhost", "localhost.localdomain"):
            return True, "Localhost targets are disabled in this deployment."
    return False, ""


def validate_target_url(url: str) -> tuple[bool, str]:
    """Validate that a target URL uses HTTP(S), has a valid hostname, and passes safety checks."""
    cleaned = (url or "").strip()
    if not cleaned:
        return False, "Website URL is required."
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() in BLOCKED_SCHEMES or parsed.scheme.lower() not in {"http", "https"}:
        return False, "Only http:// and https:// URLs are permitted for safety."
    if not parsed.hostname:
        return False, "URL must include a valid hostname (e.g., http://127.0.0.1:3000)."
    restricted, reason = _is_restricted_host(parsed.hostname)
    if restricted:
        return False, reason
    return True, cleaned


def is_same_origin(base_url: str, candidate_url: str) -> bool:
    """Ensure the explorer stays strictly within the authorized target origin."""
    base = urlparse(base_url)
    cand = urlparse(candidate_url)
    if not cand.scheme or not cand.hostname:
        return False
    return (
        base.scheme.lower() == cand.scheme.lower()
        and base.hostname.lower() == cand.hostname.lower()
        and (base.port or (443 if base.scheme == "https" else 80))
        == (cand.port or (443 if cand.scheme == "https" else 80))
    )


def normalize_url(url: str) -> str:
    """Strip fragments, tracking params, and trailing slashes (except root) for deduplication."""
    parsed = urlparse(url)
    path = parsed.path or "/"
    if len(path) > 1 and path.endswith("/"):
        path = path[:-1]
    clean_params = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if not k.lower().startswith(TRACKING_QUERY_PREFIXES)
    ]
    clean_params.sort()
    query = f"?{urlencode(clean_params)}" if clean_params else ""
    return f"{parsed.scheme}://{parsed.netloc}{path}{query}"


def is_crawlable_url(url: str) -> bool:
    """Avoid wasting crawl budget on binary assets, mailto/tel links, or fragments."""
    low = (url or "").strip().lower()
    if not low or low.startswith(("mailto:", "tel:", "javascript:", "data:", "#")):
        return False
    parsed = urlparse(low)
    if parsed.scheme not in ("http", "https"):
        return False
    path = parsed.path
    for ext in NON_HTML_EXTENSIONS:
        if path.endswith(ext):
            return False
    return True


def is_action_blocked(action_text: str) -> tuple[bool, str]:
    """Prevent destructive, real-payment, or external-communication actions."""
    lowered = (action_text or "").lower()
    for keyword in DESTRUCTIVE_KEYWORDS:
        if keyword in lowered:
            return True, f"Blocked by safety policy: action mentions '{keyword}'."
    return False, ""


def redact_sensitive(value: str, field_hint: str = "") -> str:
    """Keep passwords, tokens, and secrets out of logs and bug reports."""
    if not value:
        return ""
    if field_hint and SENSITIVE_FIELD_PATTERNS.search(field_hint):
        return "•••••••• [REDACTED]"
    return value


def sanitize_untrusted_text(text: str, max_len: int = 1200) -> str:
    """Sanitize scraped DOM text before passing it to an LLM prompt."""
    if not text:
        return ""
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", str(text))
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:max_len]
