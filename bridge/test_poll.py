"""Tests for the bridge's own logic, using stand-ins for the MG client's objects.

Run:  python3 -m unittest bridge/test_poll.py
"""
import os
import sys
import unittest
from types import SimpleNamespace as NS

sys.path.insert(0, os.path.dirname(__file__))
import poll  # noqa: E402

poll.reverse_geocode = lambda lat, lon: "MG Road, Bengaluru"


def gps(lat=12.9716, lon=77.5946, speed=0.0, fix=True, t=1000):
    return NS(latitude=lat, longitude=lon, speed_kmh=speed, heading_deg=90, position_time=t, has_fix=fix)


def status(t=1000, soc=50, odo=18000, moving=False, locked=True, charge=None, g=None, v12=12.6):
    return NS(
        status_time=t, locked=locked, driver_door_open=False, passenger_door_open=False,
        rear_left_door_open=False, rear_right_door_open=False, boot_open=False, bonnet_open=False,
        driver_window_open=False, passenger_window_open=False, rear_left_window_open=False,
        rear_right_window_open=False, sunroof_open=None, side_lights_on=False, dipped_beam_on=False,
        main_beam_on=False, climate_running=False, interior_temperature=24.0, exterior_temperature=29.0,
        fuel_level=soc, range_km=int(soc * 3.05), odometer_km=odo, aux_battery_voltage=v12,
        front_left_tyre_psi=36.0, front_right_tyre_psi=36.3, rear_left_tyre_psi=35.5, rear_right_tyre_psi=36.1,
        tyre_monitor_status=0, handbrake=not moving, can_bus_active=False, power_mode_raw=0,
        is_moving=moving, gps=g or gps(t=t, speed=30 if moving else 0), charge=charge,
    )


def charge(t=1000, soc=50, charging=True, energy=19.0, remaining=40):
    return NS(
        status_time=t, is_charging=charging, is_plugged_in=True, soc=soc, range_km=soc * 3.05,
        charging_power_kw=7.1 if charging else 0.0, charging_voltage=360.0, charging_current=19.7,
        battery_energy_kwh=energy, charge_time_remaining_min=remaining if charging else None,
        estimated_completion_time=(t + remaining * 60) // 60 * 60 if charging else None,
        start_time=900 if charging else None, charge_time_elapsed_s=100, charging_type=2,
        charging_electricity_phase=1, charging_pile_id=None, charging_pile_supplier=None,
        distance_since_last_charge_km=40.0, power_usage_since_last_charge_kwh=5.5,
    )


def snapshot(st):
    new = {"status": poll.map_status(st), "location": poll.map_location(st)}
    if st.charge is not None:
        new["charge"] = poll.map_charge(st.charge)
    return new


