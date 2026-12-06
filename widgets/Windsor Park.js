// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: green; icon-glyph: parking;

// Windsor Park: remembers where your iPhone is when you leave the car.
// The Windsor widget shows this spot when it is newer than the car's own report,
// so the map is right straight away, even before the car bridge's next poll.
//
// Run it from a Shortcuts automation:
//   Shortcuts → Automation → New → CarPlay → Disconnects → Run Immediately
//   Action: Scriptable → Run Script → Windsor Park
// No CarPlay? Use Bluetooth → your car → Disconnects instead.
// Run it once in Scriptable first so iOS can ask for location access.
//
// The spot is saved only on this iPhone (in Scriptable's own folder). It is
// never uploaded anywhere.

const FILE = 'windsor-parked.json';
const fm = (() => { try { return FileManager.iCloud(); } catch (e) { return FileManager.local(); } })();
const path = fm.joinPath(fm.documentsDirectory(), FILE);

function shortAddress(a) {
  if (!a) return null;
  const parts = [a.thoroughfare || a.name, a.subLocality, a.locality].filter(Boolean);
  return parts.filter((v, i) => parts.indexOf(v) === i).join(', ') || null;
}

let message;
try {
  Location.setAccuracyToBest();
  const loc = await Location.current();
  let address = null;
  try { address = shortAddress((await Location.reverseGeocode(loc.latitude, loc.longitude))[0]); } catch (e) { /* keep the coordinates */ }
  const spot = {
    lat: Math.round(loc.latitude * 1e6) / 1e6,
    lon: Math.round(loc.longitude * 1e6) / 1e6,
    accuracyM: Math.round(loc.horizontalAccuracy || 0),
    at: Math.round(Date.now() / 1000),
    address,
  };
  fm.writeString(path, JSON.stringify(spot));
  message = `Parked at ${address || spot.lat + ', ' + spot.lon}`;
} catch (e) {
  message = `Couldn’t get your location: ${e.message}`;
}

Script.setShortcutOutput(message);
if (config.runsInApp) {
  const a = new Alert();
  a.title = 'Windsor Park';
  a.message = `${message}\n\nAdd the CarPlay automation in Shortcuts so this runs by itself when you leave the car.`;
  a.addAction('OK');
  await a.presentAlert();
}
Script.complete();
