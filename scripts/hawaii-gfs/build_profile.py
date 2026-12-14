#!/usr/bin/env python3
"""Sample NOAA GFS 0.25 degree pressure-level humidity at Hawaii summit points.

Reads the target list printed by scripts/hawaii-gfs/targets.mjs, finds the newest GFS run on NOAA's
Open Data Dissemination bucket on AWS (public domain), downloads only the GRIB messages it needs with
HTTP range requests (relative humidity at 850, 700 and 600 hPa, geopotential height at 700 hPa), and
writes one small JSON file. The page reads that file; nothing here runs on Vercel.

Usage: build_profile.py TARGETS_JSON OUT_JSON
"""
from __future__ import annotations

import datetime as dt
import json
import sys
import time
import urllib.error
import urllib.request

BUCKET = "https://noaa-gfs-bdp-pds.s3.amazonaws.com"
FIELDS = [("RH", "850 mb", "rh850"), ("RH", "700 mb", "rh700"), ("RH", "600 mb", "rh600"), ("HGT", "700 mb", "z700")]
MAX_OFFSET_H = 2.0
UA = "ChrisIzworskiHawaiiGfs/1.0 (+https://chrisizworski.com/national-tools/haleakala-sunrise/)"


def get(url: str, rng: tuple[int, int | None] | None = None, tries: int = 3) -> bytes:
    headers = {"User-Agent": UA}
    if rng:
        headers["Range"] = f"bytes={rng[0]}-{'' if rng[1] is None else rng[1]}"
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise
            if attempt == tries - 1:
                raise
        except Exception:
            if attempt == tries - 1:
                raise
        time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


def file_base(run: dt.datetime, fh: int) -> str:
    return f"{BUCKET}/gfs.{run:%Y%m%d}/{run:%H}/atmos/gfs.t{run:%H}z.pgrb2.0p25.f{fh:03d}"


def idx_entries(run: dt.datetime, fh: int) -> list[tuple[int, str]]:
    text = get(file_base(run, fh) + ".idx").decode()
    out = []
    for line in text.splitlines():
        parts = line.split(":")
        if len(parts) >= 5:
            out.append((int(parts[1]), f"{parts[3]}:{parts[4]}"))
    return out


def choose_fh(run: dt.datetime, target: dt.datetime) -> int | None:
    hours = (target - run).total_seconds() / 3600
    if hours < -MAX_OFFSET_H:
        return None
    fh = max(0, round(hours)) if hours <= 120 else 3 * round(hours / 3)
    if fh > 384 or abs(fh - hours) > MAX_OFFSET_H:
        return None
    return fh


def newest_run(needed_hours: float, now: dt.datetime) -> dt.datetime:
    """Newest cycle whose last needed forecast hour is already on the bucket."""
    cycle = now.replace(minute=0, second=0, microsecond=0)
    cycle = cycle.replace(hour=cycle.hour - cycle.hour % 6)
    for _ in range(6):
        last = 3 * round((needed_hours + (now - cycle).total_seconds() / 3600) / 3)
        last = min(384, max(3, last))
        try:
            get(file_base(cycle, last) + ".idx", rng=(0, 64))
            return cycle
        except urllib.error.HTTPError:
            cycle -= dt.timedelta(hours=6)
    raise SystemExit("No complete GFS run found in the last 36 hours")


def main() -> None:
    import eccodes  # noqa: PLC0415 (installed only in the workflow)

    spec = json.load(open(sys.argv[1]))
    out_path = sys.argv[2]
    now = dt.datetime.now(dt.timezone.utc)
    targets = [(t["point"], t["date"], dt.datetime.fromisoformat(t["iso"].replace("Z", "+00:00"))) for t in spec["targets"]]
    furthest = max((t[2] - now).total_seconds() / 3600 for t in targets)
    run = newest_run(furthest, now)

    wanted: dict[int, list[str]] = {}
    for point, _date, target in targets:
        fh = choose_fh(run, target)
        if fh is not None:
            wanted.setdefault(fh, [])
            if point not in wanted[fh]:
                wanted[fh].append(point)

    points = spec["points"]
    result = {pid: {**p, "gridLat": None, "gridLon": None, "rows": []} for pid, p in points.items()}
    downloaded = 0
    for fh in sorted(wanted):
        entries = idx_entries(run, fh)
        row_by_point = {pid: {"time": (run + dt.timedelta(hours=fh)).strftime("%Y-%m-%dT%H:%M:%SZ"), "fh": fh} for pid in wanted[fh]}
        for var, level, key in FIELDS:
            match = [i for i, (_, name) in enumerate(entries) if name == f"{var}:{level}"]
            if not match:
                continue
            i = match[0]
            start = entries[i][0]
            end = entries[i + 1][0] - 1 if i + 1 < len(entries) else None
            msg = get(file_base(run, fh), rng=(start, end))
            downloaded += len(msg)
            gid = eccodes.codes_new_from_message(msg)
            try:
                for pid in wanted[fh]:
                    p = points[pid]
                    near = eccodes.codes_grib_find_nearest(gid, p["lat"], p["lon"] % 360)[0]
                    value = float(near["value"])
                    row_by_point[pid][key] = round(value, 1) if key.startswith("rh") else round(value)
                    result[pid]["gridLat"] = round(float(near["lat"]), 3)
                    result[pid]["gridLon"] = round(((float(near["lon"]) + 180) % 360) - 180, 3)
            finally:
                eccodes.codes_release(gid)
        for pid, row in row_by_point.items():
            result[pid]["rows"].append(row)

    payload = {
        "schema": 1,
        "source": "NOAA Global Forecast System (GFS) 0.25 degree, NOAA Open Data Dissemination on AWS",
        "license": "U.S. government work, public domain",
        "run": run.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "generatedAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "method": "Nearest 0.25 degree grid point, forecast step nearest each target time (hourly to 120 h, then 3-hourly).",
        "points": result,
    }
    with open(out_path, "w") as f:
        json.dump(payload, f, separators=(",", ":"))
    rows = sum(len(p["rows"]) for p in result.values())
    print(json.dumps({"run": payload["run"], "steps": len(wanted), "rows": rows, "downloadedMB": round(downloaded / 1e6, 1)}))
    if rows == 0:
        raise SystemExit("No rows written")


if __name__ == "__main__":
    main()
