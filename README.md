# Brush & Blade

An eight-character fighting game with original image-generated knights inspired by Klimt, Hokusai, Van Gogh, Mondrian, Rothko, Georgia O’Keeffe, Matisse, and Kandinsky.

**[Play in your browser](https://brush-and-blade.netlify.app)** · [MIT license](LICENSE)

![Klimt, Hokusai, Van Gogh, and O’Keeffe](media/Artist-Knights-preview.png)

[First four knights: GIF](media/Artist-Knights.gif) · [MP4](media/Artist-Knights.mp4)
[Rothko, Mondrian, Matisse, and Kandinsky: GIF](media/Artist-Knights-II.gif) · [MP4](media/Artist-Knights-II.mp4)

## Play

Choose your knight, choose an opponent, and enter the arena. Solo duel has an AI opponent; Gallery run takes you through the other seven knights; Local duel supports two players on one keyboard, or one on the keyboard and one on a phone; Watch AI runs a computer-controlled match. Win two rounds to win a match. Easy, Standard, and Hard change the opponent’s defensive decisions and pace.

Player one: A/D move, J light, K heavy, L special, S guard, Space dodge. Player two: arrows move, Down guard, 1/2/3 attacks, 0 dodge. Escape pauses. Touch controls are available on small screens. A direction plus dodge chooses the dodge direction; without a direction you dodge forward.

To play from a phone, choose Local duel and press **P2 phone**. Player two scans the code and gets a controller in the phone’s browser. The D-pad moves, and Down guards; hold a down diagonal and press Dodge to leave guard in that direction. Light, Heavy, Special, and Dodge have their own keys, and START pauses. The phone also chooses player two’s knight, resumes, and asks for another duel. Player two’s keyboard keys keep working throughout.

## Combat

Every attack has a wind-up, active period, and recovery. The smaller bars below health show stamina and guard. Attacks and dodges spend stamina; moving or resting restores it. Holding guard drains stamina and incoming attacks weaken guard. A freshly raised guard can parry a hit. A broken guard briefly stuns its owner. Heavy swings from Rothko and Van Gogh resist interruption after their earliest wind-up but still take damage. Dodges briefly avoid hits. Short input buffering catches quick attack taps.

Special attacks cost 60 meter. You start with one ready. Landing hits and defending refill the meter.

| Knight | Special | Counterplay |
|---|---|---|
| Klimt | Mosaic rush — a shield charge with flying gold tiles | Guard can break; dodge and punish recovery |
| Hokusai | Great wave — a curling traveling wave | Block or time a dodge through the crest |
| Van Gogh | Sunflower wheel — a wide starry sweep | Wait out its slow recovery |
| Mondrian | Red line — a fast straight dash slash | Guard its approach, then respond |
| Rothko | Colorfield — a delayed, lingering rectangular field | Leave the marked space before it settles |
| O’Keeffe | Desert bloom — a briefly evasive lunge with petals | Keep range and punish recovery |
| Matisse | Cutout flurry — a leaping crossed-blade cut | Use reach to keep the dancer outside |
| Kandinsky | Composition — orbiting circles that return | Account for both the outward and return passes |

## Run locally

With Node.js 22 or newer installed:

```sh
git clone https://github.com/emollick/brush-and-blade.git
cd brush-and-blade
npm start
```

Open http://127.0.0.1:5198. Run `npm test` for the combat, animation, and phone tests. Run `npm run build` to collect only the public game files into `dist`. The app has no runtime library dependencies, remote font requests, accounts, or server-side game logic. Only the optional phone controls use an outside service, and only after a player agrees. On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm`.

To deploy your own copy on Netlify, import the repository: `netlify.toml` sets the build command and `dist` publish directory. No API keys are required by the game.

## Phone controls

The P2 phone uses the [Controller+ SDK](https://github.com/controller-plus/sdk) and its pairing service, controller.plus. The page contacts neither until a player presses **Connect with controller.plus**. It then imports the SDK’s current hosted code, which can change without a change here. For a direct link between phone and page, the browser may also ask a STUN server that the service names. To pin the code, add a copy of the SDK’s `src` folder and license, have `build.cjs` copy them and `server.cjs` send `.mjs` files as `text/javascript`, then point `SDK_URL` in `assets/phone-player.js` at the copy and adjust the note in the phone dialog. Pairing and the phone’s own page still come from controller.plus. If you add a Content-Security-Policy, allow `https://controller.plus` for scripts, `https://controller.plus` and `wss://controller.plus` for connections, and `data:` for images.

## Assets

There are 128 generated poses across eight source sheets. The source PNGs stay unchanged; WebP copies are lossless. The renderer removes border-connected backdrop pixels and masks reviewed neighboring-cell fragments, preserving detached blade and tassel details. `assets/sprite-layout.js` shares corrected crops and foot anchors between the game and animation exporter. `assets/fighter-motion.js` adds eased visual movement using the existing combat timing. The gallery background also came from built-in image generation. Artist-specific effects are drawn by the game renderer and can move beyond pixel art. Original prompts are in [tools/generation-prompts.json](tools/generation-prompts.json).

## Export animations

Optional media tools use Canvas, Sharp, and FFmpeg. Their dependencies are separate from the game:

```sh
npm ci --prefix tools/media-runtime
node tools/smooth-sprites.cjs --social-only
node tools/smooth-sprites.cjs --social-only --second-quartet
```

Outputs appear in `share/smooth`: square GIFs and MP4 videos, 800×800, 25 fps, eight-second loops. Omit `--social-only` to also render all eight individual knight GIFs. The source frames stay crisp and opaque while movement and effects animate continuously.

`node tools/review-game-sprites.cjs` renders contact sheets for checking all 128 game crops. `node tools/prepare.cjs` rebuilds lossless WebPs and base crop metadata from the original PNGs; reviewed corrections remain in `assets/sprite-layout.js`.

## License

The project's original code, documentation, generated artwork, and included animations are released under the [MIT license](LICENSE). The historical artists inspire the fictional knights; this project is not affiliated with their estates or museums. Optional third-party media tools retain their own licenses.

## Validation

The combat test suite covers range, single-hit resolution, meter and stamina costs, guard, parry, guard break, dodge, interruption, wave travel, field lifetime, returning circles, movement, rounds, timeouts, and seeded AI completion. The final balance pass ran 1,792 standard-AI matches across every pairing and both sides. Overall roster win rates ranged from 41% to 56%; all matches completed. This measures the supplied AI’s performance, not human tournament balance. Hokusai has a difficult matchup against O’Keeffe.

Rendered browser checks covered the roster, player special damage, knockout/result screens, both players’ attack inputs, pause/resume, gallery-run initialization, and a 390×844 phone layout. Physical phone performance and human multiplayer feedback have not been verified.
