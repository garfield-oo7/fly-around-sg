# Fly Around SG

Walk from the waterfront into Chinatown, fly over Changi, or land on the Marina Bay Sands SkyPark at sunset. Fly Around SG is a 3D browser game built with TypeScript, Three.js and WebGL. It follows Singapore time, and you can change the hour or share a link to the view.

[Play in your browser](https://flyaroundsg.vercel.app/) · [How the map works](docs/island-data.md) · [Sources and licences](DATA_LICENSES.md)

![In-game view of the Singapore skyline across Marina Bay](public/share.jpg)

*Map © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Contains information from LTA, HDB and URA under the [Singapore Open Data Licence](https://data.gov.sg/open-data-licence). [Full credits](public/credits.html).*

## Run locally

Use Node.js 22.18 or newer and a browser with WebGL 2 and hardware acceleration. The playable map, textures and hand-built landmarks are included. No API key, database server or map download is required after cloning.

```sh
git clone https://github.com/garfield-oo7/fly-around-sg.git
cd fly-around-sg
npm ci
npm run dev
```

Open [localhost:4180](http://localhost:4180/). Try [Chinatown at night](http://localhost:4180/?place=chinatown&time=night) or [Marina Bay at sunset](http://localhost:4180/?place=marina-bay&time=sunset&fly=150). On a phone, tap **Continue anyway** if the memory warning appears.

For the production build, stop the development server and run these commands.

```sh
npm run build
npm run serve
```

The server listens on localhost. To try a phone on your own trusted Wi-Fi, run `LAN=1 npm run serve` and open the network URL it prints. A shared LAN server is reachable by other devices on that network. Some browser features, including clipboard access, can require HTTPS.

## Controls

| Action | Keyboard and mouse | Phone |
| --- | --- | --- |
| Look around | Drag | Drag the scene |
| Move | W A S D | Left joystick |
| Run or boost | Hold Shift | Hold Run or Boost |
| Jump on foot | Space | Jump |
| Take off or land | F | Fly or Walk |
| Climb or descend in flight | E or Q | Right wheel or its arrows |
| Places | 1–9 | Menu → Places |
| Time of day | Shift + 1–8, T to cycle, 0 for live time | Menu → Time |
| Share this view | L | Menu → Share |
| Instructions | H, then Esc to close | Menu → Help |

On a phone, pushing the joystick up moves forward. **Stay level** keeps your altitude while you look around. **Follow gaze** lets you climb or descend by looking up or down. Tap the minimap for nearby streets and the island map.

## Nature walks

Search for a park or trail by name to start at its trailhead, facing along the path. The game offers 322 walks, from the Rail Corridor and the MacRitchie boardwalks to Chek Jawa on Pulau Ubin, and leaves out routes that are closed or have unclear access. An automated test walked each one from end to end on a laptop and an emulated phone.

Most path heights are estimates, and closures change. Check park notices before a real visit.

## How the game works

The island is divided into 3,621 tiles, each 512 metres across. Nearby streets load in detail. The distant skyline uses simpler geometry, and a worker builds the next set of tiles as you move. Phone and laptop layouts share the same world. A phone can load the terrain beneath a distant landmark without building every street around it first.

| To change | Start here |
| --- | --- |
| Movement, collision and camera | [src/core](src/core) |
| Search, places and walks | [src/core/destinations](src/core/destinations) |
| Streaming, terrain and roads | [src/island](src/island) |
| Buildings, street furniture and signs | [src/kit](src/kit) |
| Hand-built districts and individual landmarks | [src/areas](src/areas), [src/landmarks](src/landmarks) |
| Joystick, flight controls, minimap and menu | [src/ui/phone](src/ui/phone) |
| Production map chunks and cache keys | [vite.config.ts](vite.config.ts) |
| Processed map and offline tools | [public/island](public/island), [scripts/island](scripts/island) |

The [map guide](docs/island-data.md) explains the coordinates, layer export and optional source pipeline. Expect approximations in building heights, interiors, traffic and vegetation. This game is unsuitable for navigation.

## Test a change

```sh
npm test
```

This runs the TypeScript check, production build, comparisons of the map chunks, a round trip through every map tile and geometry tests for terrain and bridges. To export the five map layers for inspection, run `npm run map:layers`.

For the optional browser checks, install the Playwright browsers, keep `npm run serve` running and use a second terminal. Run one check at a time.

```sh
npx playwright install chromium webkit
node scripts/check/phone.mjs both webkit
node scripts/check/phone.mjs both chromium
node scripts/check/flicker.mjs --mode laptop --engine chromium --out tmp/laptop
node scripts/check/flicker.mjs --mode iphone --engine webkit --out tmp/phone
```

The phone checks emulate touch devices. Check a real phone too when changing the controls or memory budget. The flicker script records measurements in `suite.json`. Review blank frames, shadow shifts, sun spikes, water jumps and browser errors in that file.

## Hosting and optional services

Serve `dist/` from the site root. The [included Node server](server/index.mjs) handles versioned map URLs, cache headers and the optional WebSocket endpoint. If you use another host, mirror the `/v/<mark>/…` rewrites and cache rules in the generated `dist/vercel.json`. A static host can serve the single-player game without the socket.

The optional Google Photorealistic 3D Tiles viewer is disabled by default. To try it, [enable the Map Tiles API](https://developers.google.com/maps/documentation/tile/get-api-key) in your own Google Cloud project, [restrict a browser key](https://developers.google.com/maps/api-security-best-practices) to that API and your allowed origins, and set `VITE_GOOGLE_3D_KEY` in a local `.env.local`. Restart the dev server and press G. Browser keys are visible to clients. Keep private credentials out of the build, check [usage and billing](https://developers.google.com/maps/documentation/tile/usage-and-billing) and set a quota. The normal game uses the included Singapore map.

## Contributing

For a map issue, share a view link, the steps to reproduce it and what you expected. Include the browser, device, orientation and time of day. For a change to a bridge or walkway, check both directions and the route underneath. For a rendering change, compare the same view before and after.

## Licence

The original game code is [MIT-licensed](LICENSE). Keep the copyright and permission notice when reusing it. Map databases, fonts, textures, images and dependencies have separate terms. Read [DATA_LICENSES.md](DATA_LICENSES.md) and [the notices](public/notices.txt) before redistributing those materials.
