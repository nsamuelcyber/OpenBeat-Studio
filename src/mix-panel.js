import { rackTabs, extraPanes, setupRack } from "./rack-tools";
import { vocalEQ } from "./vocal-eq";
import { activeLane } from "./automation";
import { flat, presets, presetSettings, filters, match, describe } from "./mix";
import { panel, field, slider, sliders } from "./panels";
import { schedule, bufferFor } from "./audio";
import { clock, duration } from "./timing";
import { stepTime, clamp, end } from "./song";
import { icon } from "./view";

export function rackPanel(ctx, p, t, change, position, clip) {
  const master = !t,
    existing = t ? t.rack : p.mastering;
  const f = existing || flat;
  const box = panel(
    master ? "Mastering" : "Track processing",
    master ? "Shape the final mix before WAV export." : t.name,
    `${rackTabs(master)}<div data-pane="tone"><canvas class="eq" width="1170" height="214"></canvas>
 <div class="fields">${field("rackPreset", "Sound", ["Custom", ...Object.keys(presets)], existing ? "Custom" : "Flat")}${slider("intensity", "Intensity", 0, 100, f.intensity, "%")}</div>
 <div class="fields three">
 ${slider("low", "Bass", -12, 12, f.low, " dB")}${slider("mid", "Midrange", -12, 12, f.mid, " dB")}${slider("high", "Treble", -12, 12, f.high, " dB")}
 ${slider("center", "Mid frequency", 200, 6000, f.center, " Hz", 10)}${slider("q", "Width (Q)", 0.2, 6, f.q, "", 0.1)}${slider("boost", "Output", -12, 12, f.boost, " dB")}
 ${slider("compress", "Compressor", 0, 100, f.compress, "%")}${slider("reverb", "Reverb", 0, 70, f.reverb, "%")}
 </div>
 ${t?.type === "audio" && clip ? '<button id="autoVocal" class="raised">Auto vocal EQ</button>' : ""}
 ${master ? '<input type="file" id="reference" accept="audio/*" hidden><button id="match" class="raised">Match a reference file</button>' : '<div class="prompt"><input id="description" type="text" placeholder="Try warm, bright, vocal, punch, hall, dark or radio" aria-label="Describe the effect"><button class="raised" id="describe">Build preset</button></div>'}
 <p id="rackMessage">${master ? "Reference matching compares three frequency bands over the first 30 seconds." : "Combine descriptive keywords for a locally generated preset."}</p>
 ${t && ["low", "mid", "high", "reverb"].some((k) => activeLane(t, k)) ? "<small>Active automation overrides the corresponding manual knobs. Bypass a lane to hear its manual value.</small>" : ""}
 </div>${extraPanes(master)}
 <div class="panelbuttons"><button id="original">${icon("Play", 14)}Original</button><button class="raised" id="listen">${icon("Headphones", 14)}Preview</button><button id="silence">Stop</button><button class="primary" id="applyRack">Apply</button></div>`,
  );
  const $ = (id) => box.querySelector("#" + id),
    update = sliders(box);
  const values = () => ({
    ...Object.fromEntries(Object.keys(flat).map((k) => [k, +$(k).value])),
    ...tools.state(),
  });
  let preview;
  const stop = () => {
    preview?.stop();
    preview = null;
  };
  const tools = setupRack(box, p, existing, values, draw, stop);
  box.addEventListener("close", stop);
  function draw() {
    const canvas = box.querySelector(".eq"),
      g = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height;
    g.fillStyle = "#131418";
    g.fillRect(0, 0, w, h);
    const config = values();
    const nodes = config.bypass.includes("eq") ? [] : filters(ctx, config);
    const hz = Float32Array.from({ length: w }, (_, i) => 25 * 800 ** (i / w)),
      db = new Float32Array(w),
      mag = new Float32Array(w);
    for (const node of nodes) {
      node.getFrequencyResponse(hz, mag, new Float32Array(w));
      mag.forEach((v, i) => (db[i] += 20 * Math.log10(v)));
    }
    g.fillStyle = "#3a3b43";
    for (let y = 1; y < 6; y++) g.fillRect(0, (y * h) / 6, w, 1);
    g.font = "20px Inter";
    for (const n of [40, 100, 250, 500, 1000, 2500, 5000, 10000]) {
      const x = (Math.log(n / 25) / Math.log(800)) * w;
      g.fillStyle = "#33343b";
      g.fillRect(x, 0, 1, h);
      g.fillStyle = "#a0a3ae";
      g.fillText(n >= 1000 ? n / 1000 + "k" : String(n), x + 4, h - 8);
    }
    g.beginPath();
    db.forEach((v, i) => g.lineTo(i, h / 2 - (v * h) / 36));
    g.strokeStyle = "#bcf976";
    g.lineWidth = 4;
    g.stroke();
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fillStyle = "#bcf97613";
    g.fill();
  }
  function set(params) {
    stop();
    tools.invalidate();
    for (const [k, v] of Object.entries(params)) $(k).value = v;
    update();
    draw();
  }
  box.oninput = (e) => {
    if (e.target.id === "rackPreset") {
      if (e.target.value !== "Custom") set(presetSettings(e.target.value));
    } else if (e.target.type === "range") {
      $("rackPreset").value = "Custom";
      draw();
    }
  };
  if ($("autoVocal"))
    $("autoVocal").onclick = () => {
      try {
        const eq = vocalEQ(
          bufferFor(t, clip),
          clip.offset * stepTime(p),
          duration(p, clip.start, clip.length),
        );
        tools.enableEQ();
        set({ ...eq, intensity: +$("intensity").value || 100 });
        $("rackPreset").value = "Custom";
        $("rackMessage").textContent =
          "EQ suggested from the first 30 seconds or less of this clip. Compare Original and Preview before applying.";
      } catch (error) {
        $("rackMessage").textContent = error.message;
      }
    };
  if (master) {
    $("match").onclick = () => $("reference").click();
    $("reference").onchange = async () => {
      try {
        $("rackMessage").textContent = "Comparing audio…";
        const ref = await ctx.decodeAudioData(
          await $("reference").files[0].arrayBuffer(),
        );
        const offline = new OfflineAudioContext(
          2,
          Math.ceil(Math.min(30, clock(p).seconds(end(p))) * 44100),
          44100,
        );
        schedule(offline, { ...p, mastering: null });
        const [low, mid, high] = match(ref, await offline.startRendering());
        set({ ...flat, low, mid, high });
        $("rackPreset").value = "Custom";
        $("rackMessage").textContent =
          "Applied a three-band estimate. Preview and adjust to taste.";
      } catch (e) {
        $("rackMessage").textContent = e.message;
      }
    };
  } else
    $("describe").onclick = () => {
      const settings = describe($("description").value);
      if (settings) {
        set(settings);
        $("rackPreset").value = "Custom";
        $("rackMessage").textContent = "Keyword preset ready to preview.";
      } else
        $("rackMessage").textContent =
          "Try a sound like “bright vocal with hall”.";
    };
  const hear = (original) => {
    stop();
    ctx.resume();
    const song = {
      ...p,
      tracks: p.tracks.map((r) =>
        r === t ? { ...r, rack: original ? null : values() } : r,
      ),
    };
    if (master) song.mastering = original ? null : values();
    preview = schedule(
      ctx,
      song,
      position >= clock(p).seconds(end(p)) ? 0 : position,
    );
  };
  $("silence").onclick = stop;
  $("original").onclick = () => hear(true);
  $("listen").onclick = () => hear(false);
  $("applyRack").onclick = () => {
    stop();
    change(() => {
      if (master) p.mastering = values();
      else t.rack = values();
    });
    box.close();
  };
  draw();
}
export function autoMix(p, change) {
  const box = panel(
    "Auto balance",
    "Estimate track levels from audio energy and spread supporting tracks across the stereo field.",
    field("focus", "Mix focus", [
      "Balanced",
      "Vocals forward",
      "Beat forward",
      "Wide instruments",
    ]) +
      '<p>Applies new volume and pan settings to nonempty tracks. Undo restores the current mix.</p><div class="panelbuttons"><button class="primary" id="balance">Balance tracks</button></div>',
  );
  box.querySelector("#balance").onclick = () => {
    const mode = box.querySelector("#focus").value;
    change(() => {
      let side = 1;
      for (const t of p.tracks) {
        if (!t.clips.length) continue;
        let power = 0,
          count = 0;
        for (const c of t.clips) {
          const b = bufferFor(t, c, p.bpm),
            gain = 10 ** ((c.gainDb || 0) / 20);
          const start =
            Math.floor(c.offset * stepTime(p) * b.sampleRate) % b.length;
          const len = Math.min(
            b.length,
            (t.type === "audio"
              ? duration(p, c.start, c.length)
              : c.length * stepTime(p)) * b.sampleRate,
          );
          for (let ch = 0; ch < b.numberOfChannels; ch++) {
            const data = b.getChannelData(ch);
            for (let i = 0; i < len; i += Math.ceil(len / 32000)) {
              const v = data[(i + start) % b.length] * gain;
              power += v * v;
              count++;
            }
          }
        }
        if (!power) continue;
        const beat = ["bass", "drums"].includes(t.type),
          voice = t.type === "audio";
        const focus =
          (mode === "Vocals forward" && voice) ||
          (mode === "Beat forward" && beat);
        t.volume = clamp(
          (focus ? 0.155 : beat ? 0.11 : 0.08) / Math.sqrt(power / count),
          0.03,
          1,
        );
        t.pan =
          voice || beat
            ? 0
            : (side *= -1) * (mode === "Wide instruments" ? 0.55 : 0.2);
      }
    });
    box.close();
  };
}
