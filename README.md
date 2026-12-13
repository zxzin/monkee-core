<div align="center">
  <h1>Monkee Core</h1>
  <p>An expressive SVG character for AI interfaces, in one HTML tag.</p>
  <p><a href="https://zxzin.github.io/monkee-core/?lang=en"><b>Play with Monkee</b></a> · <a href="README.zh-CN.md">简体中文</a> · <a href="https://github.com/zxzin/monkee-core/releases/latest/download/monkee.js">Download monkee.js</a></p>
  <a href="https://zxzin.github.io/monkee-core/?lang=en#director"><img src="director.gif" width="400" alt="Monkee puts on a curled banana mustache, lifts a banana megaphone with its tail, then smiles."></a>
  <p><a href="https://zxzin.github.io/monkee-core/media/monkee-core.mp4"><b>Watch the 26-second demo</b></a> · Drag the tail, try 12 expressions and watch a progress badge turn into a check mark. <small>Chinese captions · MP4</small></p>
</div>

Monkee follows your cursor, leans in when you linger and picks up a banana megaphone when you have a point to make. Connect it to your assistant's events or let it hold a progress badge while a task runs.

The Web Component renders SVG in a shadow root. It runs offline with **zero runtime dependencies**. Your app handles the model and audio. Monkee handles movement.

## Try it in two lines

Save [monkee.js](https://github.com/zxzin/monkee-core/releases/latest/download/monkee.js) next to your HTML file, then paste this into the page.

```html
<script src="./monkee.js"></script>
<monkee-character id="monkee" size="180" state="listening"></monkee-character>
```

Hold Monkee's forehead to get a smile. Tap an ear to wink. Drag the curled tip of the tail and let go. With keyboard focus, press Enter to wave or Space to jump.

For a custom look, pick a color and a hat in the [studio](https://zxzin.github.io/monkee-core/?lang=en), then choose **Embed**. The [offline studio](https://github.com/zxzin/monkee-core/releases/latest/download/index.html) contains the same component and works without a build step.

## Connect your assistant

Set `state` for an activity that lasts. Call `play()` for a gesture that returns to the current activity. These functions can run from your app's own event handlers.

```js
const monkee = document.querySelector('#monkee');

function onRequest() {
  monkee.state = 'thinking';
}

function onSpeechStart() {
  monkee.mustache = true;
  monkee.state = 'speaking';
}

function onKeyPoint() {
  monkee.play('emphasize'); // The tail raises the megaphone for one beat.
}

function onComplete() {
  monkee.mustache = false;
  monkee.state = 'success';
  monkee.play('jump');
}
```

In [director mode](https://zxzin.github.io/monkee-core/?lang=en#director), the mustache curls move with speech and the sound lines open with volume. The built-in rhythm is silent. To sync your own audio, call `setLevel(0…1)` and `setPitch(−1…1)` during playback. Passing `null` to either method restores its simulated input. The component never requests microphone access.

## Put real HTML on the tail

```html
<monkee-character size="160" state="working" passive>
  <span slot="tail" style="background:#ffd358;color:#111;padding:4px 10px;border-radius:16px">65%</span>
</monkee-character>
```

Update the span's text as work progresses. The badge stays upright and takes priority over the megaphone. Use a short label and leave room for the tail to swing. See the [working example](https://zxzin.github.io/monkee-core/example.html?lang=en) or [its source](example.html).

## Reference

| Control | Values |
| --- | --- |
| `state` | `idle`, `listening`, `thinking`, `speaking`, `working`, `success`, `error`, `sleeping` |
| `expression` | `auto` lets Monkee choose. Override with `neutral`, `smile`, `wink`, `suspect`, `focus`, `surprise`, `squeeze`, `love`, `star`, `sad`, `sleep` or `dizzy` |
| `play(name, side)` | `emphasize`, `wink`, `wave`, `jump`, `nod`, `pet`, `tap`, `ear`, `wake`, `tug`, `hat` or `dizzy`. Side is −1 or 1. Use `stopAction()` to interrupt |
| `color` and `hat` | Six-digit hex color. Choose `none`, `cap`, `beret`, `beanie`, `bucket` or `fedora` |
| `mustache` and `megaphone` | Independent boolean attributes and properties. Both start off |
| `size` | Width in CSS pixels, default 180. CSS can set `width` or `--monkee-size` |
| `temperament` | `curious`, `careful` or `playful` changes how Monkee approaches and recoils |
| `follow` | `local`, `page` or `none`. Use `lookAt(x, y)` with viewport coordinates and `lookAt(null)` to release |
| `static` and `passive` | `static` shows a still pose. `passive` keeps animation and lets the host handle interaction |
| `speed` and `seed` | Attributes for playback speed (0.2 to 2) and repeatable timing |
| `pause()` and `resume()` | Freeze and resume an instance. The `paused` attribute also works |
| Events | `monkee-change` reports `detail.state`. `monkee-react` reports `detail.type`, `detail.side` and `detail.state` |

Load the browser script once per page. Each character has its own state. Visible instances share a frame clock and respect reduced motion. For TypeScript, include [monkee.d.ts](dist/monkee.d.ts) in your project.

## Build and contribute

Use Node.js 22.18 or later. Run the following from the repository root.

```sh
npm ci
npm run build
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

Edit the files in `src/` or the `studio.*` templates, then rebuild `dist/` and `index.html`. [Contributing](CONTRIBUTING.md) maps gestures, eyes and props to their source files. If you've given Monkee a job, [show us where it lives](https://github.com/zxzin/monkee-core/issues/new).

## Credits and license

Created by [zxzin](https://github.com/zxzin). Monkee grew out of the Monkee Club character. Grok Bot and [blessonism’s animation study](https://github.com/blessonism/grok-icon-study) inspired the exploration of state transitions and springs. Monkee draws its own geometry and expressions.

The software is available under the [MIT License](LICENSE). You can embed Monkee in personal and commercial apps. See [character and brand use](BRAND.md) for artwork, attribution and merchandising.
