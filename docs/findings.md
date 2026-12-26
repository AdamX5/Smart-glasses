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
| Bottom switch | Power, according to the G300 manual | Connection drops |

Pictures from the left button arrive in the app in about 2 seconds (confirmed by the owner, version 9).

The light: the owner corrected the results to say it went off when a recording stopped. They may have missed short
blinks, so "no light" is not certain for any control.

Not settled:
- Whether the glasses can sense being worn. They were never on the owner's face during the tests, and the drop in the
  "Glasses off and on" step came from the bottom switch, so there is no evidence of it.

File counts in `73 01`: photos, videos, sounds, two bytes each. Microphone audio: about 50 packets a second of 40
bytes, 239 packets each time.

Volume scales: music 0 to 16, calls 0 to 15, system 0 to 16.

`73 0b` temperatures are hexadecimal: `44` is 68 °C.

## Inside

The owner's label says G300. The table comes from the US FCC filing for another G300,
[2BEKU-G300](https://fccid.io/2BEKU-G300) (July 2025), which has the same outside layout. Its board is marked
`A02_MB_V40`, and the owner's firmware is also `A02`, so theirs is probably the same design, perhaps another revision.

| Part | FCC unit | How sure |
|---|---|---|
| Way in | The inner panel of each arm comes off whole, from hinge to tip. Hinges stay on | Seen |
| Right arm | Main board, speaker | Seen |
| Left arm | Battery (3.8 V, 220 mAh), speaker | Seen |
| Bluetooth chip | JieLi (JL logo), probably a JL7018F | Logo seen, model from a seller's listing |
| Camera chip | Allwinner V821, probably one of two large chips at the hinge end | Seller's listing only |
| Two sprung pins on the board, marked `SAR` | Touch two contacts on the right inner panel, perhaps a wear sensor | Pins seen, purpose inferred |
| Charging contacts | Inside of the right arm's tip | Inferred |
| Test pads | Two small groups on the side facing the panel, one pad marked `GND` | Seen, other labels unreadable |

The owner has started opening the right arm of their own pair, and it differs from the FCC unit:
- The inner panel is two pieces. The thin metal strip near the hinge covers the seam between them.
- They unscrewed the hinge and took out the short piece next to it, then the long piece. Both are glued, and pegs
  on the long piece fit into holes in the arm.
- Two small many-pin plugs join the arm to the front. They are now unplugged. One of the sockets is
  marked `CAM`. Both have 16 contacts.

What the owner's board shows, facing the panel (from photos; measurements follow below):

| Mark or part | Meaning | How sure |
|---|---|---|
| Pads `DP` and `GND`, with three more beside them, next to a 24 MHz crystal | USB for the JieLi chip. One neighbour is probably `DM` | `DP`, `GND` read; rest inferred |
| Pads by the green dot, next to a 40 MHz crystal | A second set, perhaps USB for the camera chip | Label `DN` read, purpose inferred |
| Pad by the screw, marked `BAT` | Battery voltage | Label read, not measured |
| Black 8-legged chip by the sockets | Perhaps flash memory with the camera chip's software | Marking unreadable |
| Film `A02_G300_SAR_V11` in the long panel | Touches the two sprung pins, probably a wear sensor | Label read, purpose inferred |
| Ribbon `A02_G300_R_V20` | Carries the charging wires (+ and -) from the arm's tip to the board | Seen |
| Two magnets and two contacts in the tip | Charging | Seen |

**Repaired (26 December 2026):** one tiny part, probably a capacitor, came off its two pads above the green dot. A repairer
soldered it back. The owner's meter showed no short across it, and no link to the round gold test pad beside it. Brown
residue, probably flux, remains. With the front plugged back in, power, Bluetooth, audio and taking a photo all work.
The two empty pads between the sockets look empty on the FCC board too.

The board seems to have a clear coating: meter tips need firm pressure to reach metal, so no beep alone proves nothing.

### Pad measurements (26 December 2026)

Owner's meter on its beep/diode setting, front unplugged. Values are approximate volts; "open" means it settled at 1.
Pad positions are for the hinge on the left and the `BD` label upright.

| Pad | Where | Black on ground, red on pad | Red on ground, black on pad |
|---|---|---|---|
| 1 | Marked `GND` | Beeps, 0.001 | Not measured |
| 2 | Marked `DP` | Open | 0.37 |
| 3, 4, 5 | Row from `DP` towards the `BD` label, nearest first | Open | 0.37 each |
| 6, 7 | Two larger pads above the green sticker, upper then lower | 1.6 to 1.7 each | 0.37 each |
| 8 | Beside the repaired part | 1.1 | 0.646 |
| 9 | Right of pad 8 | 1.7 | 0.64 |
| 10, 11 | Pair right of the 40 MHz crystal, upper then lower | 1.08 each | 0.33 each |
| 12, 13 | Pair below the 40 MHz crystal, left then right | Open | 0.64 each |

- Pad 1, the gold panel by the screw and the gold by the green sticker are joined (all beep), so all are ground.
- 6 and 7 match but are not joined to each other. That fits a USB pair for the camera chip: inferred, not proven.
- 10 and 11 match but are not joined (about 1.9 between them). 12 and 13 also match. Either pair could be serial.

Voltages with the glasses on, black on ground, meter checked on a battery first:

| Pad | Idle | While recording a video |
|---|---|---|
| 6 | 0 | 3.3 |
| 7 | 0 | 0 |
| 10, 11 | 0 | 0.05 each |
| 12 | 0 | 3.3 |
| 13 | 0 | 3.1 |

- These pads wake only with the camera, so they probably belong to the camera chip's side.
- 6 high and 7 low is how an idle full-speed USB device looks (6 = D+, 7 = D-). Strong hint, not proof.
- 12 and 13 both high could be a serial line at 3.3 V, or another two-wire bus.
- With a low battery the camera refused to record until charged.

The other G300 filing, 2BNBT-G300, is a sports design with a different board. Do not use it as a guide.

## What the manuals say

The Nilox manual has not been read. The manual in the 2BEKU-G300 filing has: it matches the controls above, and adds
that holding the touch panel starts the assistant (the owner's only beeps), a video lasts up to 12 minutes, and
**holding the right button for 10 seconds is a factory reset**. The rest comes from search extracts for other HeyCyan
glasses, so treat it as things to try, not facts.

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
