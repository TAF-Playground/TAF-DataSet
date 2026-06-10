from __future__ import annotations

import re
import secrets
import string
from datetime import UTC, datetime

_ID_ALPHABET = string.ascii_letters + string.digits


def gen_id(size: int = 12) -> str:
    """Short URL-safe random id (nanoid-style), matching the frontend's id shape."""
    return "".join(secrets.choice(_ID_ALPHABET) for _ in range(size))


def now() -> datetime:
    return datetime.now(UTC)


def slugify(text: str) -> str:
    """Lowercase, spaces/punctuation -> hyphens. CJK is stripped, so fall back."""
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return s or gen_id(8)


def slugify_key(text: str, fallback: str | None = None) -> str:
    """Identifier-safe key: [a-z0-9_], not starting with a digit."""
    s = re.sub(r"[^a-z0-9_]+", "_", (text or "").lower()).strip("_")
    if not s:
        return fallback or gen_id(8)
    if s[0].isdigit():
        return f"k_{s}"
    return s
