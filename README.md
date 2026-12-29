# Tarokka

[See this in action at tarokka.com!](https://tarokka.com)

This is randomized tarokka reading for your online Dungeons & Dragons game, implemented in TypeScript and React. Open the Dungeon Master's view with the button at the top right. Refresh the player view for a new reading.

The idea is that you can present the player view over your Google Meet or Zoom call while reading the auto-generated notes that are only visible to you, the Dungeon Master.

_**Warning:**_ _It goes without saying, but the data file and Dungeon Master's view contain ***massive spoilers*** for players. A warning modal is displayed before opening the Dungeon Master's view._

## Features

- Artwork from three decks:
    - The original AD&D Forbidden Lore deck
    - The fifth edition Gale Force Nine deck
    - A colorized version of the Gale Force Nine deck
- Cards are revealed with a 3D effect
- Any card can be removed from the deck entirely, to prevent awkward pacing issues with your campaign
- Each card can be locked, to guarantee that card will always be the one revealed
- All changes are saved by your browser

## What is tarokka?

Tarokka is the tarot equivalent in Barovia, the kingdom ruled by the immortal vampire Strahd from his home in Castle Ravenloft. It's a nerd thing. See the Dungeons & Dragons fifth edition adventure [_Curse of Strahd_](https://www.amazon.com/dp/0786965983/) for more information.

<img src="./assets/screenshot1.png" alt="Screenshot 1" width="300" height="409" /> <img src="./assets/screenshot2.png" alt="Screenshot 2" width="300" height="409" /> <img src="./assets/screenshot3.png" alt="Screenshot 3" width="300" height="409" />

## Development

You need [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io). Run `pnpm install` first, and then:

| Command          | Description                                                                            |
| ---------------- | -------------------------------------------------------------------------------------- |
| `pnpm start`     | Runs the app in development mode.                                                      |
| `pnpm test`      | Runs the tests.                                                                        |
| `pnpm test:e2e`  | Tests the finished site in Chromium, Firefox, and WebKit. See below for the first run. |
| `pnpm typecheck` | Checks the types.                                                                      |
| `pnpm lint`      | Checks the code style. `pnpm format` fixes the formatting.                             |
| `pnpm build`     | Builds the site in the `build` folder.                                                 |
| `pnpm preview`   | Runs the site from the `build` folder, and answers like the live site does.            |

Before you run the browser tests for the first time, run `pnpm exec playwright install`.

The cards and everything the Dungeon Master reads aloud are in [`src/data.json`](src/data.json). The artwork is in [`src/assets/cards`](src/assets/cards), with one folder for each deck. The build converts it to WebP.

## Releases

Every push to `main` runs all the checks, and then releases the site to tarokka.com. If a check fails, the live site stays as it is. To go back to an earlier version, open the Release workflow on the Actions page, choose "Run workflow", and give the full ID of that commit.

The site is a private S3 bucket behind CloudFront, and [`infra`](infra) describes all of it for [OpenTofu](https://opentofu.org). These commands are only useful for me to manage tarokka.com:

| Command           | Description                                                                        |
| ----------------- | ---------------------------------------------------------------------------------- |
| `pnpm prod setup` | Sets up the hosting and the releases, and releases the site. It is safe to repeat. |
| `pnpm prod plan`  | Shows changes to the hosting.                                                      |
| `pnpm prod apply` | Shows changes to the hosting, and then makes them.                                 |

## Credits

Thanks to [@pvrs12](https://github.com/pvrs12/tarokka) for the initial version of the data file and [Nefermais](https://www.reddit.com/user/Nefermais) for the colorized Gale Force Nine deck!
