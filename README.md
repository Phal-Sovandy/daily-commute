# ផ្លូវទៅឋានសួគ៌ក្រោមមេឃ · Daily Commute

A 3D driving game in the browser about getting to class at the Cambodia Academy of Digital Technology (CADT), Phnom Penh.

Created by [Phal Sovandy](https://github.com/Phal-Sovandy) with Claude, out of boredom.

![The main menu](docs/images/menu.jpg)

| On National Road 6                                 | On campus                                  | In front of IDG                                  |
| -------------------------------------------------- | ------------------------------------------ | ------------------------------------------------ |
| ![Riding on National Road 6](docs/images/road.jpg) | ![The CADT campus](docs/images/campus.jpg) | ![The road in front of IDG](docs/images/idg.jpg) |

**[Play it now](https://daily-commute-two.vercel.app)** in a browser with WebGL 2.

## Play it on your computer

You need [Node.js](https://nodejs.org) 20 or newer, a browser with WebGL 2, and an internet connection (three.js and the fonts load from a CDN).

```bash
npm start
```

Open <http://localhost:5173>. There are no packages to install and no build step. Opening `index.html` straight from the disk does not work, because browsers block JavaScript modules there.

## How to ride

| Key                           | Action               |
| ----------------------------- | -------------------- |
| <kbd>←</kbd> <kbd>→</kbd>     | Steer                |
| <kbd>↑</kbd> <kbd>↓</kbd>     | Accelerate, brake    |
| <kbd>Space</kbd>              | Handbrake slide      |
| <kbd>E</kbd>                  | Wheelie              |
| <kbd>C</kbd> / <kbd>H</kbd>   | Camera / horn        |
| <kbd>R</kbd> / <kbd>Esc</kbd> | Back to road / pause |

On a phone, use the buttons on the screen. Park behind the Innovation Center as fast as you can. Three crashes and you miss class. Close passes and wheelies win back seconds; red lights and speeding can bring the police.

## What is in the box

- Four starting points, from the Kilometre 6 bridge to a short ride from Prek Leap
- Five vehicles: Road's Emperor, Ah Poy, Clang 125, Ah Kok 110 and ScoppyDoo 110
- Traffic, working signals, police, a ragdoll, and result cards to save and share
- A campus to explore, with a canteen, a volleyball game and very rude players
- Buildings, vehicles, people, plants, signs and textures all made by code

## Project structure

```text
index.html            The page: menu, HUD, dialogs
styles/main.css       All styling
src/
  main.js             Start-up, game flow, camera, navigation, settings
  core/               layout.js (the map coordinates) and kit.js (shared helpers)
  render/             Sky and light, post-processing, surface detail
  game/               Driving, traffic, police, rider, ragdoll, result cards
  vehicles/           Player vehicles and city traffic
  world/ground.js     Roads, markings, lawns, water
  world/campus/       Campus buildings, trees, students, parking, volleyball
  world/road/         National Road 6, the bridge, shops, signs, planting
assets/img/           Menu pictures, taken from the game itself
tools/                Local server, checks, tests, camera
docs/                 Architecture guide and screenshots
.claude/skills/       Step-by-step skills for coding agents
AGENTS.md             The rules every coding agent should read first
```

## What is next: help wanted

These are ideas, not promises. Pick one from here or from the [issues](https://github.com/Phal-Sovandy/daily-commute/issues), or bring your own. Items marked 🌱 are good first contributions. For anything big, open an issue first.

**Vehicles**

- [ ] More detail on the five player vehicles: lights, dashboards, working mirrors
- [ ] More variety and detail in the city traffic
- [ ] New vehicles to ride, such as a bicycle, a remork or an electric scooter
- [ ] 🌱 A choice of paint colours for each vehicle

**Routes and places**

- [ ] The OCIC route: today only the last short stretch of OCIC Boulevard before the Chroy Changvar roundabout is there
- [ ] More ways to school, from other parts of Phnom Penh
- [ ] Side roads you can ride into: today they can be seen, but they lead out of the map
- [ ] 🌱 Corrections from people who ride here: shops, signs, trees and colours that do not match the real road

**Graphics and detail**

- [ ] Night riding, with working street lamps, headlights and lit shops
- [ ] Falling rain and wet-season flooding (the "After rain" setting already has wet roads and puddles)
- [ ] More natural people: faces, clothes, walking and sitting
- [ ] Richer buildings, plants, road surfaces and river water
- [ ] 🌱 More small street details, such as potholes and street dogs (stalls, bins and cables are already there)

**Gameplay**

- [ ] Smarter traffic that changes lanes, gives way and pulls over
- [ ] People walking along and crossing the road (`makePedestrians` in `src/vehicles/fleet.js` makes walking figures, but the game does not use them yet)
- [ ] New modes, such as a class bell to beat (now the clock only counts up), a delivery job or the ride home
- [ ] An online leaderboard of the fastest rides for each starting point and vehicle (best times are only saved in your own browser now, so this needs a small server)
- [ ] Gamepad support, and tilt steering on phones

**Sound**

- [ ] A more convincing engine for each vehicle
- [ ] Street, market, river and campus sounds, all synthesised in code

**Speed, language and access**

- [ ] Higher frame rates on older laptops and phones, and faster loading
- [ ] A full Khmer version of the menus and directions (now they are mostly in English)
- [ ] Keys you can change, and options for larger text and less camera movement
- [ ] 🌱 Bug reports from different phones and browsers

Everything must still be made by code, with no downloaded models, photos or sounds and no real brands.

## Contributing

Yes please. Read [CONTRIBUTING.md](CONTRIBUTING.md), then [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). If you work with a coding agent, it should start with [AGENTS.md](AGENTS.md).

## Put it online

The live game is on Vercel, which publishes `main`. [vercel.json](vercel.json) copies only the files the game needs. To host your own copy, import your fork in Vercel; no settings are needed.

GitHub Pages works too: in the repository settings, open **Pages** and set the source to **GitHub Actions**, then run the "Pages" workflow from the **Actions** tab.

## Credits and licence

The code is under the [MIT licence](LICENSE). Road data is © OpenStreetMap contributors. See [CREDITS.md](CREDITS.md).
