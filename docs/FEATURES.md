# OpenBeat Studio feature comparison

Reviewed on December 22, 2026. Updated for OpenBeat Studio 0.8.0. This guide groups the public Pro and Max feature descriptions by what a musician wants to do. The sources sometimes differ on rollout dates, stem counts and preset counts. The comparison covers the described capabilities, including announced tools, without assuming each one is available on every plan or device.

## Tools you can use today

| Workflow and published reference | OpenBeat Studio 0.8.0 | Current limits |
| --- | --- | --- |
| [Automatic tuning and custom scales](https://help.bandlab.com/hc/en-us/articles/29099155628953-AutoPitch-FAQ) | Live Tune monitors your voice and can save original or corrected takes. Choose key, scale, amount and speed. For recorded clips, Vocal Tune also offers custom notes and key estimation. | Best with one clear pitched source. Monitoring latency depends on device and browser. Key estimates need at least three distinct notes. |
| [Source separation](https://www.bandlab.com/membership) | AI Stems uses local SCNet inference to split files, selected clips or the opening four bars of a mix. Preview the parts and add tracks or download a ZIP. | Vocals and instrumental, or vocals, drums, bass and other. Piano and guitar share the other stem. Long files need substantial memory and results may include bleed. |
| [Instruments and beats](https://blog.bandlab.com/bandlab-membership/) | Perform plays keys and pads with a controller, touch or computer keys. Record overdubs with sustain, velocity and volume/pan control. Choose from eight meters, add tempo changes and exchange MIDI files. Loop builder offers eight editable grooves. | Sixteenth-note grid, five drum voices, four pitched instruments, fixed pattern sizes and no pitch wheel recording. |
| [Manual pitch correction](https://help.bandlab.com/hc/en-us/articles/56402732548633-Fine-tune-your-recording-with-Retune) | Click a detected note and shift its target by up to 200 cents either way. Compare Original and Preview. | Detection can miss short notes or split a vibrato. No freehand pitch drawing. Save a copy before applying edits. |
| [Harmonizer and voice effects](https://blog.bandlab.com/bandlab-membership/) | Layer a fixed interval, transpose voiced frames or choose a voice preset. | One added voice. Shifts can alter timbre. No trained voice models, gender conversion or cloned voices. |
| [Voice cleanup](https://help.bandlab.com/hc/en-us/articles/37657276691097-Remove-Noise-with-Voice-Cleaner) | Vocal Cleanup estimates a noise spectrum and reduces late room reflections. Adjust the two amounts separately, learn room tone and audition the removed sound. | Offline clip editing. Strong reflections and irregular noise may remain. Auto vocal EQ suggests track settings based on one selected clip. |
| [Automation](https://help.bandlab.com/hc/en-us/articles/360021039314-Using-Automation) | Press A to edit eight targets, including EQ and reverb. Select groups of points to move or delete. Enable or bypass each curve independently. Playback and WAV exports follow the points. | Linear interpolation. Perform captures five MIDI controls with fixed mappings. |
| [Audio-to-MIDI](https://help.bandlab.com/hc/en-us/articles/37575596722329-Converting-Audio-to-MIDI) | Download a single melody as a standard MIDI file or add a quantized piano track. | Monophonic. The piano roll rounds to sixteenths. Harmonies and chords are excluded from transcription. |
| [AutoMix](https://help.bandlab.com/hc/en-us/articles/41532351252889-AutoMix) | Mixer → Auto balance uses measured signal energy, instrument type and four mix priorities to set volume and pan. | It treats audio tracks as vocal candidates. No free-text mix direction. |
| [Visual EQ, FX presets and chains](https://help.bandlab.com/hc/en-us/articles/115002945473-Adding-Effects) | Effects → EQ & processing includes a response curve, two shelves, a parametric mid band, compressor, stereo reverb and output gain. Adjust intensity or combine keywords like “bright vocal hall”. Filter, echo and drive remain in the dock. | Keyword matching is rule-based. Four reorderable stages and one OpenBeat filter plug-in. No native plug-ins, multiband compression or shimmer. |
| [Mastering presets and intensity](https://help.bandlab.com/hc/en-us/articles/55678885417113-BandLab-Mastering-FAQ) | Mastering offers eight original starting sounds plus Flat, with adjustable intensity, compression, EQ, reverb and output. Preview settings and measure loudness and peaks before export. | A dynamics compressor limits peaks. No true-peak certification or loudness target. |
| [Mastering EQ and reference matching](https://help.bandlab.com/hc/en-us/articles/360001374513-Using-BandLab-Mastering-on-your-songs) | Load a local reference. The app compares bass, mid and treble energy in the opening 30 seconds with your unmastered mix and suggests up to 6 dB per band. | Approximate tonal comparison. The reference stays in memory and is omitted from saved projects. |
| [Smart Tools](https://help.bandlab.com/hc/en-us/articles/37479760983833-Smart-Tools-AI) and [Palette](https://help.bandlab.com/hc/en-us/articles/54873359088409-Using-the-Palette) | Add track → Loop builder creates up to five editable layers across four bars in the selected key. Use an instrument clip’s menu to vary or extend it. | Original rhythm patterns, chord rules and note transformations. No generative model or external loop catalog. |
| [Expanded track count](https://help.bandlab.com/hc/en-us/articles/115002960234-Track-and-Project-Duration-Limits) | No subscription or fixed track-count gate. WAV export supports up to 20 minutes. | Playback and rendering depend on available CPU and memory. Large stem bundles require individual downloads. |
| [Time stretching](https://blog.bandlab.com/bandlab-membership/) | Choose Stretch only in Vocal Tune and set Duration from 50% to 200%. | Larger changes can cause smearing. Preview first. |

**Sharing and collaboration** is available through [optional self-hosted rooms](SHARING.md). Editors and reviewers can open shared versions and leave timed comments. Owners control invitations, public listening and remix permissions. A host can review reports and block publication. The editor has no central account service or live multi-user session.

## Work still open

See the [plain-text feature checklist](BandLab-feature-gaps.txt) for the comparison across studio tools, mobile features and hosted services.

- **Instruments and sounds.** The [plan comparison](https://blog.bandlab.com/bandlab-membership/) covers advanced instruments, beats, samples and desktop DAW entitlements. OpenBeat ships original synthesis and patterns. A larger original library, sampler, guitar amp modeling, native plug-ins and additional instrument controls remain open.
- **Artist and platform services.** [BandLab’s membership FAQ](https://help.bandlab.com/hc/en-us/articles/20758981227033-BandLab-Membership-FAQ) and [plan guide](https://blog.bandlab.com/bandlab-membership/) describe distribution, opportunity submissions, profile verification, multiple photos, promotion credits, support, subscription benefits and bundled desktop products. These depend on service operators, rights agreements or a hosted community. OpenBeat runs without ads, accounts or usage credits. It offers no distribution contracts, paid promotion, platform verification or access to third-party accounts.
- **More recording and mixing work.** Custom mappings for MIDI automation and physical-device timing tests are still on the [roadmap](../ROADMAP.md).

## Test the built-in practice melody

Choose **Vocal Tune → Try a synthesized melody** while an instrument is selected. Set **Hard tune**, **A** and **Minor**. Listen to **Original**, then **Preview**. Select a note on the graph to adjust cents. **MIDI** downloads the melody, **Piano roll** creates a new editable track, and **Apply to clip** renders the processed audio into the project. Undo is available until the session ends.

![Tuning an original practice melody](tuning.png)

![Comparing a reference in the mastering panel](mastering.png)
