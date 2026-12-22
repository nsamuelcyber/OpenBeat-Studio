import source from "./live-dsp.js?raw";
import { field, slider, panel, sliders } from "./panels";
import { names, label, scales } from "./voice";
import { microphone, recording } from "./recording";
import { icon } from "./view";

export const live = {
  enabled: false,
  print: false,
  root: 0,
  scale: "Chromatic",
  amount: 90,
  speed: 12,
  volume: 25,
};
const modules = new WeakMap();
function config(f) {
  return {
    allowed: scales[f.scale].map((n) => (n + f.root) % 12),
    amount: f.amount,
    speed: f.speed,
  };
}
export function pitchText({ hz, target }) {
  return hz ? Math.round(hz) + " Hz → " + label(target) : "Listening…";
}
export async function monitor(ctx, stream, f, onPitch, onError) {
  if (!ctx.audioWorklet)
    throw Error("Live Tune needs a browser with AudioWorklet support.");
  if (!modules.has(ctx)) {
    const url =
      "data:text/javascript;charset=utf-8," + encodeURIComponent(source);
    modules.set(
      ctx,
      ctx.audioWorklet.addModule(url).catch((e) => {
        modules.delete(ctx);
        throw e;
      }),
    );
  }
  await modules.get(ctx);
  const mic = ctx.createMediaStreamSource(stream);
  const tuner = new AudioWorkletNode(ctx, "openbeat-live", {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [1],
    channelCount: 1,
    channelCountMode: "explicit",
    processorOptions: config(f),
  });
  const volume = ctx.createGain();
  volume.gain.value = f.volume / 100;
  const take = f.print ? ctx.createMediaStreamDestination() : null;
  if (take) tuner.connect(take);
  mic.connect(tuner).connect(volume).connect(ctx.destination);
  tuner.port.onmessage = (e) => onPitch(e.data);
  tuner.onprocessorerror = onError;
  return {
    stream: take?.stream ?? stream,
    set(next) {
      tuner.port.postMessage(config(next));
      volume.gain.setTargetAtTime(next.volume / 100, ctx.currentTime, 0.008);
    },
    mute(muted) {
      volume.gain.setTargetAtTime(
        muted ? 0 : f.volume / 100,
        ctx.currentTime,
        0.005,
      );
    },
    close() {
      mic.disconnect();
      tuner.disconnect();
      volume.disconnect();
      tuner.port.postMessage({ stop: true });
      tuner.port.close();
      take?.stream.getTracks().forEach((t) => t.stop());
    },
  };
}
export function livePanel(audio, refresh) {
  const box = panel(
    "Live Tune",
    "Wear headphones to prevent feedback. Start with the monitor level low.",
    `<div class="monitor-display"><div>${icon("Headphones", 25)}<strong id="liveRead">Mic off</strong></div><meter min="0" max="1" value="0" id="micMeter"></meter><button id="checkMic" class="raised">Test mic</button></div>
 <div class="fields">
 ${field(
   "liveKey",
   "Key",
   names.map((s, i) => [i, s]),
   live.root,
 )}
 ${field("liveScale", "Scale", Object.keys(scales), live.scale)}
 ${slider("liveAmount", "Pitch correction", 0, 100, live.amount, "%")}
 ${slider("liveSpeed", "Retune time", 0, 150, live.speed, " ms")}
 ${slider("liveVolume", "Headphone level", 0, 100, live.volume, "%")}
 ${field(
   "capture",
   "Save take as",
   [
     [0, "Original voice"],
     [1, "Tuned voice"],
   ],
   +live.print,
 )}
 </div>
 <p id="liveHelp">Hear your tuned voice during count-in and recording. The headphone level is independent of the saved take. Wired headphones minimize delay.</p>
 <div class="panelbuttons"><button id="disableLive">Turn off</button><button class="primary" id="enableLive">Enable for recording</button></div>`,
  );
  const $ = (id) => box.querySelector("#" + id);
  sliders(box);
  const get = () => ({
    enabled: true,
    root: +$("liveKey").value,
    scale: $("liveScale").value,
    amount: +$("liveAmount").value,
    speed: +$("liveSpeed").value,
    volume: +$("liveVolume").value,
    print: !!+$("capture").value,
  });
  let active,
    stream,
    token = 0;
  function stop() {
    token++;
    active?.close();
    active = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    $("checkMic").textContent = "Test mic";
    $("liveRead").textContent = "Mic off";
    $("micMeter").value = 0;
  }
  box.addEventListener("close", stop);
  box.oninput = () => active?.set(get());
  $("checkMic").onclick = async () => {
    if (active || stream || $("checkMic").textContent !== "Test mic") {
      stop();
      return;
    }
    const id = ++token;
    $("checkMic").textContent = "Cancel";
    try {
      const ctx = audio(),
        mic = await microphone(recording.device);
      if (!box.open || id !== token) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = mic;
      const node = await monitor(
        ctx,
        mic,
        { ...get(), print: false },
        (m) => {
          $("liveRead").textContent = pitchText(m);
          $("micMeter").value = Math.min(1, m.level * 4);
        },
        () => {
          stop();
          $("liveHelp").textContent =
            "The live processor stopped. Try closing other audio apps.";
        },
      );
      if (!box.open || id !== token) {
        node.close();
        return;
      }
      active = node;
      $("checkMic").textContent = "Stop test";
    } catch (e) {
      if (token === id) {
        stop();
        $("liveHelp").textContent = "Mic test unavailable. " + e.message;
      }
    }
  };
  $("enableLive").onclick = () => {
    stop();
    Object.assign(live, get());
    box.close();
    refresh();
  };
  $("disableLive").onclick = () => {
    stop();
    live.enabled = false;
    box.close();
    refresh();
  };
}
