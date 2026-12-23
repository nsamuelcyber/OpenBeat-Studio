# Changelog

## 0.8.0 — Sharing and collaboration

- Host private rooms with Node.js 24 and SQLite. Each save creates a full project version. Restore a previous arrangement and share it as a new version.
- Invite editors or reviewers, revoke links, leave comments at the playhead and prevent conflicting saves.
- Publish a stereo mix, optionally enable editable remixes, review reports and block publication.
- Download the optional server ZIP separately. The Windows and portable editors still work offline without accounts.

Read the [sharing guide](docs/SHARING.md) before sending invites. Keep your owner link private. Every member can download the original recordings and all shared versions. Enabling public remixes exposes the entire published project.

## 0.7.0 — Mixing and mastering

- Analyze full-song loudness and peaks locally before WAV export.
- Reorder or bypass EQ, compression, reverb and gain on tracks and the master. Save EQ as a portable filter plug-in or load a custom `.obfx` file.
- Select a vocal clip for an automatic track EQ suggestion and preview it before applying.
- Select several automation points to move or delete together. Automate bass, midrange, treble and reverb. Perform now captures CC74, CC91 and CC94 alongside volume and pan.
- Added repeatable audio quality checks with measured room responses, licensed instrumental mixes and FFmpeg meter comparisons.

Back up projects before updating. Older versions may reject the new automation targets or ignore effect order, bypass and custom filters.

## 0.6.0 — Timing and performance

- Choose the time signature next to BPM. Place tempo changes by bar and sixteenth step, then preview the timing curve before applying. Playback, automation, seeks, metronome, count-in, punch duration and WAV renders follow the map.
- Use **Add track → Perform → Play arrangement during capture** to record another part from the playhead. The backing plays once. Add the take as a separate track or clear it and try again.
- Hold Shift for keyboard sustain or use a MIDI pedal. Capture CC7 and CC10 as editable volume and pan automation.
- Exchange project tempo events, the initial time signature and volume/pan points with MIDI files. Sustained notes export with their held durations.

Existing songs default to 4/4 and a single tempo. Save a backup before editing. Earlier versions ignore the new timing fields.

## 0.5.0 — Windows installer

- Download **OpenBeat-Studio-Setup.exe** for Windows x64. Install the studio for your account and launch it from the Start menu or desktop.
- Work offline in a dedicated window with built-in audio processing and AI Stems. The desktop app keeps its own autosaves. Use a saved `.openbeat` file to transfer songs.
- Use **Updates** to view the latest GitHub release. The [Windows guide](docs/INSTALL.md) includes verification and uninstall steps. The HTML download remains available.

## 0.4.0 — Vocal Cleanup and track automation

- Reduce steady background noise and room tails independently. Estimate a noise profile automatically or learn from the first half second. Compare the original, cleaned audio and removed signal before applying.
- Draw and bypass volume, pan, filter and echo automation. The curves follow playback, seeks, loops and WAV exports.
- Use **Get app** to download the offline file. Read the [Windows setup guide](docs/INSTALL.md) and [BandLab feature checklist](docs/BandLab-feature-gaps.txt).

Older projects open with manual controls. Save a backup first. Older releases ignore automation.

## 0.3.0 — Live Tune, AI Stems and performance

- Hear pitch correction during mic setup, count-in and recording. Keep the original take by default or save the tuned voice.
- Split a mix into vocals and instrumental or vocals, drums, bass and other. Preview, choose stems, download WAVs in a ZIP or add aligned tracks. The SCNet model and runtime ship with the app.
- Play keys and pads with touch, computer keys or a Web MIDI controller. Capture velocity and set swing. Try four new grooves in Loop builder.
- Import type 0 and 1 MIDI files and export the instrument arrangement as a type 1 file.

Save your project and close all studio tabs before reopening the updated app. For offline use, let the larger first download finish or get the new standalone file. See [setup and limitations](README.md).

## 0.2.0 — Recording, vocal tuning and mastering

- Choose your input, count in, estimate latency and record into a timed section.
- Drag fade handles, crossfade overlapping clips, adjust gain and stretch audio.
- Tune vocals to a scale, suggest a key, edit detected notes, add harmony, reduce rumble and quiet gaps, and convert a melody to MIDI or a piano track.
- Layer original loops and generate variations. Balance levels and pan automatically.
- Preview EQ, compression, reverb, eight mastering sounds and reference-based tone suggestions.
- Export aligned track WAVs individually or in a ZIP and recover up to six local snapshots.

Existing 0.1.0 projects can be opened. Save an editable copy before processing any irreplaceable audio. Vocal Tune applies to recorded clips. See [feature coverage](docs/FEATURES.md) for limitations.

## 0.1.0 — First public studio

- Record and import audio into a multitrack arrangement.
- Compose with three drum kits, a piano roll and four synthesized instruments.
- Edit clips with snapping, trimming, duplication, splitting and undo.
- Mix with pan, level, mute, solo, drive, echo and a low-pass filter.
- Save editable project files locally, reopen the latest session and render stereo WAV mixes.
- Install the web app or open a self-contained HTML download offline.

This release focuses on single-user music production. See the [roadmap](ROADMAP.md) for proposed recording, MIDI, collaboration and platform features.
