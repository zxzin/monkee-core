# Contributing to Monkee Core

A good first contribution is a small gesture or a reproducible interaction bug. Try the change at chat-avatar size and at full size in the studio. Include a short recording or two representative frames for a visual change.

| To change | Start here |
| --- | --- |
| Eye shape or blink | [src/eyes.ts](src/eyes.ts) |
| State, gesture or timing | [src/motion.ts](src/motion.ts) |
| Base silhouette and hats | [src/base/avatar.ts](src/base/avatar.ts) |
| Pointer tracking | [src/base/performer.ts](src/base/performer.ts) |
| Tail, grip or spring | [src/base/tail.ts](src/base/tail.ts), [src/tail-spring.ts](src/tail-spring.ts) |
| Mustache, megaphone or sound lines | [src/props.ts](src/props.ts), [src/voice.ts](src/voice.ts) |
| Browser API or events | [src/character.ts](src/character.ts), [src/monkee.d.ts](src/monkee.d.ts) |
| Playground and translations | [studio.html](studio.html), [studio.js](studio.js), [studio.css](studio.css) |

Use the [build and test commands](README.md#build-and-contribute). Keep the downloadable component self-contained and check that a gesture can be interrupted, that reduced motion has a stable pose and that the eyes stay clear of props.

Send the source change, a focused test and the rebuilt `index.html` and `dist/` files together. Keep screenshots and test reports out of the source tree. Please use original artwork and examples without personal information. Issues and pull requests are welcome in English or Chinese.

Before tagging a release, run `npm ci` followed by `npm run check:dist` from a clean checkout. This rebuilds the studio, script and types and compares them with the committed files. Publish only when they match.
