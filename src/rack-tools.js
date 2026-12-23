import MeterWorker from "./loudness-worker.js?worker&inline";
import { renderBuffer } from "./audio";
import { modules, moduleKeys, readEffect } from "./effects";
import { icon, esc } from "./view";
import "./rack.css";

const readings = [
  ["integrated", "Integrated", "LUFS", -36, 0],
  ["momentary", "Max momentary", "LUFS", -36, 0],
  ["peak", "True peak", "dBTP", -18, 3],
  ["sample", "Sample peak", "dBFS", -18, 3],
];
export function rackTabs(master) {
  return (
    '<nav class="rackNav"><button data-tab="tone" aria-pressed="true">Tone</button><button data-tab="chain">Effect chain</button>' +
    (master ? '<button data-tab="levels">Loudness</button>' : "") +
    "</nav>"
  );
}
export function extraPanes(master) {
  return (
    `<div data-pane="chain" hidden>
 <small>Audio flows from top to bottom. Move or bypass a stage, then preview the result.</small>
 <div id="chainList"></div>
 <div class="panelbuttons"><button class="raised" id="loadFx">Load .obfx</button><button id="saveFx">Save EQ as .obfx</button><button id="resetOrder">Reset order</button></div>
 <input type="file" accept=".obfx,.json" hidden id="effectFile">
 <p role="status" id="effectStatus">One custom filter plug-in per chain. Loading a file replaces the current plug-in.</p>
 </div>` +
    (master
      ? `<div data-pane="levels" hidden>
 <div class="readings">${readings.map(([key, name, unit]) => "<div><span>" + name + '</span><div><strong id="reading-' + key + '">—</strong> ' + unit + '</div><div class="meterRail"><i></i></div></div>').join("")}</div>
 <p id="levelHint" role="status">Analyze the whole mix with the current settings, after limiting and before WAV conversion.</p>
 <button class="raised" id="measure">Analyze full mix</button>
 <small>Integrated loudness uses gated 400 ms blocks. True peak is a 4× oversampled estimate. A reading above 0 dBTP indicates possible clipping.</small>
 </div>`
      : "")
  );
}
export function setupRack(box, p, existing, settings, draw, stop) {
  const $ = (id) => box.querySelector("#" + id);
  let effect = existing?.effect,
    order = [...(existing?.order ?? moduleKeys(existing))],
    bypass = new Set(existing?.bypass);
  let worker,
    generation = 0;
  function invalidate() {
    generation++;
    worker?.terminate();
    worker = null;
    if (!$("measure")) return;
    $("measure").disabled = false;
    $("levelHint").textContent =
      "Analyze the whole mix with these settings, after limiting and before WAV conversion.";
    for (const [key] of readings) {
      const el = $("reading-" + key);
      el.textContent = "—";
      el.closest(".readings > div").classList.remove("hot");
      el.closest(".readings > div").querySelector("i").style.width = "0%";
    }
  }
  box.addEventListener("close", invalidate);
  box.addEventListener("input", (e) => {
    if (e.target.type === "range" || e.target.id === "rackPreset") {
      stop();
      invalidate();
    }
  });
  for (const tab of box.querySelectorAll("[data-tab]"))
    tab.onclick = () => {
      for (const b of box.querySelectorAll("[data-tab]"))
        b.setAttribute("aria-pressed", b === tab);
      for (const pane of box.querySelectorAll("[data-pane]"))
        pane.hidden = pane.dataset.pane !== tab.dataset.tab;
    };
  function renderList() {
    $("chainList").innerHTML = order
      .map((key, i) => {
        const name = esc(key === "effect" ? effect.name : modules[key]);
        return (
          '<div class="stage" data-stage="' +
          key +
          '"><span>0' +
          (i + 1) +
          "</span><b>" +
          name +
          "</b>" +
          (key === "effect"
            ? '<button data-action="remove" aria-label="Remove custom effect">' +
              icon("Trash2", 14) +
              "</button>"
            : "") +
          '<button data-action="bypass" aria-label="Enable ' +
          name +
          '" aria-pressed="' +
          !bypass.has(key) +
          '">' +
          (bypass.has(key) ? "Off" : "On") +
          "</button>" +
          '<button data-action="up" aria-label="Move ' +
          name +
          ' up" ' +
          (i ? "" : "disabled") +
          ">" +
          icon("ChevronUp") +
          "</button>" +
          '<button data-action="down" aria-label="Move ' +
          name +
          ' down" ' +
          (i === order.length - 1 ? "disabled" : "") +
          ">" +
          icon("ChevronDown") +
          "</button></div>"
        );
      })
      .join("");
  }
  function changed() {
    stop();
    invalidate();
    renderList();
    draw();
  }
  $("chainList").onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const action = button.dataset.action,
      key = button.closest(".stage").dataset.stage,
      i = order.indexOf(key);
    if (action === "bypass") {
      if (!bypass.delete(key)) bypass.add(key);
    } else if (action === "remove") {
      order.splice(i, 1);
      bypass.delete(key);
      effect = undefined;
    } else {
      const dest = i + (action === "up" ? -1 : 1);
      [order[i], order[dest]] = [order[dest], order[i]];
    }
    $("effectStatus").textContent =
      "Preview the chain, then choose Apply to keep it.";
    changed();
  };
  $("resetOrder").onclick = () => {
    order = moduleKeys({ effect });
    bypass.clear();
    changed();
  };
  $("loadFx").onclick = () => $("effectFile").click();
  $("effectFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 16384)
        throw Error("Choose an effect smaller than 16 KB.");
      effect = readEffect(await file.text());
      if (!order.includes("effect")) order.push("effect");
      bypass.delete("effect");
      $("effectStatus").textContent =
        "Loaded " + effect.name + " · " + effect.filters.length + " stages";
      changed();
    } catch (err) {
      $("effectStatus").textContent =
        err instanceof SyntaxError ? "Invalid OpenBeat FX file." : err.message;
    }
  };
  $("saveFx").onclick = () => {
    const f = settings(),
      filters = [
        ["lowshelf", 180, f.low],
        ["peaking", f.center, f.mid],
        ["highshelf", 5500, f.high],
      ].map(([type, hz, db]) => ({
        type,
        hz,
        q: f.q,
        db: (db * f.intensity) / 100,
      }));
    const json = JSON.stringify(
      { format: "openbeat-fx/1", name: "Custom EQ", filters },
      null,
      2,
    );
    try {
      readEffect(json);
    } catch {
      $("effectStatus").textContent =
        "Reduce total positive EQ gain to 18 dB or less before saving.";
      return;
    }
    const a = document.createElement("a");
    a.download = "OpenBeat-EQ.obfx";
    a.href = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  if ($("measure"))
    $("measure").onclick = async () => {
      stop();
      invalidate();
      const task = generation,
        hint = $("levelHint");
      $("measure").disabled = true;
      hint.textContent = "Rendering the full song…";
      function finish(error) {
        worker?.terminate();
        worker = null;
        $("measure").disabled = false;
        if (error) hint.textContent = error;
      }
      try {
        const audio = await renderBuffer({ ...p, mastering: settings() });
        if (generation !== task || !box.open) return;
        hint.textContent = "Measuring loudness and intersample peaks…";
        worker = new MeterWorker();
        worker.onerror = () => finish("Analysis failed. Try a shorter mix.");
        worker.onmessage = ({ data }) => {
          if (data.error) return finish(data.error);
          for (const [key, , , low, high] of readings) {
            const el = $("reading-" + key),
              v = data[key],
              tile = el.closest(".readings > div");
            el.textContent = Number.isFinite(v) ? v.toFixed(1) : "−∞";
            tile.classList.toggle("hot", key === "peak" && v > 0);
            tile.querySelector("i").style.width =
              Math.max(0, Math.min(100, (100 * (v - low)) / (high - low))) +
              "%";
          }
          hint.textContent =
            data.peak > 0
              ? "Possible clipping. Lower Output and analyze again."
              : !Number.isFinite(data.integrated)
                ? "No blocks above the loudness gate. Check mute, solo and mix length."
                : "Analysis complete · " +
                  audio.duration.toFixed(1) +
                  " seconds · stereo 44.1 kHz";
          finish();
        };
        const channels = [
          audio.getChannelData(0).slice(),
          audio.getChannelData(1).slice(),
        ];
        worker.postMessage(
          { channels, rate: audio.sampleRate },
          channels.map((ch) => ch.buffer),
        );
      } catch (e) {
        if (task === generation) finish(e.message);
      }
    };
  renderList();
  return {
    state: () => ({
      order: [...order],
      bypass: [...bypass],
      ...(effect ? { effect } : {}),
    }),
    invalidate,
    enableEQ() {
      bypass.delete("eq");
      renderList();
    },
  };
}
