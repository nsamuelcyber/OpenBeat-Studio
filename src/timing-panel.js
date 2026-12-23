import { panel, field } from "./panels";
import { barSteps, clock, meters } from "./timing";
import { end } from "./song";
import "./timing.css";

export function timingPanel(p, at, apply) {
  const box = panel(
    "Tempo & time signature",
    "Set the meter for the whole song. Tempo changes start on a sixteenth and hold until the next point.",
    '<div class="fields">' +
      field("meter", "Time signature", meters, p.meter ?? "4/4") +
      '<label>Starting BPM<input type="number" id="initialBpm" min="40" max="240" value="' +
      p.bpm +
      '"></label></div>' +
      '<div id="tempoChart"></div><div class="tempoEntry"><label>Bar<input id="tempoBar" type="number" min="1"></label><label>Step in bar<input id="tempoStep" type="number" min="1"></label><label>BPM<input id="tempoBpm" type="number" min="40" max="240"></label><button class="raised" id="setTempo">Set tempo</button></div>' +
      '<div id="tempoList"></div><small id="tempoHint" role="status"></small><div class="panelbuttons"><button id="resetTempo">Clear changes</button><button id="applyTiming" class="primary">Apply timing</button></div>',
  );
  const get = (id) => box.querySelector("#" + id);
  let changes = new Map(p.tempos);
  const size = () => barSteps({ meter: get("meter").value });
  const points = () => [...changes].sort((a, b) => a[0] - b[0]);
  const hint = (text) => (get("tempoHint").textContent = text);
  function entry(step, bpm) {
    get("tempoBar").value = Math.floor(step / size()) + 1;
    get("tempoStep").value = 1 + (step % size());
    get("tempoStep").max = size();
    get("tempoBpm").value = bpm;
  }
  function draw() {
    const list = points(),
      total = Math.max(end(p), (list.at(-1)?.[0] ?? 0) + size());
    const bpm = +get("initialBpm").value;
    const x = (s) => (600 * s) / total,
      y = (b) => 87 - (b - 40) * 0.38;
    let d = "M0 " + y(bpm);
    for (const [s, b] of list) d += " H" + x(s) + " V" + y(b);
    get("tempoChart").innerHTML =
      '<svg viewBox="0 0 600 100" role="img" aria-label="Tempo changes from 40 to 240 BPM"><path d="' +
      d +
      ' H600 V100 H0 Z" fill="currentColor" opacity=".10"/><path d="' +
      d +
      ' H600" stroke="currentColor" fill="none" stroke-width="2"/>' +
      list
        .map(
          ([s, b]) =>
            '<circle cx="' +
            x(s) +
            '" cy="' +
            y(b) +
            '" r="4" fill="currentColor"/>',
        )
        .join("") +
      "</svg>";
    get("tempoList").innerHTML = list
      .map(
        ([s, b]) =>
          '<div><button data-edit="' +
          s +
          '">Bar ' +
          (1 + Math.floor(s / size())) +
          " · Step " +
          (1 + (s % size())) +
          "</button><b>" +
          b +
          ' BPM</b><button data-remove="' +
          s +
          '">Remove</button></div>',
      )
      .join("");
    get("resetTempo").disabled = !list.length;
    hint(
      "Quarter-note BPM · " +
        size() +
        " steps per bar. Audio keeps its original speed. Patterns keep their step lengths.",
    );
  }
  const suggest = () =>
    entry(at > 0 ? Math.round(at) : size(), Math.round(15 / clock(p).unit(at)));
  suggest();
  draw();
  get("meter").onchange = () => {
    suggest();
    draw();
  };
  get("initialBpm").oninput = draw;
  get("tempoList").onclick = (e) => {
    const { edit, remove } = e.target.dataset;
    if (edit) {
      entry(+edit, changes.get(+edit));
      get("tempoBpm").focus();
    }
    if (remove) {
      changes.delete(+remove);
      draw();
    }
  };
  get("setTempo").onclick = () => {
    if (
      ["tempoBar", "tempoStep", "tempoBpm"].some(
        (id) => !get(id).value || !get(id).checkValidity(),
      )
    )
      return hint("Enter a valid bar, step and BPM between 40 and 240.");
    const step =
      (+get("tempoBar").value - 1) * size() + +get("tempoStep").value - 1;
    if (step > 65536 || (!changes.has(step) && changes.size >= 1024))
      return hint("Tempo map limit reached.");
    if (step === 0) get("initialBpm").value = get("tempoBpm").value;
    else changes.set(step, +get("tempoBpm").value);
    draw();
  };
  get("resetTempo").onclick = () => {
    changes.clear();
    draw();
  };
  get("applyTiming").onclick = () => {
    if (!get("initialBpm").value || !get("initialBpm").reportValidity()) return;
    try {
      apply({
        meter: get("meter").value,
        bpm: +get("initialBpm").value,
        tempos: points(),
      });
      box.close();
    } catch (error) {
      hint(error.message);
    }
  };
}
