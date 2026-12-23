import { field, panel, slider, sliders } from "./panels";
import { instruments, track, voices } from "./song.js";
import { clock, barSteps, beatSteps } from "./timing";
import {
  applyControllers,
  controllerValue,
  drumMidi,
  padFor,
  partFromEvents,
} from "./midi.js";
import { preview, schedule } from "./audio.js";

const letters = "awsedftgyhujk";
const labels = [
  "C",
  "C♯",
  "D",
  "D♯",
  "E",
  "F",
  "F♯",
  "G",
  "G♯",
  "A",
  "A♯",
  "B",
  "C",
];
const options = ["keys", "bass", "lead", "pad", "drums"].map((type) => [
  type,
  instruments[type][0],
]);
export function perform(ctx, p, selected, at, add, applySwing, metro) {
  const current = selected && selected.type !== "audio" ? selected : null;
  const box = panel(
    "Perform",
    Math.round(15 / clock(p).unit(at)) +
      " BPM · " +
      (p.meter ?? "4/4") +
      " · Play with touch, computer keys or MIDI. Hold Shift or use CC64 for sustain. Capture CC7 volume, CC10 pan, CC74 filter, CC91 reverb and CC94 echo.",
    '<div class="fields">' +
      field("instrument", "Instrument", options, current?.type ?? "keys") +
      field(
        "octave",
        "Octave",
        [1, 2, 3, 4, 5, 6].map((n) => [n, "C" + n + " – C" + (n + 1)]),
        current?.type === "bass" ? 2 : 4,
      ) +
      slider("velocity", "Velocity", 1, 127, 100) +
      slider("swing", "Swing", 0, 65, current?.swing ?? 0, "%") +
      "</div>" +
      '<div class="playSurface"></div><div class="panelbuttons"><button id="connectMidi" class="raised">Connect MIDI</button><span id="devices"></span>' +
      (current
        ? '<button class="raised" id="setSwing">Apply swing to selected track</button>'
        : "") +
      "</div>" +
      '<div class="takePulse"><span id="sustain">Sustain</span><div id="beatLights"></div></div><label class="check"><input type="checkbox" id="overdub" ' +
      (p.tracks.length ? "" : "disabled") +
      ">Play arrangement during capture · bar " +
      (1 + Math.floor(at / barSteps(p))) +
      ", step " +
      (1 + (at % barSteps(p))).toFixed(2).replace(/\.00$/, "") +
      '</label><small id="captureHint">Start on your first note. Add take creates a new track.</small><div class="takeRow"><span role="status" id="count">Ready · 1/16 grid</span><div class="panelbuttons"><button class="raised" id="armTake">Capture</button><button id="resetTake" disabled>Clear</button><button class="primary" id="addTake" disabled>Add take</button></div></div>',
  );
  sliders(box);
  const get = (id) => box.querySelector("#" + id);
  const instrument = get("instrument"),
    octave = get("octave"),
    surface = box.querySelector(".playSurface");
  let voice,
    drums,
    armed = false,
    first = null,
    events = [],
    access;
  const held = new Map(),
    pedal = new Set();
  const map = clock(p),
    startSeconds = map.seconds(at);
  let backing,
    timer,
    controls = [];
  const bus = ctx.createGain(),
    pan = ctx.createStereoPanner();
  bus.connect(pan).connect(ctx.destination);
  const position = () =>
    map.step(startSeconds + Math.max(0, ctx.currentTime - first)) - at;
  function stopCapture() {
    releaseAll();
    backing?.stop();
    backing = null;
    clearInterval(timer);
    armed = false;
    if (!events.length) {
      controls = [];
      first = null;
    }
    refresh();
  }
  get("overdub").onchange = () => {
    get("captureHint").textContent = get("overdub").checked
      ? "Capture starts at the playhead. Stop when finished. The backing plays once."
      : "Start on your first note. Add take creates a new track.";
  };
  function layout() {
    releaseAll();
    voice = track(instrument.value, true);
    drums = voice.type === "drums";
    octave.disabled = drums;
    surface.classList.toggle("pads", drums);
    let whites = 0;
    surface.innerHTML = (drums ? voices : labels)
      .map((label, i) => {
        const black = label.includes("♯");
        const shortcut = drums ? i + 1 : letters[i].toUpperCase();
        const note = drums ? drumMidi[i] : 12 * (1 + Number(octave.value)) + i;
        const style = black ? 'style="left:' + whites * 12.5 + '%"' : "";
        if (!black) whites++;
        return (
          '<button data-tone="' +
          note +
          '" ' +
          style +
          ' class="' +
          (black ? "sharp" : "") +
          '"><b>' +
          label +
          "</b><span>" +
          shortcut +
          "</span></button>"
        );
      })
      .join("");
  }
  const lights = get("beatLights");
  lights.innerHTML = "<i></i>".repeat(barSteps(p) / beatSteps(p));
  function refresh() {
    const step = at + (backing ? position() : 0);
    for (const [i, light] of [...lights.children].entries())
      light.classList.toggle(
        "lit",
        !!backing && i === Math.floor((step % barSteps(p)) / beatSteps(p)),
      );
    get("count").textContent =
      (armed ? "●  " : "") +
      (events.length
        ? events.length +
          (events.length === 1 ? " note" : " notes") +
          " · 1/16 grid"
        : armed
          ? "Play to start"
          : "Ready · 1/16 grid");
    if (backing)
      get("count").textContent =
        "● Bar " +
        (1 + Math.floor(step / barSteps(p))) +
        " · " +
        Math.round(15 / map.unit(step)) +
        " BPM" +
        " · " +
        events.length +
        (events.length === 1 ? " note" : " notes");
    get("overdub").disabled = !p.tracks.length || armed || events.length > 0;
    get("armTake").textContent = armed ? "Stop" : "Capture";
    get("armTake").disabled = !armed && events.length > 0;
    get("resetTake").disabled = get("addTake").disabled = !events.length;
    instrument.disabled = armed || events.length > 0;
  }
  function down(id, note, velocity = +get("velocity").value, channel) {
    if (held.get(id)?.sustained) up(id, true);
    if (held.has(id)) return;
    if (ctx.state === "suspended") ctx.resume();
    const row = padFor(note);
    const key = surface.querySelector(
      '[data-tone="' + (drums ? drumMidi[row] : note) + '"]',
    );
    key?.classList.add("pressed");
    const release = preview(
      ctx,
      voice,
      drums ? row : note,
      (p.master * velocity) / 100,
      bus,
    );
    let event;
    if (armed) {
      first ??= ctx.currentTime;
      const start = position();
      event = { note, start, end: start + 1, velocity };
      events.push(event);
      refresh();
    }
    held.set(id, { key, event, channel, release });
  }
  function up(id, force = false) {
    const item = held.get(id);
    if (!item) return;
    if (!force && !drums && pedal.has(item.channel)) {
      item.sustained = true;
      return;
    }
    item.key?.classList.remove("pressed");
    item.release?.();
    if (item.event) item.event.end = position();
    held.delete(id);
  }
  function sustain(channel, on) {
    if (on) pedal.add(channel);
    else {
      pedal.delete(channel);
      for (const [key, item] of held)
        if (item.channel === channel && item.sustained) up(key, true);
    }
    get("sustain").classList.toggle("lit", !!pedal.size);
  }
  function releaseAll() {
    pedal.clear();
    get("sustain").classList.remove("lit");
    for (const id of held.keys()) up(id, true);
  }
  instrument.onchange = () => {
    octave.value = instrument.value === "bass" ? 2 : 4;
    layout();
  };
  octave.onchange = layout;
  layout();
  surface.onpointerdown = (e) => {
    const key = e.target.closest("button");
    if (!key) return;
    key.setPointerCapture(e.pointerId);
    down(e.pointerId, +key.dataset.tone);
  };
  surface.onlostpointercapture =
    surface.onpointercancel =
    surface.onpointerup =
      (e) => up(e.pointerId);
  surface.onclick = (e) => {
    const key = e.target.closest("button");
    if (key && e.detail === 0) {
      down("accessible", +key.dataset.tone);
      up("accessible");
    }
  };
  box.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Shift") return sustain(undefined, true);
    const i = (drums ? "12345" : letters).indexOf(e.key.toLowerCase());
    if (i < 0) return;
    e.preventDefault();
    if (!e.repeat) down(e.code, +surface.children[i].dataset.tone);
  };
  box.onkeyup = (e) =>
    e.key === "Shift" ? sustain(undefined, false) : up(e.code);
  window.addEventListener("blur", releaseAll);
  const inputs = new Set();
  function updateDevices() {
    releaseAll();
    for (const input of inputs) input.onmidimessage = null;
    inputs.clear();
    for (const input of access.inputs.values()) {
      if (input.state !== "connected") continue;
      inputs.add(input);
      input.onmidimessage = ({ data: [status, n, v] }) => {
        const kind = status >> 4,
          channel = input.id + "-" + (status & 15),
          id = channel + "-" + n;
        if (kind === 11) {
          if (n === 64) {
            sustain(channel, v >= 64);
          } else if (n === 120 || n === 123) {
            sustain(channel, false);
            for (const [key, item] of held)
              if (item.channel === channel) up(key, true);
          } else if (controllerValue(n, v)) {
            const [key, value] = controllerValue(n, v);
            const param = key === "volume" ? bus.gain : pan.pan;
            if (key === "volume" || key === "pan")
              param.setTargetAtTime(
                key === "volume" ? value / voice.volume : value,
                ctx.currentTime,
                0.01,
              );
            if (armed) controls.push([first === null ? 0 : position(), n, v]);
          }
        } else if (kind === 9 && v > 0) {
          up(id, true);
          down(id, n, v, channel);
        } else if (kind === 8 || kind === 9) up(id);
      };
    }
    get("devices").textContent = inputs.size
      ? inputs.size + " connected"
      : "Waiting for device";
  }
  get("connectMidi").onclick = async () => {
    if (!navigator.requestMIDIAccess) {
      get("devices").textContent = "Web MIDI unavailable in this browser";
      return;
    }
    get("connectMidi").disabled = true;
    try {
      access = await navigator.requestMIDIAccess({ sysex: false });
      if (!box.open) return;
      access.onstatechange = updateDevices;
      updateDevices();
    } catch {
      get("connectMidi").disabled = false;
      get("devices").textContent = "MIDI access denied";
    }
  };
  box.addEventListener("close", () => {
    stopCapture();
    bus.disconnect();
    pan.disconnect();
    if (access) access.onstatechange = null;
    for (const input of inputs) input.onmidimessage = null;
    window.removeEventListener("blur", releaseAll);
  });
  get("armTake").onclick = () => {
    if (armed) return stopCapture();
    releaseAll();
    ctx.resume();
    armed = true;
    if (get("overdub").checked) {
      backing = schedule(ctx, p, startSeconds, metro, false);
      first = backing.when;
      timer = setInterval(refresh, 120);
    }
    refresh();
  };
  get("resetTake").onclick = () => {
    stopCapture();
    controls = [];
    events = [];
    first = null;
    refresh();
  };
  if (current)
    get("setSwing").onclick = () => {
      applySwing(+get("swing").value);
      get("setSwing").textContent = "Applied to " + current.name;
    };
  get("addTake").onclick = () => {
    stopCapture();
    try {
      const row = partFromEvents(voice.type, events, at);
      applyControllers(row, controls, at);
      row.swing = +get("swing").value;
      add([row]);
      box.close();
    } catch (error) {
      get("count").textContent = error.message;
    }
  };
}
