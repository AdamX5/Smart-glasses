# What we know about the glasses

From two logs of the owner's own pair, 25 December 2026 (their local time). Nilox NXSGGLASSESAI.

| Item | Value |
|---|---|
| Bluetooth firmware / hardware | `A02_1.00.01_251226` / `A02NIL_V1.0` |
| Wi-Fi firmware / hardware | `WIFIA02_1.00.18_2508121203` / `WIFIA02NIL_V1.0` |
| Model byte (`0x47`) | `06` |
| Protocol | HeyCyan (`DE5BF728`), not locked |
| Other services | `FEE1`, `6E40FFF0`, `3802`, `AE3A`, `AE30`, `180A` |

| Control | What it does | What arrives |
|---|---|---|
| Tap | Nothing | Nothing |
| Double tap | Play/pause, beep | Media play or pause |
| Triple tap | Next track | Media next track |
| Hold the touch panel | Beep, purpose unknown | Nothing |
| Swipe back / forward | Volume down / up, beep | `73 12` with the new volume. Nothing at the limit |
| Right button | Saves a photo | `73 01` with the new file counts |
| Right button twice | Starts a video, light on | Media pause, then `73 0b` (chip temperature) every 3 s |
| Right button, while recording | Stops and saves it, light off | `73 01`, video count up |
| Hold the right button, 2 s | Nothing | Nothing |
| Left button, or "Hey Cyan" | Voice assistant | `73 03 01`, about 5 s of microphone audio (`59`), then `73 0a 01`. The two look the same |
| Left button twice | Takes a picture for the app | `73 02 00 08 02 00`. The stored photo count stays the same |
| Hold the left button, 2 s | Starts a sound recording, light on | `73 0b` every 3 s |
| Left button, while recording | Stops and saves it, light off | `73 01`, sound count up |
| Bottom switch | Power or Bluetooth, not settled | Connection drops |

Pictures from the left button arrive in the app in about 2 seconds (confirmed by the owner, version 9).

The light: the owner corrected the results to say it went off when a recording stopped. They may have missed short
blinks, so "no light" is not certain for any control.

Not settled:
- Whether the bottom switch turns off the power or only Bluetooth.
- Whether the glasses can sense being worn. They were never on the owner's face during the tests, and the drop in the
  "Glasses off and on" step came from the bottom switch, so there is no evidence of it.

File counts in `73 01`: photos, videos, sounds, two bytes each. Microphone audio: about 50 packets a second of 40
bytes, 239 packets each time.

Volume scales: music 0 to 16, calls 0 to 15, system 0 to 16.

The chips are still unknown. Separate Bluetooth and Wi-Fi firmware suggests two processors.

## What the manuals say

The manual for this exact model has not been read: the sites that list it only let people in, not programs. These
come from search extracts of manuals for other HeyCyan glasses, so treat them as things to try, not facts.

| Action | On similar glasses |
|---|---|
| Camera button: once / twice | Photo / start a video, once more to stop |
| AI button: once / hold | Voice assistant / start a sound recording, once more to stop |
| Touch: double tap, swipe | Play/pause, volume |
| Touch: triple tap, hold | Previous or next track, varies by model |
| Say "Hey Cyan" | Voice assistant |
| **Hold a button for 10 to 13 seconds** | **Factory reset, erases everything. Never test this** |
| **Press a button 5 times** | **Factory reset on one model. Never test this** |

Sources: the HeyCyan manuals on manuals.plus. The official manual is linked from
https://www.nilox.com/en/datasheet/smart-glasses-nxsgglassesai
