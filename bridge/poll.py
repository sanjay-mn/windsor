"""Windsor car bridge.

Reads the car through MG's iSMART India service (via mg-ismart-india-client)
and writes two JSON files to a secret GitHub gist:

  windsor-status.json   the latest snapshot (battery, charging, location, doors, tyres)
  windsor-history.json  trips, charge sessions, alerts and a daily summary

The web app and the iPhone widgets read that gist.

Run modes
  python poll.py --check   stdlib only; prints due=true/false to $GITHUB_OUTPUT
  python poll.py           polls the car and updates the gist
  python poll.py --command lock|unlock|climate_on|climate_off|find_car
                           sends one command, then polls and updates the gist

Environment
  MG_PHONE, MG_PASSWORD    MG iSMART login (multi-factor login must be off)
  MG_VIN                   optional; the first car on the account otherwise
  GIST_ID, GIST_TOKEN      the gist (its ID or link) to write, and a token with the "gist" scope
  MG_PIN                   the 4-digit MG app PIN, needed only for --command
  FORCE                    "true" to poll even when not due
  SESSION_FILE             where the encrypted login session is cached
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

STATUS_FILE = "windsor-status.json"
HISTORY_FILE = "windsor-history.json"
SCHEMA = 1
IST = timezone(timedelta(hours=5, minutes=30))
USER_AGENT = "windsor-car-bridge/1.0 (personal use)"
BATTERY_KWH = float(os.environ.get("BATTERY_KWH", "38"))

# How often to ask the car, in minutes. Every request can wake the car's
# telematics unit, so a parked car is asked less often.
EVERY_ACTIVE = 10      # charging or driving
EVERY_PARKED = 30
EVERY_NIGHT = 60       # 00:00-06:00 IST, parked and not charging
LOGIN_BACKOFF_H = 6    # after MG rejects a login, wait this long (logins have a daily quota)

CAPS = {"trips": 400, "charges": 400, "events": 300, "daily": 420}


# ---------------------------------------------------------------- gist I/O

def gist_id_from(value: str) -> str:
    """The gist ID, from the ID itself or from a link to the gist."""
    value = (value or "").strip()
    m = re.search(r"([0-9a-f]{20,40})(?:[/#?].*)?$", value, re.I)
    return m.group(1) if m else value


def _gist_request(method: str, body: dict | None = None) -> dict:
    gist_id = gist_id_from(os.environ["GIST_ID"])
    req = urllib.request.Request(
        f"https://api.github.com/gists/{gist_id}",
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {os.environ['GIST_TOKEN'].strip()}",
            "User-Agent": USER_AGENT,
            "X-GitHub-Api-Version": "2022-11-28",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode())


def _file_content(gist: dict, name: str) -> dict | None:
    f = (gist.get("files") or {}).get(name)
    if not f:
        return None
    text = f.get("content") or ""
    if f.get("truncated") and f.get("raw_url"):
        req = urllib.request.Request(f["raw_url"], headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=30) as resp:
            text = resp.read().decode()
    try:
        data = json.loads(text)
    except ValueError:
        return None
    return data if isinstance(data, dict) else None


def read_gist() -> tuple[dict, dict]:
    gist = _gist_request("GET")
    status = _file_content(gist, STATUS_FILE) or {}
    history = _file_content(gist, HISTORY_FILE) or {}
    return status, history


def write_gist(status: dict, history: dict) -> None:
    _gist_request("PATCH", {"files": {
        STATUS_FILE: {"content": json.dumps(status, separators=(",", ":"))},
        HISTORY_FILE: {"content": json.dumps(history, separators=(",", ":"))},
    }})


def set_output(key: str, value: str) -> None:
    path = os.environ.get("GITHUB_OUTPUT")
    if path:
        with open(path, "a", encoding="utf-8") as fh:
            fh.write(f"{key}={value}\n")
    print(f"{key}={value}")


# ---------------------------------------------------------------- scheduling

def poll_interval_min(status: dict, now: float) -> int:
    charge = status.get("charge") or {}
    car = status.get("status") or {}
    if charge.get("charging") or car.get("moving"):
        return EVERY_ACTIVE
    hour = datetime.fromtimestamp(now, IST).hour
    return EVERY_NIGHT if hour < 6 else EVERY_PARKED


def is_due(status: dict, now: float, force: bool) -> tuple[bool, str]:
    bridge = status.get("bridge") or {}
    blocked = bridge.get("loginBlockedUntil") or 0
    if blocked > now and not force:
        return False, "login paused after MG rejected it"
    if force:
        return True, "forced"
    last = bridge.get("lastAttemptAt") or 0
    every = poll_interval_min(status, now)
    if now - last >= every * 60 - 90:
        return True, f"every {every} min"
    return False, f"next in {int((last + every * 60 - now) / 60)} min"


# ---------------------------------------------------------------- session cache

def _session_key() -> bytes:
    secret = f"windsor-bridge-session|{os.environ['MG_PHONE']}|{os.environ['MG_PASSWORD']}"
    return hashlib.sha256(secret.encode()).digest()


def load_session(path: str) -> dict | None:
    """The cached login, encrypted with a key only the repository secrets give."""
    try:
        from Crypto.Cipher import AES  # pycryptodome, a dependency of the MG client
        blob = open(path, "rb").read()
        nonce, tag, body = blob[:12], blob[12:28], blob[28:]
        plain = AES.new(_session_key(), AES.MODE_GCM, nonce=nonce).decrypt_and_verify(body, tag)
        data = json.loads(plain)
        return data if data.get("uid") and data.get("token") else None
    except Exception:
        return None


def save_session(path: str, data: dict) -> None:
    from Crypto.Cipher import AES
    from Crypto.Random import get_random_bytes
    nonce = get_random_bytes(12)
    cipher = AES.new(_session_key(), AES.MODE_GCM, nonce=nonce)
    body, tag = cipher.encrypt_and_digest(json.dumps(data).encode())
    with open(path, "wb") as fh:
        fh.write(nonce + tag + body)


# ---------------------------------------------------------------- mapping

def _r(value, digits=1):
    if value is None:
        return None
    try:
        if isinstance(value, float) and math.isnan(value):
            return None
        return round(float(value), digits)
    except (TypeError, ValueError):
        return None


def _psi_to_bar(psi):
    return None if psi is None else round(psi * 0.0689476, 2)


def distance_m(lat1, lon1, lat2, lon2) -> float:
    p = math.pi / 180
    a = (math.sin((lat2 - lat1) * p / 2) ** 2
         + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lon2 - lon1) * p / 2) ** 2)
    return 12742000 * math.asin(math.sqrt(a))


MOVING_MIN_KMH = 5        # a parked car's GPS drifts and can report a few km/h
GPS_FRESH_S = 10 * 60     # a fix older than this says nothing about now


def car_moving(st) -> bool:
    """True only when the car is really being driven.

    The client's own is_moving trusts any GPS speed above 0, but a parked car's
    GPS drifts, and its last fix can still carry the speed from before it
    stopped. So ask for a real speed from a recent fix, with the handbrake off.
    """
    gps = getattr(st, "gps", None)
    if gps is None or not gps.has_fix:
        return False
    speed = gps.speed_kmh
    if not isinstance(speed, (int, float)) or speed < MOVING_MIN_KMH:
        return False
    if getattr(st, "handbrake", None) is True:
        return False
    fix_at, status_at = gps.position_time, getattr(st, "status_time", None)
    if fix_at and status_at and status_at - fix_at > GPS_FRESH_S:
        return False
    return True


def map_status(st, vehicle=None) -> dict:
    """Turn the client's Status object into the app's plain JSON shape."""
    gps = getattr(st, "gps", None)
    fuel = getattr(st, "fuel_level", None)
    out = {
        "at": st.status_time,
        "locked": st.locked,
        "doors": {
            "driver": st.driver_door_open, "passenger": st.passenger_door_open,
            "rearLeft": st.rear_left_door_open, "rearRight": st.rear_right_door_open,
            "boot": st.boot_open, "bonnet": st.bonnet_open,
        },
        "windows": {
            "driver": st.driver_window_open, "passenger": st.passenger_window_open,
            "rearLeft": st.rear_left_window_open, "rearRight": st.rear_right_window_open,
            "sunroof": st.sunroof_open,
        },
        "lights": {"side": st.side_lights_on, "dipped": st.dipped_beam_on, "main": st.main_beam_on},
        "climate": st.climate_running,
        "insideC": _r(st.interior_temperature),
        "outsideC": _r(st.exterior_temperature),
        "soc": _r(fuel, 0) if fuel is not None and 0 <= fuel <= 100 else None,
        "rangeKm": st.range_km,
        "odometerKm": st.odometer_km,
        "aux12V": _r(st.aux_battery_voltage),
        "tyresBar": {
            "fl": _psi_to_bar(st.front_left_tyre_psi), "fr": _psi_to_bar(st.front_right_tyre_psi),
            "rl": _psi_to_bar(st.rear_left_tyre_psi), "rr": _psi_to_bar(st.rear_right_tyre_psi),
        },
        "tyreMonitor": st.tyre_monitor_status,
        "handbrake": st.handbrake,
        "canBusActive": st.can_bus_active,
        "powerModeRaw": st.power_mode_raw,
        "engineStatusRaw": getattr(st, "engine_status_raw", None),
        "moving": car_moving(st),
        "speedKmh": _r(gps.speed_kmh) if gps is not None else None,
    }
    if st.charge is not None and st.charge.soc is not None:
        out["soc"] = _r(st.charge.soc, 0)
    return out


def map_location(st) -> dict | None:
    gps = getattr(st, "gps", None)
    if gps is None or not gps.has_fix:
        return None
    return {
        "lat": round(gps.latitude, 6), "lon": round(gps.longitude, 6),
        "at": gps.position_time or st.status_time,
        "heading": gps.heading_deg, "speedKmh": _r(gps.speed_kmh),
    }


def map_charge(ch) -> dict:
    return {
        "at": ch.status_time,
        "charging": bool(ch.is_charging),
        "pluggedIn": bool(ch.is_plugged_in),
        "soc": _r(ch.soc, 0),
        "rangeKm": _r(ch.range_km, 0),
        "powerKw": _r(ch.charging_power_kw if ch.is_charging else 0.0, 1),
        "voltage": _r(ch.charging_voltage),
        "current": _r(ch.charging_current),
        "energyKwh": _r(ch.battery_energy_kwh, 2),
        "remainingMin": ch.charge_time_remaining_min if ch.is_charging else None,
        "finishAt": ch.estimated_completion_time,
        "startedAt": ch.start_time if ch.is_charging else None,
        "elapsedS": ch.charge_time_elapsed_s,
        "typeCode": ch.charging_type,
        "phaseCode": ch.charging_electricity_phase,
        "pile": ch.charging_pile_id,
        "supplier": ch.charging_pile_supplier,
        "sinceChargeKm": _r(ch.distance_since_last_charge_km),
        "sinceChargeKwh": _r(ch.power_usage_since_last_charge_kwh, 2),
    }


# ---------------------------------------------------------------- history

def _event(history: dict, t: int, kind: str, text: str) -> None:
    history.setdefault("events", []).append({"t": t, "type": kind, "text": text})


def update_history(prev: dict, new: dict, history: dict, now: int) -> None:
    """Derive trips, charge sessions, alerts and the daily summary from two snapshots."""
    history["schema"] = SCHEMA
    car, pcar = new.get("status") or {}, prev.get("status") or {}
    ch, pch = new.get("charge"), prev.get("charge") or {}
    t = car.get("at") or now
    soc = car.get("soc")

    # Trips: the odometer went up since the last good poll. The drive happened somewhere
    # between that poll ("start") and this one ("seen"). When the car's last GPS fix is
    # from inside that window, it's when the car stopped, so it's the better end time.
    odo, podo = car.get("odometerKm"), pcar.get("odometerKm")
    if odo is not None and podo is not None and odo > podo:
        trips = history.setdefault("trips", [])
        start = pcar.get("at") or t
        fix_at = (new.get("location") or {}).get("at")
        end = fix_at if fix_at and start < fix_at < t - 120 else t
        last = trips[-1] if trips else None
        if last and start - last.get("seen", last["end"]) <= 45 * 60 and last.get("open"):
            last.update(end=end, seen=t, km=round(last["km"] + odo - podo, 1), toSoc=soc)
        else:
            trips.append({"start": start, "end": end, "seen": t, "km": round(odo - podo, 1),
                          "fromSoc": pcar.get("soc"), "toSoc": soc, "open": True})
    elif history.get("trips"):
        history["trips"][-1].pop("open", None)

    # Charge sessions.
    charges = history.setdefault("charges", [])
    open_ch = charges[-1] if charges and charges[-1].get("open") else None
    charging = bool(ch and ch.get("charging"))
    if charging:
        if not open_ch:
            from_soc = pcar.get("soc") if pcar.get("soc") is not None else ch.get("soc")
            open_ch = {"id": f"c{ch.get('startedAt') or t}", "start": ch.get("startedAt") or t,
                       "fromSoc": from_soc, "startEnergy": ch.get("energyKwh"), "maxKw": 0, "open": True}
            charges.append(open_ch)
            _event(history, t, "charge", f"Charging started at {fmt_pct(ch.get('soc'))}")
        loc = new.get("location") or prev.get("location")
        if loc and "lat" not in open_ch:
            open_ch.update(lat=loc["lat"], lon=loc["lon"])
        open_ch.update(end=ch.get("at") or t, toSoc=ch.get("soc"),
                       maxKw=max(open_ch.get("maxKw") or 0, ch.get("powerKw") or 0))
        if ch.get("energyKwh") is not None and open_ch.get("startEnergy") is not None:
            open_ch["kwh"] = round(max(0.0, ch["energyKwh"] - open_ch["startEnergy"]), 2)
    elif open_ch:
        open_ch.pop("open", None)
        end_soc = (ch or {}).get("soc") or soc or open_ch.get("toSoc")
        # It stopped between the last poll that saw it charging and this one. The car's own
        # finish estimate from that poll is the best guess when it falls in between.
        seen = (ch or {}).get("at") or t
        finish, last_charging = pch.get("finishAt"), pch.get("at") or open_ch.get("start")
        end = finish if finish and last_charging and last_charging < finish < seen else seen
        open_ch.update(end=end, seen=seen, toSoc=end_soc)
        if open_ch.get("kwh") is None and open_ch.get("fromSoc") is not None and end_soc is not None:
            open_ch["kwh"] = round(max(0, end_soc - open_ch["fromSoc"]) / 100 * BATTERY_KWH, 2)
        open_ch.pop("startEnergy", None)
        _event(history, t, "charge", f"Charging stopped at {fmt_pct(end_soc)}")
    if new.get("charge"):
        new["charge"]["sessionKwh"] = (open_ch or {}).get("kwh") if charging else None
        new["charge"]["sessionFromSoc"] = (open_ch or {}).get("fromSoc") if charging else None

    # Alerts worth a look.
    if car.get("locked") is False and not car.get("moving") and pcar.get("locked") is False and not pcar.get("moving"):
        if not _recent_event(history, "unlocked", t, 6 * 3600):
            _event(history, t, "unlocked", "Car left unlocked")
    v12 = car.get("aux12V")
    if v12 is not None and v12 < 11.8 and not _recent_event(history, "aux", t, 24 * 3600):
        _event(history, t, "aux", f"12 V battery low ({v12:.1f} V)")
    if (car.get("doors") or {}).get("boot") and car.get("locked") and not _recent_event(history, "boot", t, 6 * 3600):
        _event(history, t, "boot", "Boot open while locked")

    # Daily summary (India time): odometer, battery and tyre ranges.
    day = datetime.fromtimestamp(t, IST).strftime("%Y-%m-%d")
    daily = history.setdefault("daily", [])
    if not daily or daily[-1]["d"] != day:
        daily.append({"d": day})
    d = daily[-1]
    if odo is not None:
        d["odo"] = max(d.get("odo") or 0, odo)
    if soc is not None:
        d["socMin"] = min(d.get("socMin", soc), soc)
        d["socMax"] = max(d.get("socMax", soc), soc)
    tp = d.setdefault("tp", {})
    for k, v in (car.get("tyresBar") or {}).items():
        if v is None or v <= 0:
            continue
        lo, hi = tp.get(k, [v, v])
        tp[k] = [round(min(lo, v), 2), round(max(hi, v), 2)]

    for key, cap in CAPS.items():
        if key in history:
            history[key] = history[key][-cap:]


def _recent_event(history: dict, kind: str, t: int, within_s: int) -> bool:
    return any(e["type"] == kind and t - e["t"] < within_s for e in history.get("events", [])[-30:])


def fmt_pct(v) -> str:
    return "?" if v is None else f"{int(round(v))}%"


def update_parking(prev: dict, new: dict) -> None:
    """Keep where the car was last parked, and since when."""
    loc = new.get("location")
    moving = (new.get("status") or {}).get("moving")
    old = prev.get("parked")
    if moving:
        new["parked"] = None
        return
    if not loc:
        new["parked"] = old
        return
    if old and distance_m(old["lat"], old["lon"], loc["lat"], loc["lon"]) < 60:
        new["parked"] = {**old, "lat": loc["lat"], "lon": loc["lon"]}
    else:
        new["parked"] = {"lat": loc["lat"], "lon": loc["lon"], "since": loc.get("at") or new["status"]["at"]}
    if new["parked"] and not new["parked"].get("address"):
        new["parked"]["address"] = reverse_geocode(loc["lat"], loc["lon"])


def reverse_geocode(lat: float, lon: float) -> str | None:
    """A short street address from OpenStreetMap's Nominatim, once per parking spot."""
    url = f"https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat={lat}&lon={lon}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "en"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode())
        a = data.get("address") or {}
        street = a.get("road") or a.get("pedestrian") or a.get("neighbourhood")
        area = a.get("suburb") or a.get("neighbourhood") or a.get("city_district")
        city = a.get("city") or a.get("town") or a.get("village") or a.get("county")
        parts = [p for p in (street, area if area != street else None, city) if p]
        return ", ".join(parts[:3]) or data.get("display_name")
    except Exception:
        return None


