# OpenBeat Studio roadmap

[Try the current release](https://nsamuelcyber.github.io/OpenBeat-Studio/) · [View commits](https://github.com/nsamuelcyber/OpenBeat-Studio/commits/main/) · [Suggest an improvement](https://github.com/nsamuelcyber/OpenBeat-Studio/issues)

## 0.1.0 — Local music studio

- [x] Arrange, split, duplicate, trim and move clips
- [x] Record from a microphone and import audio
- [x] Program drum patterns, bass, piano, lead and pad parts
- [x] Mix volume, pan, mute, solo, filter, drive and echo
- [x] Save editable projects, restore the last session and export stereo WAV
- [x] Offer a free offline app, downloadable build and public source

## 0.2.0 — Recording, editing and vocal production

- [x] Count-in, input selection, manual and click-based latency calibration, timed punch-in recording
- [x] Fade handles, clip gain, overlap crossfades and manual time stretching
- [x] Per-track WAV exports, ZIP stems and local project recovery history
- [x] Offline pitch correction, key suggestion, scales, individual note offsets, harmonies and basic cleanup
- [x] Monophonic audio transcription to a MIDI download or editable piano track
- [x] Loop builder, variations and instrument clip extensions
- [x] Automatic level and pan suggestions, parametric mid EQ, shelves, compressor, reverb and effect presets
- [x] Mastering previews, intensity and basic three-band reference matching

See the [feature comparison](docs/FEATURES.md) for current limits and open work.

## 0.3.0 — Instruments, performance and live vocals

- [x] Web MIDI input, MIDI file import, instrument arrangement MIDI export, velocity and swing
- [x] Playable on-screen keyboard and drum pads with take capture
- [x] Eight editable grooves, original synthesized sounds and [license notes](README.md#license)
- [x] Live pitch correction with headphone monitoring, original or tuned recording
- [x] Offline AI separation into two or four stems with WAV downloads and editable tracks

## 0.4.0 — Vocal Cleanup and track automation

- [x] Spectral noise reduction with automatic and room-tone profiles
- [x] Adjustable suppression of late reverb, with original, cleaned and removed previews
- [x] Editable automation lanes for volume, pan, filter cutoff and echo, including WAV exports
- [x] Direct PC download and [Windows setup guide](docs/INSTALL.md)

See the [BandLab feature gap checklist](docs/BandLab-feature-gaps.txt) for the broader comparison.

## 0.5.0 — Windows desktop

- [x] Windows x64 offline installer with desktop and Start menu shortcuts
- [x] Standalone app window, local projects and Windows uninstall entry
- [x] [Installation instructions](docs/INSTALL.md), manual updates and portable fallback

## 0.6.0 — Timing and performance

- [x] Eight project meters and stepped tempo changes with a visual tempo map
- [x] Meter-aware ruler, snap, count-in, punch length, metronome and time-based export
- [x] Play the arrangement during MIDI capture and add the take as an editable layer
- [x] Sustain pedal, keyboard sustain, CC7 volume and CC10 pan automation
- [x] MIDI file import and export with project timing and controller events

## 0.7.0 — Mixing and mastering

- [x] Automatic vocal EQ suggestions and [room-response cleanup tests](docs/AUDIO-TESTS.md)
- [x] Compare separated parts against known sources in three licensed instrumental mixes
- [x] Group automation points, automate EQ and reverb, and capture filter, echo and reverb over MIDI
- [x] Reorder and bypass track and master effects, load a portable [OpenBeat FX filter plug-in](docs/EFFECTS.md)
- [x] Analyze full-song integrated loudness, maximum momentary loudness, sample peak and estimated true peak

## 0.8.0 — Sharing and collaboration

- [x] Optional [self-hosted project storage](docs/SHARING.md) with version history and restore
- [x] Revocable editor and reviewer links, timed comments and protection against conflicting saves
- [x] Opt-in public songs, remix permissions, reports and host moderation

## Windows release verification

- [x] Publish the [code signing policy](docs/SIGNING.md) and [privacy policy](docs/PRIVACY.md)
- [x] Build a tested Windows installer in GitHub Actions with optional SignPath submission and signature checks
- [ ] Obtain SignPath approval, connect the signing account and verify a timestamped installer
- [ ] Publish a signed release with its final checksum

## Proposed next milestones

### Timing and performance

- [ ] Smooth tempo ramps, meter changes within a song and variable pattern lengths
- [ ] Custom MIDI controller mapping, pitch wheel and loop overdubbing
- [ ] Physical-device latency and monitoring tests

### Mixing and mastering

- [ ] Test recorded singing in more rooms and evaluate vocal bleed on licensed multitracks
- [ ] Copy and paste groups of automation points between lanes
- [ ] Multiple plug-in slots and native desktop plug-in hosting
- [ ] Live loudness history and optional loudness targets

### Sharing and collaboration

- [ ] Compare changes between versions and merge edits on different tracks
- [ ] Live presence and simultaneous editing
- [ ] Credit original artists on remix pages and add cover artwork

### Platform support

- [ ] Touch-focused editing and tests on physical phones and tablets
- [ ] Additional desktop platforms and broader browser testing
- [ ] Keyboard navigation and screen reader improvements

These are proposals. Priorities can change with musician feedback. The local editor should remain usable without a hosted account.
