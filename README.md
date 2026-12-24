# Smart-glasses

Our own software for the Nilox NXSGGLASSESAI smart glasses.

## Glasses Link

`app/glasses-link.html` connects to the glasses over Bluetooth, keeps the connection up, shows their status and
logs what they send when you touch them.

**Not yet tried on real glasses.** It has only been tested against a simulator.

### Run it on Windows

1. Install `Glasses-Link-Setup.exe`, from the newest **Windows app** run on the repo's Actions page. It is not
   signed, so Windows may show a warning.
2. Fully close HeyCyan on your phone, or turn the phone's Bluetooth off.
3. Press **Connect** and pick the glasses.

To update, press **Ctrl+R**. The app downloads `app/glasses-link.html` from GitHub each time, and keeps the last
good copy if it cannot. The window title says which one you have. The app then reconnects to the same glasses. Only changes inside `desktop/` need a new installer.

While the repo is private, the app needs a GitHub key: **Settings > GitHub access** explains how to make one that can
only read this repo.

#### Test folder, for live editing

**Settings > Use a test folder** makes the app use a copy of this repo on your computer instead of GitHub. The page
reloads each time `app/glasses-link.html` is saved, and the log is written to `logs/glasses-link.log`.

Anyone who can push to the branches listed in `desktop/main.js` can change what the app runs. The page is kept away
from files and programs on the computer, but it can use the glasses you connect.

The page also works alone in Chrome or Edge. Brave blocks Bluetooth pages by default, and Firefox, Safari, iPhone
browsers and in-app previews will not work.

### What it sends

Four read requests: version, battery, supported features and media counts. It has no commands for changing
settings, resetting, updating firmware or unlocking the glasses.

### Known limits

- It assumes the HeyCyan protocol. Glasses without it stay connected, but show little.
- Browsers only reveal Bluetooth services named in advance. A full list needs an app such as nRF Connect.
- Media controls can also come from the computer's keyboard, and volume changes are not visible to a web page.
- The log hides serial numbers, sound, pictures and hotspot details. Data from unknown channels is shown as it
  arrives, so look through a log before making it public.

### Test

`node test/glasses-link.test.js` for the page and `npm test` in `desktop/` for the app. Both need Playwright.

### Protocol source

The message format comes from the protocol reference in
[OpenGlasses](https://github.com/straff2002/OpenGlasses) (`docs/heycyan-protocol.md`), whose authors had not checked
it on their own hardware. The code here is written from scratch and contains no OpenGlasses or HeyCyan code.