# ---------------------------------------------------------------- main

COMMANDS = {
    # action: (what happened, how to ask the client)
    "lock": ("Locked from the app", lambda c: c.control_door_lock(True)),
    "unlock": ("Unlocked from the app", lambda c: c.control_door_lock(False)),
    "climate_on": ("Climate started from the app", lambda c: c.control_climate(True)),
    "climate_off": ("Climate turned off from the app", lambda c: c.control_climate(False)),
    "find_car": ("Lights flashed and horn sounded", lambda c: c.find_my_car()),
}


async def poll_car(session_file: str, action: str | None = None) -> tuple[object, object, bool, dict | None]:
    """Read the car, after sending `action` first when one is given.

    Returns (status, vehicle, session_changed, command_result)."""
    import aiohttp
    from mg_ismart_india_client import (MgIndiaClient, MgIndiaApiError, MgIndiaCommandIndeterminate,
                                        MgIndiaLoginRejected, hash_control_pin)

    pin_hash = hash_control_pin((os.environ.get("MG_PIN") or "").strip()) if action else None
    async with aiohttp.ClientSession() as http:
        client = MgIndiaClient(http, phone=os.environ["MG_PHONE"], password=os.environ["MG_PASSWORD"],
                               vin=(os.environ.get("MG_VIN") or "").strip() or None, pin_hash=pin_hash,
                               status_timeout=75)
        cached = load_session(session_file)
        if cached:
            client.uid, client.token = cached["uid"], cached["token"]
            client.vin = client.vin or cached.get("vin")
        result = None
        try:
            if not client.vin:
                await client.vehicles()
            if action:
                text, send = COMMANDS[action]
                result = {"action": action, "at": int(time.time()), "ok": True, "message": text}
                try:
                    await send(client)
                except MgIndiaLoginRejected:
                    raise
                except MgIndiaCommandIndeterminate:
                    result.update(ok=None, message="Sent, but the car did not confirm it. Check its status before trying again.")
                except MgIndiaApiError as err:
                    result.update(ok=False, message=f"The car refused: {err}")
                await asyncio.sleep(5)  # let the car report its new state
            st = await client.status(include_charge=True)
            return st, client.vehicle, _session_changed(cached, client, session_file), result
        except BaseException as err:
            # Keep a refreshed session even when the read fails, to save a login next time.
            err.session_changed = _session_changed(cached, client, session_file)
            err.command_result = result
            raise


