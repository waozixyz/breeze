"""Read the release identity shipped with the pinned Habits package."""

import json
import re


def read_habits_release(root):
    package = root / "build/packages/habits"
    try:
        release = json.loads((package / "release.json").read_text())
        changelog = (package / "CHANGELOG.md").read_text()
    except FileNotFoundError as error:
        raise ValueError(
            "Pinned Habits release metadata is missing. Resolve the locked packages and "
            "pin a Habits revision with release.json and CHANGELOG.md."
        ) from error
    except json.JSONDecodeError as error:
        raise ValueError("Invalid release.json in the pinned waozi/habits package") from error
    version = release.get("version") if isinstance(release, dict) else None
    sequence = release.get("sequence") if isinstance(release, dict) else None
    number = r"(?:0|[1-9][0-9]{0,8})"
    version_pattern = rf"{number}\.{number}\.{number}"
    if not isinstance(version, str) or not re.fullmatch(version_pattern, version):
        raise ValueError("Invalid release version in the pinned waozi/habits package")
    if type(sequence) is not int or not 0 < sequence <= 2**31 - 1:
        raise ValueError("Invalid release sequence in the pinned waozi/habits package")
    heading = re.search(rf"^## \[({version_pattern})\] - \d{{4}}-\d{{2}}-\d{{2}}$", changelog, re.M)
    if heading is None or heading[1] != version:
        raise ValueError("The version in waozi/habits release.json must match its latest changelog release")
    return version, sequence
