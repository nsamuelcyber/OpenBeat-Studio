# Contributing to OpenBeat Studio

Please open an issue for bugs or feature ideas. For an audio bug, include the browser, operating system, steps to reproduce, tempo and expected sound. Share a small original test project only if you are comfortable making all embedded audio public.

## Source layout

| File | Purpose |
| --- | --- |
| `src/song.js` | Song data, demo patterns, validation and clip operations |
| `src/audio.js` | Synthesis, scheduling, effects, mixing and WAV encoding |
| `src/voice.js`, `src/voice-worker.js` and `src/tune-panel.js` | Pitch tracking, pitch shifting, time stretching and melody transcription |
| `src/mix.js` and `src/mix-panel.js` | Signal processing, mix balancing, EQ and mastering |
| `src/recording.js`, `src/edit.js`, `src/exports.js` and `src/loops.js` | Recording setup, clip envelopes, stem packaging and backing parts |
| `src/main.js` | Transport, editing, recording, undo and project storage |
| `src/view.js` and `src/style.css` | Timeline, waveform drawing, editors and layout |
| `scripts/package.mjs` and `scripts/worker.js` | Portable and installable builds |
| `test/` and `scripts/smoke.mjs` | Unit and browser checks |

Time in the song model is measured in sixteenth notes. The audio engine converts steps to seconds at the project BPM. Instrument clips hold a repeating pattern. Audio clips reference data embedded in the project.

## Pull requests

1. Fork the repository, create a branch and run `npm ci` with Node.js 24.
2. Keep each commit focused and add a regression test for bug fixes.
3. Run `npm test`, `npm run build` and `npm run test:browser`. The last command uses Chrome by default. Set `BROWSER_CHANNEL=msedge` to use installed Edge.
4. Explain the user-visible change and how you tested it. For layout changes include a screenshot using the demo song.

Do not commit private recordings, credentials, local settings or assets without redistribution rights. Contributions should be compatible with the project license.

## Maintainer releases

Push reviewed source commits to `main`. Update the roadmap and changelog when features ship. Build from the release commit, run the browser checks and publish the contents of `dist/` to the root of the `gh-pages` branch, including `.nojekyll`. Keep that branch separate from the source. Verify the public app loads, plays and reopens offline. Create a versioned GitHub release at the matching source commit with `OpenBeat-Studio.html` attached. Use the same asset filename so the README download link stays valid.