def _session_changed(cached: dict | None, client, session_file: str) -> bool:
    if not (client.uid and client.token):
        return False
    if cached and (cached["uid"], cached["token"], cached.get("vin")) == (client.uid, client.token, client.vin):
        return False
    save_session(session_file, {"uid": client.uid, "token": client.token, "vin": client.vin})
    return True


def _report_failure(err: Exception, bridge: dict, now: int) -> None:
    from mg_ismart_india_client import MgIndiaLoginRejected, MgIndiaApiError
    if isinstance(err, MgIndiaLoginRejected):
        bridge.update(ok=False, error=f"MG rejected the login: {err}. Check MG_PHONE / MG_PASSWORD, and that "
                      "multi-factor login is off.", loginBlockedUntil=now + LOGIN_BACKOFF_H * 3600)
        print("Login rejected.")
    elif isinstance(err, MgIndiaApiError):
        bridge.update(ok=False, error=f"The car did not answer: {err}")
        print("Car did not answer.")
    else:  # keep the last good data and report why
        bridge.update(ok=False, error=f"{type(err).__name__}: {err}")
        print(f"Bridge error: {type(err).__name__}")


def main() -> int:
    now = int(time.time())
    force = os.environ.get("FORCE", "").lower() == "true"
    if "--check" in sys.argv and not (os.environ.get("GIST_ID") and os.environ.get("GIST_TOKEN")):
        # Not set up yet: skip quietly rather than fail every 10 minutes.
        print("Not set up yet: add the GIST_ID and GIST_TOKEN repository secrets (README step 4).")
        set_output("due", "false")
        return 0
    try:
        prev, history = read_gist()
    except (urllib.error.URLError, KeyError) as err:
        print(f"Could not read the gist: {err}")
        if "--check" in sys.argv:
            set_output("due", "false")
        return 1

    action = None
    if "--command" in sys.argv:
        action = sys.argv[sys.argv.index("--command") + 1] if len(sys.argv) > sys.argv.index("--command") + 1 else ""
        if action not in COMMANDS:
            print(f"Unknown command. Use one of: {', '.join(COMMANDS)}")
            return 2
        if not re.fullmatch(r"\d{4}", (os.environ.get("MG_PIN") or "").strip()):
            print("Add your 4-digit MG app PIN as the MG_PIN repository secret first.")
            return 2

    if "--check" in sys.argv:
        due, why = is_due(prev, now, force)
        print(f"Due: {due} ({why})")
        set_output("due", "true" if due else "false")
        return 0

    session_file = os.environ.get("SESSION_FILE", ".mg-session.bin")
    bridge = dict(prev.get("bridge") or {})
    bridge.update(lastAttemptAt=now, error=None)
    new = {k: v for k, v in prev.items() if k in ("car", "location", "parked", "charge", "status", "command")}
    new["schema"] = SCHEMA
    changed, result = False, None
    try:
        st, vehicle, changed, result = asyncio.run(poll_car(session_file, action))
        new["status"] = map_status(st)
        loc = map_location(st)
        if loc:
            new["location"] = loc
        if st.charge is not None:
            new["charge"] = map_charge(st.charge)
        elif prev.get("charge"):
            # No charging frame: MG sends none when the car is unplugged.
            new["charge"] = {**prev["charge"], "charging": False, "pluggedIn": None,
                             "powerKw": 0, "remainingMin": None, "finishAt": None}
        if vehicle is not None:
            new["car"] = {"name": vehicle.name, "model": vehicle.model, "series": getattr(vehicle, "series", None),
                          "color": getattr(vehicle, "color_name", None), "vinTail": (vehicle.vin or "")[-4:]}
        update_parking(prev, new)
        update_history(prev, new, history, now)
        bridge.update(ok=True, lastOkAt=now, loginBlockedUntil=None)
        print("Car answered.")
    except Exception as err:
        changed = getattr(err, "session_changed", changed)
        result = getattr(err, "command_result", None)
        _report_failure(err, bridge, now)
    if action:
        result = result or {"action": action, "at": now, "ok": False, "message": bridge.get("error") or "Not sent."}
        new["command"] = result
        if result["ok"] is not False:
            _event(history, now, "command", result["message"])
        print(f"Command {action}: {'done' if result['ok'] else 'not confirmed' if result['ok'] is None else 'failed'}.")

    new["bridge"] = bridge
    new["updatedAt"] = now
    new["nextPollMin"] = poll_interval_min(new, now)
    history.setdefault("schema", SCHEMA)
    write_gist(new, history)
    set_output("session_changed", "true" if changed else "false")
    return 1 if action and new["command"]["ok"] is False else 0


if __name__ == "__main__":
    sys.exit(main())