class BridgeTests(unittest.TestCase):
    def test_map_status_units(self):
        s = poll.map_status(status(soc=68))
        self.assertEqual(s["soc"], 68)
        self.assertAlmostEqual(s["tyresBar"]["fl"], 2.48, places=2)
        self.assertEqual(s["doors"]["boot"], False)

    def test_charge_session_lifecycle(self):
        history = {}
        p0 = snapshot(status(t=1000, soc=32))
        p1 = snapshot(status(t=1600, soc=40, charge=charge(t=1600, soc=40, energy=15.2)))
        poll.update_history(p0, p1, history, 1600)
        self.assertEqual(len(history["charges"]), 1)
        self.assertTrue(history["charges"][0]["open"])
        self.assertEqual(history["charges"][0]["fromSoc"], 32)
        p2 = snapshot(status(t=2200, soc=60, charge=charge(t=2200, soc=60, energy=22.8)))
        poll.update_history(p1, p2, history, 2200)
        self.assertAlmostEqual(history["charges"][0]["kwh"], 7.6, places=2)
        self.assertEqual(p2["charge"]["sessionKwh"], history["charges"][0]["kwh"])
        p3 = snapshot(status(t=2800, soc=80, charge=charge(t=2800, soc=80, charging=False)))
        poll.update_history(p2, p3, history, 2800)
        done = history["charges"][0]
        self.assertNotIn("open", done)
        self.assertEqual(done["toSoc"], 80)
        self.assertEqual([e["type"] for e in history["events"]], ["charge", "charge"])

    def test_trips_merge_and_split(self):
        history = {}
        a = snapshot(status(t=0, odo=100))
        b = snapshot(status(t=600, odo=110, moving=True))
        c = snapshot(status(t=1200, odo=118))
        poll.update_history(a, b, history, 600)
        poll.update_history(b, c, history, 1200)
        self.assertEqual(len(history["trips"]), 1)
        self.assertEqual(history["trips"][0]["km"], 18)
        d = snapshot(status(t=9000, odo=118))
        poll.update_history(c, d, history, 9000)
        e = snapshot(status(t=20000, odo=130))
        poll.update_history(d, e, history, 20000)
        self.assertEqual(len(history["trips"]), 2)

    def test_trip_end_from_gps_fix(self):
        history = {}
        a = snapshot(status(t=1000, odo=100))
        b = snapshot(status(t=30000, odo=121, g=gps(t=9000)))       # parked at 9000, seen at 30000
        poll.update_history(a, b, history, 30000)
        trip = history["trips"][0]
        self.assertEqual((trip["start"], trip["end"], trip["seen"]), (1000, 9000, 30000))
        c = snapshot(status(t=40000, odo=130, g=gps(t=40000)))      # fix taken at the poll: no better time
        poll.update_history(b, c, history, 40000)
        self.assertEqual(history["trips"][-1]["end"], 40000)

    def test_charge_end_from_finish_estimate(self):
        history = {}
        p0 = snapshot(status(t=1000, soc=30))
        p1 = snapshot(status(t=1600, soc=35, charge=charge(t=1600, soc=35, remaining=120)))  # finish ~ 8800
        poll.update_history(p0, p1, history, 1600)
        p2 = snapshot(status(t=40000, soc=100, charge=charge(t=40000, soc=100, charging=False)))
        poll.update_history(p1, p2, history, 40000)
        done = history["charges"][0]
        self.assertEqual(done["end"], p1["charge"]["finishAt"])
        self.assertEqual(done["seen"], 40000)

    def test_daily_tyre_ranges(self):
        history = {}
        a, b = snapshot(status(t=0)), snapshot(status(t=600))
        b["status"]["tyresBar"]["rl"] = 2.30
        poll.update_history(a, b, history, 600)
        c = snapshot(status(t=1200))
        poll.update_history(b, c, history, 1200)
        self.assertEqual(history["daily"][-1]["tp"]["rl"], [2.3, 2.45])

    def test_parking_keeps_since_when_car_stays(self):
        prev = {"parked": {"lat": 12.9716, "lon": 77.5946, "since": 500, "address": "Home"}}
        new = snapshot(status(t=1000, g=gps(lat=12.97162, lon=77.59461, t=1000)))
        poll.update_parking(prev, new)
        self.assertEqual(new["parked"]["since"], 500)
        moved = snapshot(status(t=2000, g=gps(lat=12.99, lon=77.60, t=2000)))
        poll.update_parking(new, moved)
        self.assertEqual(moved["parked"]["since"], 2000)
        self.assertEqual(moved["parked"]["address"], "MG Road, Bengaluru")

    def test_due_policy(self):
        noon = 1764915000  # a weekday 11:40 IST
        parked = {"bridge": {"lastAttemptAt": noon - 15 * 60}, "status": {"moving": False}, "charge": {"charging": False}}
        self.assertFalse(poll.is_due(parked, noon, False)[0])
        charging = {**parked, "charge": {"charging": True}}
        self.assertTrue(poll.is_due(charging, noon, False)[0])
        blocked = {"bridge": {"lastAttemptAt": 0, "loginBlockedUntil": noon + 60}}
        self.assertFalse(poll.is_due(blocked, noon, False)[0])
        self.assertTrue(poll.is_due(blocked, noon, True)[0])

    def test_unlocked_alert_once(self):
        history = {}
        a = snapshot(status(t=0, locked=False))
        b = snapshot(status(t=1800, locked=False))
        c = snapshot(status(t=3600, locked=False))
        poll.update_history(a, b, history, 1800)
        poll.update_history(b, c, history, 3600)
        self.assertEqual(sum(e["type"] == "unlocked" for e in history["events"]), 1)



class FakeMg:
    """Stand-ins for aiohttp and mg_ismart_india_client, to run main() end to end."""

    def __init__(self, outcome="ok"):
        import types
        self.outcome, self.calls, self.written, self.saved = outcome, [], None, None
        fake = self

        class ApiError(Exception): pass
        class Indeterminate(ApiError): pass
        class LoginRejected(ApiError): pass

        class Client:
            def __init__(self, http, phone, password, vin=None, pin_hash=None, status_timeout=None):
                self.vin, self.pin_hash, self.uid, self.token, self.vehicle = vin, pin_hash, None, None, None
            async def vehicles(self):
                self.vin = "VIN0001"
            async def login(self):
                self.uid, self.token = "u", "t"
            async def control_door_lock(self, lock):
                fake.calls.append(("lock", lock, self.pin_hash))
                if fake.outcome == "refused":
                    raise ApiError("status 3")
                if fake.outcome == "unknown":
                    raise Indeterminate("no answer")
                self.uid, self.token = "u2", "t2"  # PIN check logged in again
            async def status(self, include_charge=False):
                return status(t=1000, locked=True)

        class Session:
            async def __aenter__(self): return self
            async def __aexit__(self, *a): return False

        self.mods = {
            "aiohttp": types.SimpleNamespace(ClientSession=Session),
            "mg_ismart_india_client": types.SimpleNamespace(
                MgIndiaClient=Client, MgIndiaApiError=ApiError, MgIndiaCommandIndeterminate=Indeterminate,
                MgIndiaLoginRejected=LoginRejected, hash_control_pin=lambda pin: "HASH" + pin),
        }

    def run(self, *argv):
        saved = {n: getattr(poll, n) for n in ("read_gist", "write_gist", "load_session", "save_session", "set_output")}
        poll.read_gist = lambda: ({"status": {"at": 500}}, {})
        poll.write_gist = lambda st, hist: setattr(self, "written", (st, hist))
        poll.load_session = lambda path: None
        poll.save_session = lambda path, data: setattr(self, "saved", data)
        poll.set_output = lambda k, v: None
        real_sleep = poll.asyncio.sleep
        poll.asyncio.sleep = lambda s: real_sleep(0)
        old_argv, old_mods = sys.argv, {k: sys.modules.get(k) for k in self.mods}
        sys.modules.update(self.mods)
        os.environ.update(MG_PHONE="9999999999", MG_PASSWORD="x", MG_PIN="1234")
        sys.argv = ["poll.py", *argv]
        try:
            return poll.main()
        finally:
            sys.argv = old_argv
            poll.asyncio.sleep = real_sleep
            for n, f in saved.items():
                setattr(poll, n, f)
            for k, m in old_mods.items():
                if m is None:
                    sys.modules.pop(k, None)
                else:
                    sys.modules[k] = m


