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
| `src/sharing.js`, `src/share-client.js` and `server/` | Optional room UI, requests, version storage, listening pages and moderation |
| `src/main.js` | Transport, editing, recording, undo and project storage |
| `src/view.js` and `src/style.css` | Timeline, waveform drawing, editors and layout |
| `scripts/package.mjs` and `scripts/worker.js` | Portable and installable builds |
| `desktop/main.cjs` | Windows app window, local file handling, session permissions and external links |
| `desktop/package.mjs`, `desktop/artwork.mjs` and `desktop/installer.nsh` | Electron packaging, Windows icons and per-user NSIS setup |
| `desktop/test-windows.mjs` | Extract the installer and exercise the packaged editor with fake inputs and an isolated profile |
| `test/` and `scripts/smoke.mjs` | Unit and browser checks |

Time in the song model is measured in sixteenth notes. Use the clock in `src/timing.js` to convert steps and seconds across the tempo map. Replace the tempo array on edit. Audio source offsets use the starting BPM so split clips retain their source positions. Instrument clips hold a repeating pattern. Audio clips reference data embedded in the project.

## Pull requests

1. Fork the repository, create a branch and run `npm ci` with Node.js 24.
2. Keep each commit focused and add a regression test for bug fixes.
3. Run `npm test`, `npm run build`, `npm run test:browser`, `npm run test:live` and `npm run test:stems`. Browser tests use Chrome by default. Set `BROWSER_CHANNEL=msedge` to use installed Edge. Live tests generate a 430 Hz test signal. Stem tests run the bundled model offline on a synthetic mix and check WAV data and track insertion.
4. Explain the user-visible change and how you tested it. For layout changes include a screenshot using the demo song.

Do not commit private recordings, credentials, local settings or assets without redistribution rights. Contributions should be compatible with the project license.

For sharing changes, run `npm run test:share` after the build. The browser test opens two isolated clients against a temporary loopback server. Use demo projects only. Run `npm run package:share` for the self-host ZIP. Keep its explicit file list free of databases, keys and project files.

For signal processing changes, run `npm run test:mix` after building. It compares WAV output with enabled and bypassed effects in the offline portable app. The optional [audio quality checks](docs/AUDIO-TESTS.md) use FFmpeg and test fixtures stored outside version control.

## Windows installer

Build on a 64-bit Windows PC with Node.js 24. Keep the version in both package manifests and lockfiles in sync. The web editor does not require the desktop dependencies.

```sh
npm ci
npm --prefix desktop ci
npm run build:windows
npm run test:windows
```

The first Windows build downloads the pinned Electron runtime and NSIS tools. The installer is written to `desktop/release/OpenBeat-Studio-Setup.exe`. The test extracts the embedded application into a temporary directory under ignored `desktop/staging/`, checks its files against the unpacked build and launches it with simulated microphone input. It does not register the application, create shortcuts or uninstall software on the test PC. Test the complete setup, upgrade and removal flow on a disposable Windows account before broad distribution.

## SignPath for Windows

The [Windows installer workflow](https://github.com/nsamuelcyber/OpenBeat-Studio/actions/workflows/windows-release.yml) only runs manually on `main` in the upstream repository. Leave signing unchecked for an unsigned test build. A successful test does not grant signing access or change the public release.

After Foundation approval, follow the [code signing policy](docs/SIGNING.md) and the [SignPath GitHub instructions](https://docs.signpath.io/trusted-build-systems/github).

1. Enable MFA, connect the upstream repository to SignPath, restrict builds to the reviewed workflow on main and configure a release policy requiring manual approval. Import [the installer configuration](desktop/signpath.xml) for the GitHub artifact ZIP. Keep its required `version` parameter in sync with the installer metadata.
2. In GitHub Actions settings, add repository variables `SIGNPATH_ORGANIZATION_ID`, `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG` and `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG`. Store the submitter-only token as the Actions secret `SIGNPATH_API_TOKEN`. Never post it in a commit, issue or build log.
3. Run the workflow with signing checked. Verify the source revision, version, tests and artifact in SignPath before approving. The workflow waits up to an hour for signing and verifies a valid timestamped SignPath Foundation signature. A failed check blocks the signed artifact.
4. Download and extract `signed-installer`. At the matching source revision, run `./desktop/verify-installer.ps1 -Directory <extracted-folder>` on Windows. Confirm the SHA-256 matches the workflow log. Test installation, upgrade and removal in a clean Windows environment. Publish that exact installer with its final checksum, signed status, [Code signing policy](docs/SIGNING.md) and [Privacy policy](docs/PRIVACY.md). Update unsigned notices only when the signed download is live.

## Maintainer releases

The build verifies the SHA-256 of the [SCNet int8 model](https://huggingface.co/audiojs/scnet) in `public/`, bundles the matching ONNX WebAssembly runtime and includes the third-party notices. When updating these assets, review their licenses, checksums and browser tests together.

Push reviewed source commits to `main`. Update the roadmap and changelog when features ship. Build from the release source, run the browser and Windows checks, then create a versioned GitHub release at the matching commit. Attach `OpenBeat-Studio-Setup.exe`, `OpenBeat-Studio.html` and `test-results/OpenBeat-Share-Server.zip` with their SHA-256 checksums. Keep both filenames stable for the app and README links. Publish the contents of `dist/` to the root of the separate `gh-pages` branch, including `.nojekyll`. Verify the public app loads, plays, reopens offline and links to the tested installer.
