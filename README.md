# OpenBeat Studio

Make a beat, record a take and export a stereo mix in your browser. OpenBeat Studio is free, open source and runs on your device. No account, subscription or sample downloads are needed.

**[Launch the studio](https://nsamuelcyber.github.io/OpenBeat-Studio/)** · [Download the standalone app](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html) · [Follow development](https://github.com/nsamuelcyber/OpenBeat-Studio/commits/main/) · [Roadmap](ROADMAP.md)

## Download directly to your PC

1. **[Download OpenBeat-Studio.html](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html)** (about 37 MB). On the release page, choose the HTML file under **Assets**.
2. Open **Downloads** in File Explorer. Move the file to a folder you want to keep.
3. Double-click it to run offline in Chrome or Edge. No installer is needed. Use **Save** to keep your songs as separate `.openbeat` files.

See the [Windows guide](docs/INSTALL.md) for desktop shortcuts, updates and troubleshooting.

![OpenBeat Studio with the five-track Midnight Drive demo and the drum machine open](docs/studio.png)

## New in 0.4.0

### Reduce background noise and room reverb

Select a recorded or imported clip and choose **Vocal Cleanup** in the audio editor or the project menu. Adjust noise and reverb reduction separately. The default profile estimates noise across the clip. If the first half second contains only room sound, try **Learn first 0.5 s**. Adjust **Room decay** to suit the room.

Compare **Original**, **Cleaned** and **Removed**. If you hear words in Removed, ease back on the sliders. **Apply to clip** replaces the selected audio with the cleaned version. Undo restores the original during this session. Save a project backup before applying. Processing runs locally on recorded audio. It can reduce hiss and late reflections, but loud interruptions and strong echoes can remain.

![Vocal Cleanup controls and waveform](docs/cleanup.png)

### Automate a mix

Press **A** or choose **Automation** in the toolbar or **Automation lanes** in the project menu. Select volume, pan, filter cutoff or echo below a track. Click or tap to add points, drag to move, and right-click a point to delete it. On touch screens select the minus button, then tap a point to remove it. The magnet controls grid snapping.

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

Open **Add track → Perform**. Choose an instrument, set the octave, velocity and swing, or use **Connect MIDI** in a browser with Web MIDI. Select **Capture**, then play the on-screen keyboard, drum pads, labeled computer keys or controller. **Add take** places a new editable part at the playhead. Capture starts at the first note. The panel previews short sounds and records held note lengths. It pauses arrangement playback.

Use **Add track → Import MIDI** for beat-based type 0 or 1 files. An empty project adopts the first tempo. Existing projects keep their tempo. Notes snap to sixteenths and map to the built-in instruments and five drum voices. **Project title → Export MIDI** includes instrument patterns with repetitions, velocity and swing. Track mute and solo affect playback. Muted clips, audio recordings and effects are excluded from the MIDI file.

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

## Install for free

- **Web app** — Open the [studio](https://nsamuelcyber.github.io/OpenBeat-Studio/). If your browser offers installation, use its install control or **Install OpenBeat Studio** in the project menu. Let the first load finish online before going offline.
- **Standalone** — Download [OpenBeat-Studio.html](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html) and open it in a desktop browser. The file contains the app, fonts, instruments, AI model and processing runtime. Keep your project files separately. If microphone or MIDI access is unavailable in a local file, use the HTTPS version.

The app keeps the latest autosave and up to six recovery snapshots in browser storage when available. Snapshots are local to this browser and shared across songs. Clearing site data can erase them. Save a project file before switching devices or processing a take you want to preserve. Recording requires microphone permission. The studio does not upload your projects, recordings or exports to GitHub.

## Current scope

Version 0.4.0 is a single-user release. The drum sequencer repeats one bar and the piano roll repeats four bars in 4/4. Tempo changes retain the speed of recorded audio. Use the Stretch only preset for manual duration changes. WAV export supports up to 20 minutes and depends on available memory. Project WAV stem export includes each track with at least one unmuted clip, even if the track is muted, with track effects and without the mastering preset. Use individual track exports for large projects.

Vocal Tune processes recorded clips and works best with one clear voice. Rough notes, vibrato and large shifts may produce artifacts. Desktop Chrome is the primary tested browser. Tests use a simulated microphone and an emulated phone viewport. Check calibration on your own setup. Save an editable backup before upgrading. Earlier app versions ignore new effects.

## Run from source

Use Node.js 24 and npm.

```sh
git clone https://github.com/nsamuelcyber/OpenBeat-Studio.git
cd OpenBeat-Studio
npm ci
npm start
```

Open the local address Vite prints. To run the tests and build both offline versions, use the following commands. The browser test uses installed Chrome and a simulated microphone.

```sh
npm test
npm run build
npm run test:browser
npm run test:live
npm run test:stems
```

The build creates a static site in `dist/` and a portable `OpenBeat-Studio.html`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the source layout, testing and release workflow.

## License

OpenBeat Studio is distributed under [GNU AGPL version 3](LICENSE). The original [pattern library](src/loops.js), [demo arrangement](src/song.js) and [instrument synthesis](src/audio.js) ship as source under the same license. The instruments generate their sound in the app. No external sample packs are needed.

AI Stems uses the [SCNet int8 model](https://huggingface.co/audiojs/scnet), audiojs and ONNX Runtime Web. See [third-party notices](notices/). Both builds include the applicable notices for those components, midi-file, [Lucide](https://github.com/lucide-icons/lucide), [Inter](https://github.com/rsms/inter) and [fflate](https://github.com/101arrowz/fflate). OpenBeat Studio is an independent project.
