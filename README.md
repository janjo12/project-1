# Dungeon Run

Dungeon Run is a turn-based dungeon crawler for mobile and web. Explore seeded floors, fight monsters in short skill challenges, and decide which supplies to carry to the next floor. Play a solo run, join a browser room with a room code, or connect native devices over the same Wi-Fi network.

This repository contains a Next.js web app and an Expo Router native app. Both use the same dungeon generator, combat rules, and content catalogs. The [design document](design-doc.md) explains the original product decisions, detailed rules, and acceptance criteria. For current tuning and behavior, follow the implementation links below.

- [Install on Android](#install-on-android)
- [Run locally](#run-locally)
- [Repository structure](#repository-structure)
- [How a run works](#how-a-run-works)
- [Classes and combat](#classes-and-combat)
- [Items and equipment](#items-and-equipment)
- [Multiplayer](#multiplayer)
- [Interface and settings](#interface-and-settings)
- [Tests and development workflow](#tests-and-development-workflow)

## Install on Android

Download [Dungeon-Run-Android.apk](Dungeon-Run-Android.apk) and open it on an Android phone to install Dungeon Run. If Android prompts for permission to install from your browser or file manager, allow it for that source. The APK includes the game bundle and native WebRTC, so it runs without Expo Go or a development server.

For a multiplayer game, install the same APK on both devices and connect them to the same Wi-Fi. On the host, select **Multiplayer → Host game**, choose your settings, and start the lobby. Select **Add player** and copy the invitation. On the other device, select **Multiplayer → Join game**, paste the invitation, and select **Create reply**. Paste that reply into the host’s **Player reply** field and select **Accept reply**. The guest selects **Start** to ready up, then the host selects **Start together**. The two devices exchange game state directly over Wi-Fi.

## Run locally

Install Node.js and npm, then run these commands from the directory containing this README and `package.json`.

```sh
npm ci
npm run dev
```

Open [the local browser app](http://localhost:3100). Choose **Singleplayer**, pick a difficulty, and start a run. To try browser multiplayer locally, host a room in one tab and join from another with the room code.

For native development, use `npm start` to start Expo. With an Android emulator running, press `a` in the Expo terminal to open the project. Expo Go supports single-player. To test native multiplayer, use an Android development build with `npm run android` so the app includes the native WebRTC module. If installation cannot find the emulator, check that it appears in `adb devices`.

For a production-style browser run, build with `npm run web:build` and serve with `npm run web:start`.

## Repository structure

| Path | Responsibility |
| --- | --- |
| [`app/`](app/) | Next.js browser shell. `page.tsx` manages screen navigation, `RunScreens.tsx` composes setup and gameplay, and `api/multiplayer/route.ts` provides the browser room service. |
| [`src/app/`](src/app/) | Expo Router screens for title, setup, settings, single-player, multiplayer, and game over. |
| [`src/components/`](src/components/) | Shared UI. `Common/` contains menus, themes, and app surfaces. `Controls/` contains action buttons and inventory controls. `Dungeon/` contains the map and room scene. `Player/` and `Enemy/` contain actor presentation and feedback. |
| [`src/game/config/`](src/game/config/) | Balance values and content catalogs in `gameparameters.js`, plus class abilities, profiles, and player-facing descriptions in `game-classes.ts`. |
| [`src/game/dungeon/`](src/game/dungeon/) | Seeded floor generation, room graph, connections, visibility, and map queries. |
| [`src/game/engine/`](src/game/engine/) | Combat, movement, turn resolution, enemy behavior, and run controllers. `multiplayer-rules.ts` resolves team turns independently of transport. |
| [`src/game/actions/`](src/game/actions/) | Item activation, action handling, and microgame logic. |
| [`src/game/entities/`](src/game/entities/) and [`src/game/state/`](src/game/state/) | Entity models and factories, initial run state, reducers, and stores used by the scene and combat feedback. |
| [`src/multiplayer/`](src/multiplayer/) | Native WebRTC adapters, message protocol, browser room client, and multiplayer error handling. |
| [`src/hooks/`](src/hooks/) and [`src/utils/`](src/utils/) | Settings, storage, seeds, coordinates, and platform utilities. |
| [`assets/`](assets/) | Sprite sheets and other visual assets. The [32rogues license](assets/32rogues/LICENSE.txt) accompanies the sprite sheets. |
| [`tests/`](tests/) and [`scripts/`](scripts/) | Jest tests, Playwright suites, runtime checks, and local verification tools. |
| [`docs/`](docs/) | Implementation notes, including [room rendering and animation](docs/room-rendering.md). |

The single-player screens are composed separately in [`src/app/game.tsx`](src/app/game.tsx) and [`app/RunScreens.tsx`](app/RunScreens.tsx). Changes to shared rules belong in [`src/game/`](src/game/README.md). Changes to screen composition may need to land in both entry points. Where a component has a `.web.tsx` variant, check both versions for behavior parity. The shared [game loop driver](src/game/engine/use-game-loop-driver.ts) connects countdown and turn progression to the screens.

## How a run works

1. Choose a mode and difficulty, then enter a seed or use the generated one. A seed reproduces a floor layout for the same floor number. Ordinary seeds leave class assignment random.
2. Read the class briefing to learn the hero’s support and special abilities. The briefing introduces the attack microgame and offers practice before a run.
3. Explore rooms by tapping doorways. Tap monsters to attack, loot to pick it up, and your hero to use a class support action. The map tracks your position and reveals rooms as you explore.
4. Reach and use the stairs to clear the floor. You recover full Health and Energy and carry your item and equipment into the next floor. Your score counts floors cleared.

### Difficulty and turns

| Difficulty | Floor turn budget | Action countdown |
| --- | --- | --- |
| Easy | Unlimited | None |
| Normal | Limited | None |
| Hard | Limited | Yes |

Most actions advance the turn and give enemies an opportunity to respond. Hard starts with a five-second action window, which shrinks on later floors to a two-second minimum. A timeout forfeits the action. In single-player, the countdown pauses during the class briefing, pause menu, and microgames. The floor budget is a separate counter. A carried Clock can extend that budget when it would run out.

### Dungeon generation and exploration

- Floors occupy a connected subset of a 12-column by 6-row grid. The generator grows the floor outward from a start room, adds extra connections, and places stairs, guards, locks, and loot. A seed and floor number identify a reproducible layout.
- Boundaries are open passages, walls, locks, or guarded doorways. A lock or guard belongs to both sides of the boundary. A Key can open a locked passage, the Thief can pick locks, and defeating a guard opens its passage.
- The generator places a Key on the reachable side of a lock and pairs a Werewolf encounter with a Silver Arrow in another reachable room. Ordinary loot and equipment vary by floor.
- Pixel Golems, Zombies, Dragons, and Vampires deal damage in ordinary combat. Werewolves pursue players after an encounter and resist ordinary attacks. Enemy Health and attack damage increase on later floors.
- For repeatable first-floor playtests, use `test`, `testwarrior`, `testcleric`, `testthief`, `testranger`, or `testwizard`. These reserved seeds exercise a fixed route and select the corresponding class. Later floors use procedural generation.

See the [dungeon generator](src/game/dungeon/generateDungeon.ts) and [balance table](src/game/config/gameparameters.js) for placement rules and current values.

## Classes and combat

| Class | Special | Support | Attack microgame |
| --- | --- | --- | --- |
| Warrior | Shield starts the Warrior at 15 Defense. | Vanguard retaliates for one turn. Charging also grants +5 Defense for that turn. | Multiswipe. Swipe from one endpoint of a straight bar to the other. |
| Cleric | Miracle prevents one otherwise fatal hit per floor if a Potion does not save the Cleric, restoring half maximum Health. | Aid grants +5 Defense for two turns. Charging also restores up to 10 Health. | Concentration. Tap when the filled circle aligns with the outline. |
| Thief | Pick Locks opens locked passages without requiring a Key. | Enrich can find an item or equipment. Charging raises the chance to 20%. If the slot is full, the reward lands in the room. | Timed Attack. Wait for the cue, then tap. |
| Ranger | Enhanced Focus makes microgame scoring more forgiving. | Raise Focus makes challenges easier for two turns. Charging strengthens the effect. | Multitap. Hit the targets as they relocate. |
| Wizard | Chain Lightning adds 3 base attack and deals half the damage inflicted on the primary target to other enemies in the room, rounded down. | Empower Attacks adds 5 base attack for two turns. Charging raises it to 10. | Rune Tracer. Trace the connected rune and earn credit for progress. |

An attack’s damage depends on its attack profile, microgame performance, and equipment. Defense reduces incoming damage, and well-timed blocking can reduce it further. Attack microgames can be turned off in settings to resolve attacks directly. Timed challenges use visible cues and account for human reaction time. A Silver Arrow attack bypasses the class challenge.

**Charge Up** spends Energy to modify the next eligible action. The standard cost is 10 Energy. Canceling the charge refunds the reservation. Charging can strengthen an attack or support skill, prepare a defensive counter, or make movement and loot pickup free of turn cost in single-player. Some equipment changes the Energy cost. See the [class catalog](src/game/config/game-classes.ts) and [combat rules](src/game/engine/combat.ts).

## Items and equipment

You can carry one item and one piece of equipment. A replacement leaves the previous object in the current room. Items are consumed when used. Equipment applies while carried and can be dropped from its details menu. **Pause Menu → Instructions** contains the full illustrated guide.

| Item | Effect |
| --- | --- |
| Stamina Meal | Restores 50% of maximum Energy when spending Energy would bring it to zero. |
| Health Potion | Restores 50% of maximum Health when damage would bring it to zero. |
| Key | Unlocks a locked passage when used to cross it. |
| Silver Arrow | Instantly defeats a Werewolf when you attack it. The catalog keeps the internal ID `silver-bullet`. |
| Clock | Adds 5 turns plus the current floor number when a limited run would exhaust its turn budget. |

In single-player, **Use Item Now** also lets you spend a Clock early or recover with a Potion or Meal when the matching resource is below its maximum. Using an item this way takes an action.

| Equipment | Effect while carried |
| --- | --- |
| Good Armor | Defense +5. |
| Good Weapon | Attack +10. |
| Heavy Armor | Attack −5 and Defense +10. |
| Heavy Weapon | Attack +30 and Defense −5. |
| Amulet | Charge Up costs 5 Energy. |
| Cursed Amulet | Charge Up costs 2 Energy and you take 1 damage per turn. On the floor it appears as an Amulet. |
| Spyglass | Reveals rooms adjacent to your current room on the dungeon map. |

## Multiplayer

- **Browser** uses room codes backed by an in-memory Next.js room service. Rooms are temporary and a server restart clears them. This setup supports local and single-process playtests.
- **Native** uses direct WebRTC on the same local network. The host copies an invitation to each guest, and the guest copies a reply back. Use an installed native build with WebRTC support. A Wi-Fi network with client isolation can prevent devices from connecting.

Each player has a separate position, class, Health, Energy, and inventory. The dungeon, doors, enemies, and loot are shared. Players submit actions for the same team turn, and the authoritative resolver processes them in roster order. That ordering also settles contested pickups. Some support actions can target another player in the same room.

Hard players have personal action countdowns. Normal and Hard players share the floor budget, while Easy allies can continue if it runs out. Fallen players become ghosts and can still move, attack, and support. All living players must gather at the stairs to descend, which revives fallen allies for the next floor. An active run depends on its room or host session. See the [multiplayer guide](src/multiplayer/README.md) for connection troubleshooting and the [team-turn resolver](src/game/engine/multiplayer-rules.ts) for game rules.

### How WebRTC works on Android

The Android APK includes `react-native-webrtc`. Each guest connects directly to the host phone over an ordered WebRTC data channel. No game server, signaling server, STUN server, or TURN relay is involved. Both devices use local network addresses and can play on the same Wi-Fi without internet access if the network lets devices reach each other.

The invitation is a WebRTC session offer bundled with connection candidates. The guest creates an answer with its own candidates, and the host applies the reply. Copy and paste the entire invitation and reply. Once the channel opens, it carries lobby readiness, player actions, and synchronized snapshots. The host resolves each team turn and sends the result to every guest. See the [native transport](src/multiplayer/connection.ts) and [native session controller](src/game/engine/run-game-multiplayer.ts).

- If the devices stay on **Connecting**, check that both are on the same Wi-Fi. Guest networks and some routers block device-to-device traffic. Use a network that allows local peers to connect.
- If the app reports an invalid or mismatched reply, copy the full text again and make sure the reply belongs to the active invitation.
- Keep the host app open during play. If the host disconnects, start a new lobby. An active session cannot transfer to another host or be resumed by reconnecting.
- Use the APK or a native development build for this test. Expo Go does not bundle the native WebRTC module. The browser room code uses a separate transport and cannot join a native invitation.

## Interface and settings

The room scene uses shared sprite atlases for heroes, enemies, gear, and dungeon tiles. The map distinguishes explored rooms, room contents, stairs, and doorway states. On short screens, the pause menu provides access to the map. The pause menu also keeps the instructions and attack and defense practice available during a run.

Settings include difficulty, seed, System/Light/Dark appearance, right- or left-handed controls, reduced motion, attack microgames, and native vibration. A fresh install starts on Easy with right-handed controls, System appearance, and microgames enabled. Browser settings use local storage and native settings use AsyncStorage. Active runs end when you quit or refresh.

The interface gives setup and game-over screens a prominent primary action and asks for confirmation before quitting a run. Gameplay gives comparable emphasis to actions that depend on the room or situation. Difficulty uses a short three-option selector, and contextual help explains settings where players choose them. [Apple’s game design guidance](https://developer.apple.com/design/human-interface-guidelines/designing-for-games) · [Material Design button guidance](https://m3.material.io/components/all-buttons)

### Original wireframe

![Original Dungeon Run wireframe](wireframe-project-1.png)

## Tests and development workflow

| Command | Coverage |
| --- | --- |
| `npm run lint` | Source linting. |
| `npm run typecheck` | TypeScript checks across the app and tests. |
| `npm run test:unit` | Jest coverage for rules, generation, state, and React Native components. |
| `npm run web:build` | Production Next.js build. |
| `npm run test:smoke` | Focused Playwright suite covering browser layout, sprites, room doors, maps, and pickup flows. |
| `npm run test:visual` | Production build, server-rendering smoke check, and the browser suite. |
| `npm run test:scenarios` | Production build and longer Playwright journeys, including multiplayer and viewport scenarios. |
| `npm run test:all` | Lint, type checks, Jest, production build, runtime checks, and both Playwright suites. |

Install Chromium with `npx playwright install chromium` if Playwright reports a missing browser. The [test guide](tests/README.md) and [CI workflow](.github/workflows/ci.yml) describe how these checks fit together.

For rule changes, start with tests for the generator or resolver and exercise the same rules through the app when the change affects player-visible behavior. Reserved seeds make layouts and classes repeatable. Browser tests can check actions through visible controls. For native multiplayer changes, exercise invitation exchange and synchronized turns on two devices with a WebRTC-capable build.
