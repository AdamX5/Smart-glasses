# What we know about the glasses

From the first log of the owner's own pair, 25 December 2026 (their local time). Nilox NXSGGLASSESAI.

| Item | Value |
|---|---|
| Bluetooth firmware / hardware | `A02_1.00.01_251226` / `A02NIL_V1.0` |
| Wi-Fi firmware / hardware | `WIFIA02_1.00.18_2508121203` / `WIFIA02NIL_V1.0` |
| Model byte (`0x47`) | `06` |
| Protocol | HeyCyan (`DE5BF728`), not locked |
| Other services | `FEE1`, `6E40FFF0`, `3802`, `AE3A`, `AE30`, `180A` |

| Control | What arrives | Certainty |
|---|---|---|
| Tap | Nothing | Tried three times |
| Double tap | Media play/pause | Seen |
| Triple tap | Media next track | Seen |
| Press and hold | Nothing | Tried twice |
| Swipe forward / back | Event `73 12` with the new volume | Seen. Nothing arrives when the volume is already at its limit |
| Left button | Event `73 03 01`, then live microphone audio (`59`) | Seen |
| Right button | Photo count rises, event `73 01` | Inferred: it arrived just after the test ended |
| Bottom switch | Connection drops, back about 20 s later | Probably power |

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
