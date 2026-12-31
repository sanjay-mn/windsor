# Halo for Windsor EV

A personal companion app for an **MG Windsor EV Essence (38 kWh)**, with iPhone Home Screen and Lock Screen widgets for **live charging** and **where the car is parked**.

It's for personal use only and is not made by, endorsed by or affiliated with MG Motor or JSW MG Motor India.

```
 MG iSMART (India)  ──►  GitHub Actions "Car status"  ──►  secret gist  ──►  web app (GitHub Pages)
        ▲                 every 10 min charging/driving       (JSON)         iPhone widgets (Scriptable)
        │                 every 30 min parked, hourly at night
        └──────────────  "Car command" (lock, unlock, climate, find my car) ◄── the app's buttons
```

## What's in it

| Part | Where | What it does |
| --- | --- | --- |
| Web app | `index.html`, `css/`, `js/` | Home, Vehicle (doors, windows, tyres, lights, interior), Charging, Activity, Account, trip planner, tyre-pressure history, lease and business kilometres, service records. Add it to your iPhone Home Screen. |
| Car bridge | `bridge/poll.py`, `.github/workflows/car-status.yml` | Reads the car through MG's iSMART India service with the unofficial [mg-ismart-india-client](https://github.com/john-lazarus/mg-ismart-india-client), and writes `windsor-status.json` and `windsor-history.json` to a secret gist. |
| Remote commands | `.github/workflows/car-command.yml` | Lock, unlock, start or stop climate, find my car. Started from the app. |
| iPhone widgets | `widgets/Windsor Widget.js` | Small, medium and large Home Screen widgets and the three Lock Screen widgets, for the [Scriptable](https://scriptable.app) app. |
| Parking backup | `widgets/Windsor Park.js` | Saves your iPhone's location when you leave the car (CarPlay or Bluetooth disconnects), so the map is right straight away. |

Until you connect your car the app shows **sample data**, marked at the top of every screen.

## Before you start: things to know

- **MG allows one signed-in session per account.** When the bridge signs in, the MG app on your phone is signed out, and signing in on your phone signs the bridge out (it signs in again by itself at its next poll, which signs your phone out). If MG's app lets you share the car with a second account, such as a family member's, use that account for the bridge.
- **Logins have a daily limit at MG.** The bridge saves its session (encrypted) between runs, so it signs in only when needed. If MG rejects a login, the bridge waits 6 hours before trying again.
- **Two-step (OTP) login must be off** for the account the bridge uses. The bridge can't type in a code.
- **Reading the car may wake it** briefly. Polls are spaced out to keep this low: every 10 minutes while charging or driving, every 30 minutes when parked, and hourly from midnight to 6 am.
- **GitHub's own timer is unreliable.** The bridge is scheduled every 10 minutes, but GitHub often runs it only a few times a day. So give the app a GitHub token (step 6a): it then starts the bridge itself when you open the app with old data, swipe down or tap Refresh, and the car answers in about a minute. The widget can do the same (step 7).
- **MG doesn't send the charge limit**, so the app estimates where charging will stop from the time left and the power. MG's service also has no "stop charging" command, and climate can only be switched on or off (it runs at the temperature last set in the car).

## Setup

It takes about 20 minutes. You need a free GitHub account and your MG iSMART phone number, password and 4-digit PIN.

### 1. Put the code on GitHub and turn on Pages

1. Put the code on the `main` branch of your repository (for example `sanjay-mn/windsor`), and make `main` the default branch: **Settings → General → Default branch**. Scheduled workflows run only on the default branch.
2. Keep the repository **public**. GitHub Pages and unlimited Actions minutes are free only for public repositories. Your secrets stay secret, and the bridge prints nothing personal in its logs.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save.**
   After a minute the app is at `https://<your-github-name>.github.io/windsor/`.

### 2. Create the secret gist

1. Go to <https://gist.github.com>.
2. Filename: `windsor-status.json`. Content: `{}`.
3. Choose **Create secret gist**.
4. Copy the gist's address, for example with **Share → Copy** in Safari. Wherever this guide asks for the gist ID you can paste the whole address, or just the long code at its end (`https://gist.github.com/<name>/`**`3f9c…`**).

A secret gist isn't listed anywhere, but anyone who has its address can read it, and it holds your car's location. Don't share the ID.

### 3. Create a token that can write to the gist

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name it `windsor gist`. Repository access: **Public repositories (read-only)**.
3. Under **Account permissions**, set **Gists** to **Read and write**.
4. Pick an expiry, and put a reminder in your calendar to renew it.
5. Copy the token.

A classic token with only the `gist` scope also works.

### 4. Add the repository secrets

In your repository: **Settings → Secrets and variables → Actions → New repository secret**. Add:

| Name | Value |
| --- | --- |
| `MG_PHONE` | Your MG iSMART login phone number, for example `9876543210` |
| `MG_PASSWORD` | Your MG iSMART password |
| `MG_PIN` | Your 4-digit MG app PIN, needed only for remote commands |
| `MG_VIN` | Optional: the car's VIN, if the account has more than one car |
| `GIST_ID` | The gist ID from step 2 |
| `GIST_TOKEN` | The token from step 3 |

### 5. Run the bridge once

1. Open the **Actions** tab. If GitHub asks, enable workflows.
2. Choose **Car status → Run workflow → Run workflow**.
3. After a minute or two it should finish green. Open your gist: it now has `windsor-status.json` with your car's data, and `windsor-history.json`.

From now on it runs by itself. If the run fails, open it and read the **Poll the car** step, or look at `bridge.error` in `windsor-status.json`.

### 6. Add the app to your iPhone

1. In **Safari**, open `https://<your-github-name>.github.io/windsor/`.
2. Tap **Share → Add to Home Screen**.
3. Open it from the Home Screen, then go to **Account → Car connection**, choose **My car**, paste your gist ID and tap **Connect and refresh**.

The gist ID and any tokens you enter are kept only in this app on your phone. Removing the app from the Home Screen deletes them, along with your photos and settings, so keep the gist link and your tokens in the iPhone Passwords app or Notes.

### 6a. Fresh data on demand (recommended)

1. Open <https://github.com/settings/personal-access-tokens/new>.
2. Name it `windsor app` and set **Expiration** to 1 year.
3. **Repository access:** choose **Only select repositories**, then your **windsor** repository.
4. **Permissions → Repository permissions → Actions:** choose **Read and write**.
5. Tap **Generate token** and copy it (it starts with `github_pat_`).
6. In the app, go to **Account → Car connection** and paste it into **GitHub token**. The app works out the repository from its own address; type it only if you serve the app from somewhere else.

From then on the app asks the car when you open it and the report is old (more than 10 minutes, or 5 while charging or driving), and whenever you swipe down or tap **Refresh**. The banner says "Asking your car…" until the car answers, usually in about a minute. You can turn off asking on opening in the same place.

Each ask wakes the car briefly, and anyone with this token could start the bridge, or send commands once you turn them on (step 9). Keep it only in the app, and revoke it on GitHub if you lose your phone.

**Use a picture of your own car:** go to **Account → Car appearance → Your photo** and choose an image from your phone. A photo on a plain light background, or a cut-out PNG, works best: the app removes the background. Use **Flip** if the car faces the wrong way. The photo is kept only on your phone and is never uploaded or added to this repository. Without one, the app uses its drawing of the car in the paint colour you pick.

### 6b. Google Maps (optional)

The app's maps use OpenStreetMap until you add a Google Maps key. Google's maps are free at a personal app's use, but Google asks for a billing account (a card) on the project.

1. Open <https://console.cloud.google.com/google/maps-apis/start> and create a project, for example `halo`. Add a billing account when it asks.
2. Enable **Maps JavaScript API**, and **Maps Static API** for the widget.
3. In **Keys & credentials**, create an API key. Under **Application restrictions** choose **Websites** and add `https://<your-github-name>.github.io/*`. Under **API restrictions** choose the two APIs above.
4. In the app, go to **Account → Maps** and paste the key.

The key stays in the app on your phone. The website restriction means it works only for your app, even if someone copies it. Each screen with a map counts as one map load per visit, which stays well inside Google's free monthly amount. If Google turns the key down, the app goes back to OpenStreetMap and says so in Account → Maps.

### 7. Add the widgets

1. Install **Scriptable** from the App Store (free).
2. In the app, go to **Account → iPhone widgets** and tap **Copy script** next to *Windsor Widget*. You can also copy it from `widgets/Windsor Widget.js` in this repository.
3. In Scriptable, tap **+**, paste, and rename the script to **Windsor Widget**.
4. Run it once. It asks for your gist ID and remembers it. Its menu can preview every size.
5. Home Screen widget: long-press the Home Screen, tap **Edit → Add Widget → Scriptable**, then choose small, medium or large. Long-press the new widget, tap **Edit Widget**, and set **Script** to *Windsor Widget*.
6. Set the widget's **Parameter**:
   - `charging`: battery, charging power, estimated stop level, finish time and a live countdown.
   - `parking`: a map of where the car is parked, how long it has been there and the street. Tap to open Google Maps.
   - Leave it empty for both.
   - For a Google map in the widget, choose **Google Maps key** in the script's menu and paste the key from step 6b. The widget sends your app's address with each request, so the same website-restricted key works. On medium and large it shows charging and the map side by side. On small it shows charging while plugged in and the map otherwise.
7. Lock Screen widget: long-press the Lock Screen, tap **Customise → Lock Screen**, add a Scriptable widget (round, rectangular, or the line above the clock), then choose *Windsor Widget* the same way.

iOS decides when widgets refresh. The script asks for every 5 minutes while charging or driving and every 15 minutes otherwise. The charging countdown ticks live in between. Live Activities and the Dynamic Island would need a native app built in Xcode.

To keep the widget fresh even when GitHub's timer doesn't run, open *Windsor Widget* in Scriptable, choose **Ask the car when out of date**, and paste the same token as in step 6a. When the widget's data is older than the bridge's own interval (10 minutes while charging or driving, 30 minutes otherwise), it starts the bridge, at most once every 8 minutes, and shows the new data at its next refresh.

### 8. Parking backup (recommended)

The car reports its position at the next poll, up to 30 minutes after you park. To get the right spot straight away:

1. Copy **Windsor Park** from *Account → iPhone widgets* into Scriptable, the same way as the widget script.
2. Run it once in Scriptable and allow location access.
3. In **Shortcuts → Automation → New Automation → CarPlay → Disconnects**, choose **Run Immediately**.
4. Add the action **Scriptable → Run Script** and choose *Windsor Park*.
5. If you don't use CarPlay, choose **Bluetooth → your car → Disconnects** instead.

The widget uses your iPhone's spot (shown with a green pin) only when it's newer than the car's own report. The spot is saved only on your iPhone.

### 9. Remote commands (optional)

1. Make sure the `MG_PIN` secret is set (step 4) and the GitHub token is in the app (step 6a).
2. In the app, go to **Account → Remote commands** and turn on **Send commands from this app**.

The Unlock, climate and Find my car buttons then start the **Car command** workflow. The car responds in about a minute, and the app shows the result when the bridge reports back.

Anyone with this phone and token can then unlock your car.

To start the climate automatically, for example on weekday mornings, edit `.github/workflows/car-command.yml` and remove the `#` from the two `schedule` lines. Times there are in UTC: `45 2 * * 1-5` is 08:15 IST on weekdays.

## Keeping it running

- **GitHub turns off scheduled workflows in public repositories after 60 days without a commit.** It emails you first. When that happens, open **Actions → Car status → Enable workflow**, or push any small commit.
- **Renew the tokens** before they expire. When the gist token expires, the bridge can't save and the app shows an old "Updated" time.
- If you **change your MG password**, update the `MG_PASSWORD` secret.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "MG rejected the login" | Check `MG_PHONE` and `MG_PASSWORD`, and that OTP login is off. The bridge waits 6 hours before trying again; run **Car status** by hand to try sooner. |
| "The car did not answer" | The car may be asleep or out of signal, for example in a basement car park. The next poll tries again. |
| The app says "Updated 2 h ago" in orange | Look at the latest **Car status** run in the Actions tab. |
| Widget says "Can't reach your car" | Run *Windsor Widget* in Scriptable to check the gist ID. If GitHub limits you, add a GitHub token from the script's menu. A token with no permissions is enough. |
| Map on the widget is blank | Map pictures (Google's, or OpenStreetMap tiles without a key) are saved on the phone after the first load, so it fills in when you're back online. If you added a Google key, check that Maps Static API is enabled for it. |
| Commands say "Not sent" | Check the repository name and the commands token, and that **Car command** appears in the Actions tab on `main`. |

## Running the tests

```bash
python3 -m unittest bridge/test_poll.py -v
```

The tests use stand-ins for the MG client, so they need no packages and no car.

## Credits

- [mg-ismart-india-client](https://github.com/john-lazarus/mg-ismart-india-client) by John Lazarus (MIT): the unofficial MG iSMART India client the bridge uses.
- [Lucide](https://lucide.dev) icons (ISC, see `LICENSE-lucide.txt`).
- Maps by Google with your own key, otherwise © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Addresses come from OpenStreetMap's Nominatim, looked up once per parking spot.
- [Scriptable](https://scriptable.app) by Simon B. Støvring for the widgets.

MG, Windsor and iSMART are trademarks of their owners. They're used here only to say which car this works with.
