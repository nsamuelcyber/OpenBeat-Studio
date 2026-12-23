# Audio quality checks for 0.7.0

These are repeatable engineering checks on short examples. They do not establish broadcast compliance or predict performance on an arbitrary recording.

## Run locally

Use Node 24, Chrome or Edge and FFmpeg with the ebur128 filter on PATH. Run the commands from the repository root. The fixture download is optional and separate from the app build. Only the fixture script needs to contact the audio source. The quality test opens the local HTML file with simulated source material.

```sh
npm ci
npm run build
npm test
npm run test:mix
node scripts/quality-fixtures.mjs
npm run test:quality
```

For a faster check after downloading the fixtures, use `npm run test:quality -- --skip-stems`. The WAV files stay under ignored `.local/quality/`. None of these recordings are distributed in the app. The optional download uses the [pinned sample repository](https://github.com/usein-abilev/web-audio-fx/tree/116b4e323734d129aab1c3c4c2a72ccf877c32af/static) with its [credits and source links](https://github.com/usein-abilev/web-audio-fx/blob/116b4e323734d129aab1c3c4c2a72ccf877c32af/CREDITS.md).

## Mastering

Open **Mastering → Loudness → Analyze full mix**. The analysis renders the current draft through the same stereo 44.1 kHz signal path as the WAV exporter, including its final compressor. It measures floating-point audio before 16-bit quantization or clipping. The integrated LUFS estimate uses K-weighting, 400 ms blocks at 100 ms intervals, an absolute gate of −70 LUFS and a relative gate 10 LU below the preliminary mean. Maximum momentary loudness is the loudest complete block. The sample peak uses the highest absolute channel sample. A 32-tap windowed sinc interpolator estimates true peak at four times the sample rate. See [ITU-R BS.1770](https://www.itu.int/rec/R-REC-BS.1770/en) for the measurement framework.

We compared six-second stereo test signals with quiet, loud and softer passages against FFmpeg's ebur128 filter. Each integrated and peak result was within 0.1 of the displayed reference value in its respective unit.

| Frequency | OpenBeat LUFS | FFmpeg LUFS | OpenBeat dBTP | FFmpeg dBTP |
| --- | ---: | ---: | ---: | ---: |
| 80 Hz | −9.65 | −9.7 | −6.02 | −6.0 |
| 997 Hz | −7.23 | −7.2 | −6.02 | −6.0 |
| 5,000 Hz | −3.90 | −3.9 | −6.02 | −6.0 |
| 11,025 Hz | −3.88 | −3.9 | −6.02 | −6.0 |

The unit suite checks silence, short signals, stereo summation and a waveform with intersample peaks about 3 dB above the samples. The offline mix test compares exported audio with the custom filter enabled and bypassed, gain before and after compression, and each EQ and reverb lane active or bypassed.

## Room reflections

We resampled three measured [OpenAIR](https://www.openair.hosted.york.ac.uk/) responses to mono at 24 kHz and convolved each with a one-second synthetic harmonic pitch sweep. Vocal Cleanup ran at 85% room reduction, 1.5 s decay and zero noise reduction. Values are the change in energy relative to the untreated signal in two time windows. Negative values mean less energy. Room data and attribution follow the [source credits](https://github.com/usein-abilev/web-audio-fx/blob/116b4e323734d129aab1c3c4c2a72ccf877c32af/CREDITS.md) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| Space and credit | Body, 0.3–0.9 s | Tail, 1.2–4 s |
| --- | ---: | ---: |
| 1st Baptist Church, Nashville, balcony · Adam Townsell | −0.56 dB | −2.15 dB |
| Central Hall, University of York, centre stalls · Alexander Vilkaitis, Ilias Antonopoulos, Joska De Langen, Xuan Liu | −0.47 dB | −8.00 dB |
| R1 Nuclear Reactor Hall, omni · Audiolab, University of York, Dr. Damian T. Murphy | −0.81 dB | −1.26 dB |

The treatment reduced late energy more than the body on all three fixtures. The difference was small in R1. Real singing, changing microphone position and intelligibility still need listening tests.

## AI Stems

We made three 4.8-second instrumental mixes using [Signature Sounds](https://signaturesounds.org/) samples listed as [CC0](https://creativecommons.org/publicdomain/zero/1.0/) in the source credits. Each combined a programmed kick, snare and hi-hat pattern, an 808 bass and one music loop. The portable edition separated each mix offline in Standard four-stem mode. The table shows 10 × log10 of the squared error from using the full mix as an estimate divided by the squared error from using the exported stem. We compared equal-length samples to their known isolated sources without gain adjustment. Positive scores mean the estimated part is closer to the isolated source than the full mix was.

| Music loop | Drums | Bass | Other |
| --- | ---: | ---: | ---: |
| Spanish Guitars 5 | 13.48 dB | 14.36 dB | 20.09 dB |
| Flute Ambience 2 | 12.87 dB | 13.48 dB | 24.12 dB |
| Orchestral Loop 01 | 13.07 dB | 13.59 dB | 25.87 dB |

The same drum and bass parts appear in all three mixes. No vocal reference was present, so these results cannot assess vocal isolation. Browser resampling and the audio device rate can affect the scores.
