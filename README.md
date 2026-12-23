# OpenBeat Studio

Make a beat, record a take and export a stereo mix on Windows or in your browser. OpenBeat Studio is free, open source and runs on your device. No account, subscription or sample downloads are needed.

**[Download the Windows installer](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio-Setup.exe)** · [Open in browser](https://nsamuelcyber.github.io/OpenBeat-Studio/) · [Follow development](https://github.com/nsamuelcyber/OpenBeat-Studio/commits/main/) · [Roadmap](ROADMAP.md)

[Code signing policy](docs/SIGNING.md) · [Privacy policy](docs/PRIVACY.md)

## Install on Windows

1. **[Download OpenBeat-Studio-Setup.exe](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio-Setup.exe)** for Windows 10 or 11 on a 64-bit Intel or AMD PC.
2. Open **Downloads**, double-click the installer and follow the wizard. Choose **Finish**.
3. Open **OpenBeat Studio** from the Start menu or desktop shortcut. The editor opens in its own window and works offline, including AI Stems.

The installer is unsigned. See the [Windows guide](docs/INSTALL.md) for file verification, updates and removal. Moving from a browser? **Save** your project there and open the resulting `.openbeat` file from the desktop app's project menu. Each edition keeps its own autosaves.

![OpenBeat Studio with the five-track Midnight Drive demo and the drum machine open](docs/studio.png)

## Sharing and collaboration in 0.8.0

Choose **Share → Join** to open a private invite. Use **Comments** to leave feedback at the playhead. Editors can share versions, check for newer changes and restore older arrangements. Owners can revoke invitations, publish a listening link and optionally allow remixes.

To host a room, [download the optional sharing server](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Share-Server.zip) and follow the [setup and privacy guide](docs/SHARING.md). The server requires Node.js 24. The default address works on your PC only. Remote collaboration requires a reachable HTTPS host. Save your private link before closing the editor.

## Mixing and mastering

**Find a starting tone for vocals.** Select a vocal clip, open **Effects → EQ & processing** and choose **Auto vocal EQ**. It analyzes up to 30 seconds of the selected audio. Use **Original** and **Preview** to compare, adjust the settings and choose **Apply**. This sets the EQ for the entire track. The recording stays unchanged.

**Reorder effects.** Open **Effect chain** in track processing or **Mastering**. Audio flows from top to bottom. Use the arrows to move a stage or choose **On** to bypass it. Try placing gain before the compressor to change how hard the signal hits it. **Load .obfx** adds one custom filter plug-in per chain. Try the [Telephone example](examples/Telephone.obfx) or [create your own](docs/EFFECTS.md).

![Master chain with compressor bypassed and the Telephone effect loaded](docs/chain.png)

**Check the finished mix.** Open **Mastering → Loudness → Analyze full mix**. Integrated LUFS describes the full song. Max momentary shows the loudest 400 ms. True peak estimates peaks between samples. If the reading exceeds 0 dBTP, reduce Output in Tone and analyze again. Choose **Apply** before exporting the WAV. [Read the test results and limits](docs/AUDIO-TESTS.md).

![Full-mix loudness and peak estimates](docs/loudness.png)

## Change time signature and tempo

Click **4/4** beside BPM. Choose 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 9/8 or 12/8. The meter applies to the whole project. BPM counts quarter notes. Each step is one sixteenth note.

For example, choose **6/8** and set the starting tempo to **120**. Enter bar **5**, step **1**, and **90** BPM. Select **Set tempo**, then **Apply timing**. Playback slows at bar 5. Click a listed change to edit its BPM, then select **Set tempo** again. **Remove** deletes one point and **Clear changes** restores a single tempo.

The ruler, bar snapping, metronome, count-in and timed recording follow the meter. Tempo changes keep recorded audio at its original speed. Save a backup before opening a song in a version older than 0.6.0, which ignores its timing map.

![Tempo changes in a 6/8 project](docs/timing.png)

## Vocal Cleanup and automation

### Reduce background noise and room reverb

Select a recorded or imported clip and choose **Vocal Cleanup** in the audio editor or the project menu. Adjust noise and reverb reduction separately. The default profile estimates noise across the clip. If the first half second contains only room sound, try **Learn first 0.5 s**. Adjust **Room decay** to suit the room.

Compare **Original**, **Cleaned** and **Removed**. If you hear words in Removed, ease back on the sliders. **Apply to clip** replaces the selected audio with the cleaned version. Undo restores the original during this session. Save a project backup before applying. Processing runs locally on recorded audio. It can reduce hiss and late reflections, but loud interruptions and strong echoes can remain.

![Vocal Cleanup controls and waveform](docs/cleanup.png)

### Automate a mix

Press **A** or choose **Automation** in the toolbar or **Automation lanes** in the project menu. Select volume, pan, filter cutoff, echo, bass EQ, mid EQ, treble EQ or reverb below a track. Click or tap to add points, drag to move, and right-click a point to delete it. On touch screens select the minus button, then tap a point to remove it. The magnet controls grid snapping.

**Move several points.** Shift-click the points, or choose **Select** and tap each one. Drag a selected point to move the group. The trash button deletes just the selection. With no selection it clears the lane. Bypassing a processor also silences its automation until you turn it back on.

Values change in straight lines between points. The first and last values hold outside the curve. Automation overrides its manual slider until you bypass the lane with **On** or clear it with the trash button. Press **A** again to hide lanes and keep them playing. Points stay at their song positions when clips move. Project saves, playback, individual tracks, WAV stems and the final mix all use the curves.

![Automation under each track with an editable drum volume envelope](docs/automation.png)

## Live Tune, AI Stems and MIDI

### Hear your tuned voice while recording

1. Plug in wired headphones and start at low volume to avoid feedback. Choose **Live Tune** in the transport or project title menu.
2. Choose a key and scale, or start with **Chromatic**. Select **Test mic** and sing. Adjust correction and retune time. Lower times snap to the target faster.
3. **Original voice** lets you hear tuning while keeping the original recording. Choose **Tuned voice** to save the effect. The headphone slider only changes monitoring volume.
4. Choose **Enable for recording**, then press **R** or the red record button. Use the headphone control to mute monitoring. Reopen Live Tune to turn it off.

Live Tune starts off each session. The processor adds about 22 ms of delay plus browser and audio device latency. Bluetooth can add more. The best input is one clear voice.

![Live Tune key, correction speed, headphone level and recording options](docs/live-tune.png)

### Separate a mixed recording

Open **AI Stems** and choose an audio file, a selected audio clip, or **First 4 bars of mix** to try the demo. Pick vocals and instrumental or vocals, drums, bass and other. Click **Separate audio**, listen to each part, tick the ones to keep and choose **Add tracks** or **Download ZIP**.

The model runs locally. Start with a short clip on desktop. Longer music needs more memory and Fine mode takes longer. Expect some instrument bleed. Adding separated tracks mutes the selected source clip. Double-click the original clip to unmute it or undo to restore the previous arrangement. Demo mix stems start muted to prevent doubling.

![AI Stems results with previews and WAV export](docs/stems.png)

### Play and record MIDI

Open **Add track → Perform**. Pick an instrument, octave, velocity and swing. Play the on-screen keys or drum pads, use the labeled computer keys, or choose **Connect MIDI** in a browser with Web MIDI. Hold **Shift** to sustain computer or touch notes, or use a MIDI sustain pedal (CC64). Capture volume (CC7), pan (CC10), filter (CC74), reverb (CC91) and echo (CC94) as editable automation. Filter, reverb and echo become audible when the take is added.

To overdub, position the playhead and enable **Play arrangement during capture**. Enable the metronome in the transport first if you want a click. Press **Capture** to play the backing once from the snapped position. The beat lights follow the meter. Play your part, press **Stop**, then **Add take**. The take appears on a new track. Choose **Clear** to retry. With backing disabled, capture starts on your first note.

Use **Add track → Import MIDI** for beat-based type 0 or 1 files. An empty project adopts the supported starting meter and tempo map. Existing songs keep their timing. Notes and tempo changes snap to sixteenths. **Project title → Export MIDI** includes the meter, tempo changes, instrument parts, repeats, velocity, swing, sustained durations and active points for those five controllers. Muted clips, audio recordings and rendered effects are excluded.

![Perform panel with keyboard and take capture](docs/perform.png)

## More studio tools

**Try vocal correction in under a minute.** With the demo song open, choose **Vocal Tune → Try a synthesized melody**. Choose **Hard tune**, **A** and **Minor**, then compare **Original** with **Preview**. Click any note on the graph to fine-tune it or choose **Piano roll** to turn your melody into playable notes. For your own voice, record or import a solo vocal and select its clip first.

![Vocal Tune with retune speed, scale buttons, pitch graph and harmony controls](docs/tuning.png)

| To do this | Open this control |
| --- | --- |
| Choose a microphone, count in, measure delay or punch into an audio track | Project title → Recording settings |
| Build a backing track in a key and genre | Add track → Loop builder |
| Extend or vary an instrument pattern | Right-click or double-click the clip |
| Set gain, fades and crossfades | Select an audio clip → Gain & fades, or drag its white fade handles |
| Tune, harmonize, clean, stretch or transcribe a voice | Select an audio clip → Vocal Tune |
| Set track levels and stereo placement | Mixer → Auto balance |
| Shape a track with EQ, compression or reverb | Effects → EQ & processing |
| Preview a master or match a reference file | Mastering |
| Get aligned WAV tracks | Project title → Export WAV stems (.zip) |
| Restore a previous edit | Project title → Recovery history |

On smaller screens, look in the project title menu and the three-dot track menus. See the [feature comparison and limitations](docs/FEATURES.md) for what each tool does.

## Make your first track

1. Open the studio and press **Space** to play *Midnight Drive*. Click a colored step in the drum machine to change the beat.
2. Select a bass or piano clip. Choose a bar and note length, then click a cell in the piano roll to add or remove a note.
3. Use **Add track** for an instrument, **Import** for audio or the red record button for a microphone take. Wear headphones when recording over playback.
4. Drag clips to arrange them. Drag the right edge to trim a recording or repeat an instrument pattern. Choose scissors to split a clip and the pointer to move it.
5. Adjust level and pan in **Mixer**. Shape individual tracks with the low-pass filter, drive and echo in **Effects**.
6. Choose **Save** to download an editable `.openbeat` project with its recordings. Choose **Export** for a 44.1 kHz, 16-bit stereo WAV.

Click the project title to rename the song, start a new project, open a saved file or reload the demo. The keyboard icon lists shortcuts.

## Browser editions

- **Web app** — Open the [studio](https://nsamuelcyber.github.io/OpenBeat-Studio/). If your browser offers installation, use its install control or **Install OpenBeat Studio** in the project menu. Let the first load finish online before going offline.
- **Standalone** — Download [OpenBeat-Studio.html](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html) and open it in a desktop browser. The file contains the app, fonts, instruments, AI model and processing runtime. Keep your project files separately. If microphone or MIDI access is unavailable in a local file, use the HTTPS version.

Each edition keeps the latest autosave and up to six recovery snapshots in local storage when available. Snapshots are shared across songs in that profile. Removing app data can erase them. Save a project file before switching devices or processing a take you want to preserve. Recording requires microphone permission. The studio does not upload your projects, recordings or exports to GitHub.

## Current scope

Version 0.8.0 supports asynchronous editing through an optional self-hosted server. Changes are shared explicitly. Tempo changes are instant. Drum patterns repeat every 16 steps and piano patterns every 64 steps, regardless of meter. Use the Stretch only preset for manual duration changes. WAV export supports up to 20 minutes and depends on available memory. Project WAV stem export includes each track with at least one unmuted clip, even if the track is muted, with track effects and without the mastering preset. Use individual track exports for large projects.

Vocal Tune processes recorded clips and works best with one clear voice. Rough notes, vibrato and large shifts may produce artifacts. Desktop Chrome and the Windows desktop app are the primary test targets. Tests use a simulated microphone and an emulated phone viewport. Check calibration on your own setup. Save an editable backup before upgrading. Earlier app versions ignore new effects.

## Run from source

Use Node.js 24 and npm.

```sh
git clone https://github.com/nsamuelcyber/OpenBeat-Studio.git
cd OpenBeat-Studio
npm ci
npm start
```

Open the local address Vite prints. To run the tests and build the web and portable editions, use the following commands. The browser test uses installed Chrome and a simulated microphone.

```sh
npm test
npm run build
npm run test:browser
npm run test:share
npm run test:live
npm run test:stems
```

The build creates a static site in `dist/` and a portable `OpenBeat-Studio.html`. See [Windows build instructions](CONTRIBUTING.md#windows-installer) to create and test the installer. The Windows app includes Electron and ships the Electron and Chromium license notices alongside the app.

## License

OpenBeat Studio is distributed under [GNU AGPL version 3](LICENSE). The original [pattern library](src/loops.js), [demo arrangement](src/song.js) and [instrument synthesis](src/audio.js) ship as source under the same license. The instruments generate their sound in the app. No external sample packs are needed.

AI Stems uses the [SCNet int8 model](https://huggingface.co/audiojs/scnet), audiojs and ONNX Runtime Web. See [third-party notices](notices/). Both builds include the applicable notices for those components, midi-file, [Lucide](https://github.com/lucide-icons/lucide), [Inter](https://github.com/rsms/inter) and [fflate](https://github.com/101arrowz/fflate). OpenBeat Studio is an independent project.
