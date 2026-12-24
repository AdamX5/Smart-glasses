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
