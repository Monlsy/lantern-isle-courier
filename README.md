# lantern-isle-courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Monlsy/lantern-isle-courier/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Monlsy/lantern-isle-courier/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Lantern Isle Courier** — an open-world delivery adventure on one hand-painted island. Cross between Harborlight Port, Market Square, Gullwing Lighthouse, Pinewood Hollow, Sunrow Farm, Eastmere Station, Windmill Hill and Shellstrand Beach on foot, by bicycle, by delivery cart (fastest on roads) and by rowboat (sea and river). Take eight parcel quests from the islanders, follow the gold route arrow, dotted route and island map, collect twelve golden stamps, watch dusk light the lamps and the lighthouse beam, and finish with the Lantern Festival star.

## Run it

Open `game/index.html` in a desktop browser — it plays offline, no build step, no network requests. Or serve it:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

To hand the entry in (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **WASD / arrows** — walk and steer; **Shift** — sprint (stamina)
- **E / Space** — talk, collect and deliver parcels, mount / dismount vehicles
- **Click** — set a waypoint flag; **wheel** — zoom the camera
- **M** — island map with route, districts, stamps and vehicles; **J** — courier's journal and achievements
- **N** — skip to dusk / morning; **0** — sound on/off; **P / Esc** — pause

The island is one continuous world (3400×2500) with a road network, the River Liss and two bridges, ~330 trees, market stalls, a fountain square, harbour docks, a station with a train, farm fields, wandering islanders, birds, rain, a day cycle with dusk lamps and fireflies, and synthesized WebAudio music and effects — all original, no libraries, no assets.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
