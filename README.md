# Smart-glasses

Our own software for the Nilox NXSGGLASSESAI smart glasses.

## Glasses Link

`app/glasses-link.html` connects to the glasses over Bluetooth, keeps the connection up, shows their status and
logs what they send when you touch them.

**Not yet tried on real glasses.** It has only been tested against a simulator.

### Run it

1. Fully close HeyCyan on your phone, or turn the phone's Bluetooth off.
2. Open `app/glasses-link.html` in Chrome or Edge on Windows. Brave blocks
   Bluetooth pages by default, and Firefox, Safari, iPhone browsers and in-app previews will not work.
3. Press **Connect** and pick the glasses.
4. Keep the tab visible, because browsers slow down hidden tabs.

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

`node test/glasses-link.test.js` (needs Playwright with Chromium)

### Protocol source

The message format comes from the protocol reference in
[OpenGlasses](https://github.com/straff2002/OpenGlasses) (`docs/heycyan-protocol.md`), whose authors had not checked
it on their own hardware. The code here is written from scratch and contains no OpenGlasses or HeyCyan code.