class CommandTest(unittest.TestCase):
    def test_lock_sends_pin_and_records_event(self):
        f = FakeMg()
        self.assertEqual(f.run("--command", "lock"), 0)
        self.assertEqual(f.calls, [("lock", True, "HASH1234")])
        st, hist = f.written
        self.assertTrue(st["command"]["ok"])
        self.assertTrue(st["bridge"]["ok"])
        self.assertEqual(hist["events"][-1]["type"], "command")
        self.assertEqual(f.saved["token"], "t2")

    def test_unconfirmed_and_refused(self):
        f = FakeMg("unknown")
        f.run("--command", "lock")
        self.assertIsNone(f.written[0]["command"]["ok"])
        f = FakeMg("refused")
        self.assertEqual(f.run("--command", "lock"), 1)
        st, hist = f.written
        self.assertFalse(st["command"]["ok"])
        self.assertNotIn("events", hist)
        self.assertTrue(st["bridge"]["ok"])  # the car still answered the status read

    def test_bad_command_or_missing_pin(self):
        f = FakeMg()
        self.assertEqual(f.run("--command", "open_boot"), 2)
        os.environ["MG_PIN"] = ""
        old_argv = sys.argv
        try:
            sys.argv = ["poll.py", "--command", "lock"]
            saved = poll.read_gist
            poll.read_gist = lambda: ({}, {})
            self.assertEqual(poll.main(), 2)
        finally:
            poll.read_gist = saved
            sys.argv = old_argv
            os.environ["MG_PIN"] = "1234"
        self.assertIsNone(f.written)


class MovingTest(unittest.TestCase):
    def test_parked_car_is_not_driving(self):
        drift = status(g=gps(t=1000, speed=2.3))            # GPS drift while parked
        self.assertFalse(poll.map_status(drift)["moving"])
        braked = status(g=gps(t=1000, speed=40))             # handbrake on, whatever the GPS says
        braked.handbrake = True
        self.assertFalse(poll.map_status(braked)["moving"])
        stale = status(t=5000, g=gps(t=1000, speed=40))     # speed from a fix an hour old
        stale.handbrake = False
        self.assertFalse(poll.map_status(stale)["moving"])
        no_fix = status(g=gps(t=1000, speed=40, fix=False))
        no_fix.handbrake = False
        self.assertFalse(poll.map_status(no_fix)["moving"])

    def test_driving(self):
        self.assertTrue(poll.map_status(status(moving=True))["moving"])
        unknown_brake = status(g=gps(t=1000, speed=25))
        unknown_brake.handbrake = None
        self.assertTrue(poll.map_status(unknown_brake)["moving"])


class SetupTest(unittest.TestCase):
    def test_gist_id_from_link(self):
        gid = "3f9c2a7b1d4e5f60718293a4b5c6d7e8"
        for v in (gid, f" {gid}\n", f"https://gist.github.com/sanjay-mn/{gid}",
                  f"https://gist.github.com/sanjay-mn/{gid}#file-windsor-status-json", f"gist.github.com/{gid}/"):
            self.assertEqual(poll.gist_id_from(v), gid)

    def test_check_skips_quietly_before_secrets(self):
        saved_env = {k: os.environ.pop(k, None) for k in ("GIST_ID", "GIST_TOKEN", "GITHUB_OUTPUT")}
        old_argv, saved = sys.argv, poll.read_gist
        try:
            sys.argv = ["poll.py", "--check"]
            poll.read_gist = lambda: self.fail("should not read the gist")
            self.assertEqual(poll.main(), 0)
        finally:
            sys.argv, poll.read_gist = old_argv, saved
            for k, v in saved_env.items():
                if v is not None:
                    os.environ[k] = v


if __name__ == "__main__":
    unittest.main()
