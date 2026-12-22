# OpenBeat Studio

Make a beat, record a take and export a stereo mix in your browser. OpenBeat Studio is free, open source and runs on your device. No account, subscription or sample downloads are needed.

**[Launch the studio](https://nsamuelcyber.github.io/OpenBeat-Studio/)** · [Download the standalone app](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html) · [Follow development](https://github.com/nsamuelcyber/OpenBeat-Studio/commits/main/) · [Roadmap](ROADMAP.md)

![OpenBeat Studio with the five-track Midnight Drive demo and the drum machine open](docs/studio.png)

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
- **Standalone** — Download [OpenBeat-Studio.html](https://github.com/nsamuelcyber/OpenBeat-Studio/releases/latest/download/OpenBeat-Studio.html) and open it in a desktop browser. The file contains the app, fonts and instruments. Keep your project files separately. If microphone access is unavailable in a local file, use the HTTPS version.

The app keeps one autosave in browser storage when available. It can disappear if site data is cleared. Save a project file before switching songs, browsers or devices. Recording requires microphone permission. The studio does not upload your projects, recordings or exports to GitHub.

## Current scope

Version 0.1.0 is an early single-user release. The drum sequencer repeats one bar and the piano roll repeats four bars in 4/4. Recorded audio keeps its original speed when tempo changes. WAV export supports up to 20 minutes and depends on available memory. Desktop Chrome is the primary tested browser. Phone layouts have been tested through browser emulation. Recording timing varies by device.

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
```

The build creates a static site in `dist/` and a portable `OpenBeat-Studio.html`. See [CONTRIBUTING.md](CONTRIBUTING.md) for the source layout, testing and release workflow.

## License

OpenBeat Studio is distributed under [GNU AGPL version 3](LICENSE). The project includes original synthesized sounds and a demo arrangement. The build includes the applicable notices for [Lucide](https://github.com/lucide-icons/lucide) and [Inter](https://github.com/rsms/inter). This independent project has no affiliation with BandLab.
