# Contributing to OpenBeat Studio

Please open an issue for bugs or feature ideas. For an audio bug, include the browser, operating system, steps to reproduce, tempo and expected sound. Share a small original test project only if you are comfortable making all embedded audio public.

## Source layout

| File | Purpose |
| --- | --- |
| `src/song.js` | Song data, demo patterns, validation and clip operations |
| `src/audio.js` | Synthesis, scheduling, effects, mixing and WAV encoding |
| `src/cleanup.js`, `src/cleanup-worker.js` and `src/cleanup-panel.js` | Spectral noise estimation, late reflection reduction and clip preview |
| `src/automation.js` and `src/automation-view.js` | Track curves, validation, Web Audio scheduling and point editing |
| `src/live.js` and `src/live-dsp.js` | Headphone monitoring, recording routing and the pitch correction AudioWorklet |
| `src/separate.js` and `src/separate-worker.js` | Stem preview and import, local SCNet inference and progress |
| `src/performance.js` and `src/midi.js` | Keyboard, pads, Web MIDI, quantization and file conversion |
| `src/voice.js`, `src/voice-worker.js` and `src/tune-panel.js` | Pitch tracking, pitch shifting, time stretching and melody transcription |
| `src/mix.js` and `src/mix-panel.js` | Signal processing, mix balancing, EQ and mastering |
| `src/recording.js`, `src/edit.js`, `src/exports.js` and `src/loops.js` | Recording setup, clip envelopes, stem packaging and backing parts |
| `src/main.js` | Transport, editing, recording, undo and project storage |
| `src/view.js` and `src/style.css` | Timeline, waveform drawing, editors and layout |
| `scripts/package.mjs` and `scripts/worker.js` | Portable and installable builds |
| `desktop/main.cjs` | Windows app window, local file handling, session permissions and external links |
| `desktop/package.mjs`, `desktop/artwork.mjs` and `desktop/installer.nsh` | Electron packaging, Windows icons and per-user NSIS setup |
| `desktop/test-windows.mjs` | Extract the installer and exercise the packaged editor with fake inputs and an isolated profile |
| `test/` and `scripts/smoke.mjs` | Unit and browser checks |

Time in the song model is measured in sixteenth notes. The audio engine converts steps to seconds at the project BPM. Instrument clips hold a repeating pattern. Audio clips reference data embedded in the project.

## Pull requests

1. Fork the repository, create a branch and run `npm ci` with Node.js 24.
2. Keep each commit focused and add a regression test for bug fixes.
3. Run `npm test`, `npm run build`, `npm run test:browser`, `npm run test:live` and `npm run test:stems`. Browser tests use Chrome by default. Set `BROWSER_CHANNEL=msedge` to use installed Edge. Live tests generate a 430 Hz test signal. Stem tests run the bundled model offline on a synthetic mix and check WAV data and track insertion.
4. Explain the user-visible change and how you tested it. For layout changes include a screenshot using the demo song.

Do not commit private recordings, credentials, local settings or assets without redistribution rights. Contributions should be compatible with the project license.

## Windows installer

Build on a 64-bit Windows PC with Node.js 24. Keep the version in both package manifests and lockfiles in sync. The web editor does not require the desktop dependencies.

```sh
npm ci
npm --prefix desktop ci
npm run build:windows
npm run test:windows
```

The first Windows build downloads the pinned Electron runtime and NSIS tools. The installer is written to `desktop/release/OpenBeat-Studio-Setup.exe`. The test extracts the embedded application into a temporary directory under ignored `desktop/staging/`, checks its files against the unpacked build and launches it with simulated microphone input. It does not register the application, create shortcuts or uninstall software on the test PC. Test the complete setup, upgrade and removal flow on a disposable Windows account before broad distribution.

## Maintainer releases

The build verifies the SHA-256 of the [SCNet int8 model](https://huggingface.co/audiojs/scnet) in `public/`, bundles the matching ONNX WebAssembly runtime and includes the third-party notices. When updating these assets, review their licenses, checksums and browser tests together.

Push reviewed source commits to `main`. Update the roadmap and changelog when features ship. Build from the release source, run the browser and Windows checks, then create a versioned GitHub release at the matching commit. Attach `OpenBeat-Studio-Setup.exe` and `OpenBeat-Studio.html` with their SHA-256 checksums. Keep both filenames stable for the app and README links. Publish the contents of `dist/` to the root of the separate `gh-pages` branch, including `.nojekyll`. Verify the public app loads, plays, reopens offline and links to the tested installer.
