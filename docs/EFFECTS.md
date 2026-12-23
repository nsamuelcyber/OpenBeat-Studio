# OpenBeat FX

Open **Effects → EQ & processing** on a track, or choose **Mastering** for the whole song. Use **Tone** to set parameters. Under **Effect chain**, audio runs from the first stage to the last. Click the arrows to change order or toggle a stage off to hear the difference. Press **Preview** after changing settings. **Original** bypasses the rack being edited while keeping the rest of the mix. **Apply** saves the changes to the project. Closing the dialog discards the draft.

## Make a reusable filter

1. Adjust the three tone bands, mid frequency and width. Open **Effect chain → Save EQ as .obfx**. The file contains the tone settings scaled by intensity. It excludes compression, gain, reverb, automation and the rest of the chain.
2. In another project, choose **Load .obfx**. Or try the [Telephone example](../examples/Telephone.obfx) using GitHub's **Download raw file** control.
3. A loaded effect runs alongside the built-in EQ. For an exact comparison, start from Flat at full intensity or turn the built-in EQ off. The chain accepts one custom filter plug-in. Loading another replaces it. Use the trash icon to remove it.
4. Save your song as an `.openbeat` project. The effect is embedded and works offline. Share the smaller `.obfx` file to share only the filter settings.

## Author a filter in a text editor

Use UTF-8 JSON, up to 16 KiB. This example removes low rumble and adds a broad boost near 3 kHz.

```json
{
  "format": "openbeat-fx/1",
  "name": "Light presence",
  "filters": [
    { "type": "highpass", "hz": 80, "q": 0.7, "db": 0 },
    { "type": "peaking", "hz": 3000, "q": 1, "db": 2 }
  ]
}
```

The name must have 1–48 characters. List 1–8 Web Audio biquad filters in processing order. Supported types are `highpass`, `lowpass`, `peaking`, `lowshelf`, `highshelf`, `notch` and `allpass`. Each stage needs a frequency from 20 to 20,000 Hz, a Q parameter from 0.1 to 12 and a gain from −12 to +12 dB. Use zero gain on filters without a gain control. The sum of positive gains cannot exceed 18 dB. Watch the output level, especially with resonant filters.

Rack intensity blends the custom filter with its dry input. The built-in EQ and reverb automation also follow intensity and stage bypass. Drive, filter and echo stay outside the reorderable rack. These data files run in the browser and desktop editions. There is no native VST or Audio Unit host.
