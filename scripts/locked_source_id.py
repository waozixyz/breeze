"""Derive a package-cache directory name from a locked source."""

import hashlib
from urllib.parse import urlsplit


def source_id(url: str, commit: str) -> str:
    # Match Ziran's PkgSourceKey and PkgSourceId. Git transports name the
    # same repository, while file URLs used by tests keep their full path.
    key = url
    if not url.startswith("file://"):
        if url.startswith(("https://", "ssh://")):
            source = urlsplit(url)
            host, path = source.hostname, source.path
        else:
            authority, _, path = url.partition(":")
            _, _, host = authority.partition("@")
        if not host or not path:
            raise ValueError("Invalid locked package source URL")
        key = f"https://{host.lower()}/{path.strip('/').removesuffix('.git')}.git"
    return "p" + hashlib.sha256(f"{key}\n{commit}".encode()).hexdigest()[:16]
