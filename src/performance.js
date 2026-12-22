import { field, panel, slider, sliders } from "./panels";
import { instruments, stepTime, track, voices } from "./song.js";
import { drumMidi, padFor, partFromEvents } from "./midi.js";
import { preview } from "./audio.js";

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
export function perform(ctx, p, selected, at, add, applySwing) {
  const current = selected && selected.type !== "audio" ? selected : null;
  const box = panel(
    "Perform",
    p.bpm +
      " BPM · Play with touch, computer keys or MIDI. Capture starts on your first note.",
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
      '<div class="takeRow"><span role="status" id="count">Ready · 1/16 grid</span><div class="panelbuttons"><button class="raised" id="armTake">Capture</button><button id="resetTake" disabled>Clear</button><button class="primary" id="addTake" disabled>Add take</button></div></div>',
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
  const held = new Map();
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
  function refresh() {
    get("count").textContent =
      (armed ? "●  " : "") +
      (events.length
        ? events.length +
          (events.length === 1 ? " note" : " notes") +
          " · 1/16 grid"
        : armed
          ? "Play to start"
          : "Ready · 1/16 grid");
    get("armTake").textContent = armed ? "Stop" : "Capture";
    get("armTake").disabled = !armed && events.length > 0;
    get("resetTake").disabled = get("addTake").disabled = !events.length;
    instrument.disabled = armed || events.length > 0;
  }
  function down(id, note, velocity = +get("velocity").value) {
    if (held.has(id)) return;
    if (ctx.state === "suspended") ctx.resume();
    const row = padFor(note);
    const key = surface.querySelector(
      '[data-tone="' + (drums ? drumMidi[row] : note) + '"]',
    );
    key?.classList.add("pressed");
    preview(ctx, voice, drums ? row : note, (p.master * velocity) / 100);
    let event;
    if (armed) {
      first ??= ctx.currentTime;
      const start = (ctx.currentTime - first) / stepTime(p);
      event = { note, start, end: start + 1, velocity };
      events.push(event);
      refresh();
    }
    held.set(id, { key, event });
  }
  function up(id) {
    const item = held.get(id);
    if (!item) return;
    item.key?.classList.remove("pressed");
    if (item.event) item.event.end = (ctx.currentTime - first) / stepTime(p);
    held.delete(id);
  }
  function releaseAll() {
    for (const id of held.keys()) up(id);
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
    const i = (drums ? "12345" : letters).indexOf(e.key.toLowerCase());
    if (i < 0) return;
    e.preventDefault();
    if (!e.repeat) down(e.code, +surface.children[i].dataset.tone);
  };
  box.onkeyup = (e) => up(e.code);
  window.addEventListener("blur", releaseAll);
  const inputs = new Set();
  function updateDevices() {
    for (const input of inputs) input.onmidimessage = null;
    inputs.clear();
    for (const input of access.inputs.values()) {
      if (input.state !== "connected") continue;
      inputs.add(input);
      input.onmidimessage = ({ data: [status, n, v] }) => {
        const kind = status >> 4,
          id = input.id + "-" + (status & 15) + "-" + n;
        if (kind === 8 || kind === 9) up(id);
        if (kind === 9 && v > 0) down(id, n, v);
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
    if (access) access.onstatechange = null;
    for (const input of inputs) input.onmidimessage = null;
    window.removeEventListener("blur", releaseAll);
  });
  get("armTake").onclick = () => {
    releaseAll();
    armed = !armed;
    refresh();
  };
  get("resetTake").onclick = () => {
    releaseAll();
    armed = false;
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
    releaseAll();
    try {
      const row = partFromEvents(voice.type, events, at);
      row.swing = +get("swing").value;
      add([row]);
      box.close();
    } catch (error) {
      get("count").textContent = error.message;
    }
  };
}
