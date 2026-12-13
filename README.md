# Last Spark · Codex Edition

[Play the game](https://tophurian.github.io/last-spark-codex/) · [Animated art gallery](https://tophurian.github.io/last-spark-codex/gallery.html) · [Art prompts and process](ART.md) · [Compare the other edition](https://tophurian.github.io/last-spark/)

A one-to-four-player dungeon crawler designed by Topher and Thoren. This edition is an independent implementation of their original design and subsequent playtest requests. The art, simulation, renderer and interface were created for this edition. Both editions use the open-source PeerJS networking library. The games use separate save keys and separate online rooms.

![Five original heroes, from the Adventurer to the Armadillo](lineup.png)

## Play together

Choose a hero, then start the run. Each local controller can pick a hero with the left stick and confirm with A or Cross. Duplicate heroes are welcome. Use Menu or Options to start. Additional controllers can join during a run. On a phone, landscape orientation gives the most room for the two virtual sticks.

For remote play, select **Play online**. The player with the best connection can host, copy an invite or share the five-digit code. The host runs the simulation and keeps the save. Guests send button inputs and receive snapshots. The initial estimate measures the trip to the static site. A guest's in-game ping measures the connection to the host. The host should keep the page active. Some networks block direct WebRTC connections.

| Action | Keyboard and mouse | Xbox / PS5 |
| --- | --- | --- |
| Choose and confirm | Arrows, J or click a portrait | Left stick, A / Cross |
| Start or pause | Enter | Menu / Options |
| Move and aim | WASD, mouse or arrows | Left and right sticks |
| Melee and ranged | Right and left mouse buttons | LT and RT / L2 and R2 |
| Both attacks | Hold J | Hold A / Cross |
| Jump | Space | B / Circle |
| Hero ability | Shift | RB / R1 |
| Take or drop | Tap or hold F | Tap or hold Y / Triangle |
| Cycle weapons | Wheel for the last attack type | D-pad left/right for melee and up/down for ranged |
| Map | Tab | View / Create |
| Pause tabs and players | Q and E, 1 and 2 | Bumpers, triggers |
| Change run mode in the lobby | Click New run or Resume | LB / L1 |

Run through the ruins, approach either relic to preview it and take one for the whole team. Powers stack. Each player also has their own backpack. Use ramps or jump to climb. Jump across hazards or lure a Guardian into one. If a teammate falls, look for a Vital Core or finish the boss. Gather at the east gate to continue.

**Pause → Equipment → Workbench** holds ten ranged augments per player. Parts automatically fill open slots, and duplicates stack. Further pickups stay in the backpack. Select a part from the backpack and choose a slot to move it or replace another part. The displaced part stays in your backpack.

**Save** is in Pause → Menu. It records the room, enemies, hazards, drops, inventory, cooldowns and party state in the host browser. Select Resume in the lobby to use that checkpoint. A fresh run leaves the manual checkpoint intact until you save again. Every two cleared dungeons unlock a starting boost, up to five.

Picking up a weapon immediately replaces the active slot in its own category. For example, taking a new bow equips it in your active ranged slot and keeps the old bow in your backpack. Other slots stay as they were. Use Equipment to add a spare weapon to a second or third slot for quick switching.

## Guardian teams

**Try an encounter** at the purple Summon altar in the top left of any cleared room, including the Entry Gate. Use D-pad left and right to browse, or up and down to skip five. On keyboard use Q and E. Tap Y, Triangle or F to queue the highlighted encounter for the next room. Tap again on that selection to cancel. The altar turns gold when armed. Skipping the altar keeps encounters random. A selected boss outside the Exit Hall counts as a fight and gives ordinary room rewards. Exit Halls always keep their full boss count.

Reflection comes first on the altar. Step left once for Void or twice for Ultimate Split. A mirrored front returns incoming projectiles toward their shooter. Circle around or close in for melee. Jump over the Void Guardian’s broken gold rings to avoid a trip back to the entrance. Solid green rings are harmless. The Ultimate Split Guardian divides five times, ending in 32 Splitlings. Clear all of them to open the gate.

New regular Guardians start appearing in Dungeon 2, with more through Dungeon 5. Watch for the Medic’s green orb. Intercept it before it reaches a wounded Guardian. Six elite types enter the pool from Dungeons 6 through 8. Larger Splitters can now appear from Dungeon 4 and become more likely as you descend.

The eight new bosses join the pool between Dungeons 2 and 5. Every ten completed dungeons add one simultaneous boss to later Exit Halls. Dungeons 1–10 have one, 11–20 have two and 21–30 have three. They start their attacks at different times, and each has less health in a group.

The dungeon number is the earliest a team can appear. Every room rolls its own lineup. Ordinary rooms stay in the pool, and a short streak of quick clears increases the odds of coordinated opposition.

| Dungeon | Possible pairing | What to watch for |
| --- | --- | --- |
| 2 | Shield and Sniper | A blue link shows the guard is close enough to protect the Sniper. Flank the guard or stun it. |
| 3 | Miner and Ram | The Miner marks one side of the charge lane. Dodge toward the open side. |
| 4 | Pulse and Invis | Leave the pulse circle and watch for a triangle on the flank. |
| 5 | Repair and Surge | A green tether marks a heal in progress. Stun the Repair Guardian to interrupt it. |
| 6 | Commander and Spinner | A gold wave rallies nearby Guardians. Double chevrons mean faster movement and shorter attack cooldowns. |
| 8 | Elite squads | Two different pairs can appear together. Gold health bars mark an elemental pair with an extra attack on the second Guardian. |

Enemy durability scales at spawn with dungeon depth, active party size and a fraction of the combined damage and attack rate boosts above twice the starting output. The adjustment is capped by depth. Enemy attack warnings still give the same time to dodge during a rally.

## Damage per second

The number on your health panel shows the damage you dealt in the last five seconds divided by five. It counts enemy health lost to your weapons, abilities and ongoing effects. Overkill and environmental damage earn no credit. **Pause → Stats** and the final results show your best five-second average and your total damage divided by the run clock. Pausing freezes the clock.

**Est. DPS** on dropped weapons and in Equipment compares direct damage at the weapon's listed attack rate, including your team's boosts and equipped parts. The difference is relative to your active weapon of the same kind. The estimate assumes every shot lands once. Actual damage can vary with missed shots, shields, splash damage, chained hits and ongoing effects.

## Compare builds

Try the same hero, group size and controls in each edition. In this edition, [a fixed seed](https://tophurian.github.io/last-spark-codex/?seed=713) makes the initial layout repeatable. Loot and subsequent encounters can change as you play. The two editions use different generators. Save data and room codes are local to each edition.

## Develop

Use Node 22 or newer. Run `node tools/serve.mjs` and visit [the local page](http://127.0.0.1:48838/last-spark-codex/). There is no production build step. GitHub Pages serves the root of main.

- `rules.js` holds the simulation, equipment and procedural rooms. Positions are in tiles and time is in seconds.
- `world.js` renders lights, terrain, actors, effects and the relief map. `menus.js` draws the interface.
- `app.js`, `engine.js`, `input.js` and `network.js` coordinate play, controller mapping, snapshots and WebRTC.
- For content changes, run `node tools/stamp.mjs "Description of the update"` before committing. The game checks the manifest every ten seconds. Updated rules, menus, world and sprite sheets are exercised offscreen and swapped between frames. Changes to the page shell, input or networking still require a reload.
- Use `npm ci`, `npx playwright-core install chromium` and `npm test` for simulation, browser and network tests. The multiplayer tests use a loopback signaling server and real peer connections. To use a compatible server manually, append `?peer=hostname:port` to the game URL.

PeerJS is distributed under its [MIT license](peerjs.LICENSE.txt). Font licenses are in [fonts](fonts/).
