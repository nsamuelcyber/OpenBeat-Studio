import { barSteps } from "./timing.js";
import {
  activeLane,
  parameters,
  valueAt,
  manualValue,
  movePoints,
} from "./automation.js";
import { icon, esc } from "./view";
import { clamp } from "./song.js";
import "./automation.css";

function label(key, v) {
  if (key === "filter") return Math.round(v) + " Hz";
  if (["low", "mid", "high"].includes(key)) return +v.toFixed(1) + " dB";
  if (key === "reverb") return Math.round(v) + "%";
  const pct = Math.round(100 * v);
  if (key === "pan")
    return pct === 0 ? "Center" : Math.abs(pct) + (pct < 0 ? " L" : " R");
  return pct + "%";
}
function plot(el, t, key, points, steps, selected) {
  const [, lo, hi] = parameters[key];
  const pct = (v) => (100 * (hi - v)) / (hi - lo);
  const path = [
    [0, points[0]?.[1] ?? manualValue(t, key)],
    ...points,
    [steps, points.at(-1)?.[1] ?? manualValue(t, key)],
  ]
    .map(([s, v]) => (1000 * s) / steps + "," + pct(v))
    .join(" ");
  el.innerHTML =
    '<svg viewBox="0 0 1000 100" preserveAspectRatio="none"><polygon points="0,100 ' +
    path +
    ' 1000,100" fill="currentColor" opacity=".09"/><polyline points="' +
    path +
    '" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>' +
    points
      .map(
        ([x, y], i) =>
          '<i class="' +
          (selected?.has(i) ? "picked" : "") +
          '" data-point="' +
          i +
          '" title="' +
          label(key, y) +
          '" style="left:' +
          (100 * x) / steps +
          "%;top:" +
          pct(y) +
          '%"></i>',
      )
      .join("");
}
export function mountLanes({
  p,
  u,
  bars,
  change,
  draw,
  snap,
  current,
  locked,
}) {
  const steps = bars * barSteps(p),
    updates = [];
  u.laneKeys ??= new Map();
  const tracks = new Map(p.tracks.map((t) => [t.id, t]));
  for (const slider of document.querySelectorAll(
    ".arrangement input[data-key],#dock input[data-key]",
  )) {
    const t =
      tracks.get(slider.closest("[data-track]")?.dataset.track) ?? current;
    const k = slider.dataset.key,
      points = t && activeLane(t, k);
    if (!points) continue;
    slider.disabled = true;
    slider.title = "Controlled by automation · Press A to edit or bypass";
    slider.classList.add("automated");
    updates.push((step) => {
      const v = valueAt(points, step);
      slider.value = v;
      slider.style.setProperty(
        "--fill",
        ((v - slider.min) * 100) / (slider.max - slider.min) + "%",
      );
      if (slider.previousElementSibling?.tagName === "OUTPUT")
        slider.previousElementSibling.value = label(k, v);
    });
  }
  if (u.automation)
    for (const trackRow of document.querySelectorAll(".lane")) {
      const t = tracks.get(trackRow.dataset.track);
      const key =
        u.laneKeys.get(t.id) ??
        Object.keys(t.automation ?? {}).find(
          (k) => t.automation[k].points.length,
        ) ??
        "volume";
      const lane = t.automation?.[key] ?? { points: [], bypass: false };
      const points = lane.points;
      const [, lo, hi] = parameters[key];
      const row = document.createElement("div");
      row.className = "autoRow" + (lane.bypass ? " bypass" : "");
      row.style.setProperty("--color", t.color);
      row.innerHTML =
        '<div class="labels"><div><select aria-label="Automate ' +
        esc(t.name) +
        '">' +
        Object.entries(parameters)
          .map(
            ([k, [name]]) =>
              '<option value="' +
              k +
              '" ' +
              (k === key ? "selected" : "") +
              ">" +
              name +
              (t.automation?.[k]?.points.length ? " •" : "") +
              "</option>",
          )
          .join("") +
        "</select><output></output></div><div>" +
        '<button class="laneEnable" aria-pressed="' +
        !lane.bypass +
        '" title="Bypass or enable lane">' +
        (lane.bypass ? "Bypass" : "On") +
        "</button>" +
        '<button class="erase" aria-label="Erase points" title="Erase points" aria-pressed="false">' +
        icon("Minus", 15) +
        "</button>" +
        '<button class="groupPoints" title="Select multiple points, then drag together" aria-label="Select multiple points" aria-pressed="false">Select</button>' +
        '<button class="clearCurve" aria-label="Clear lane" title="Clear lane">' +
        icon("Trash2", 14) +
        '</button></div></div><div class="grid autoGrid"><div class="curve"></div></div>';
      trackRow.after(row);
      const get = (s) => row.querySelector(s);
      const graph = get(".curve"),
        out = get("output");
      let editing = false;
      plot(graph, t, key, points, steps);
      updates.push((step) => {
        if (!editing)
          out.value = label(
            key,
            points.length ? valueAt(points, step) : manualValue(t, key),
          );
      });
      if (locked) {
        for (const el of row.querySelectorAll("button,select"))
          el.disabled = true;
        continue;
      }
      function store(next, bypass = false) {
        change(() => {
          t.automation ??= {};
          if (next.length) t.automation[key] = { points: next, bypass };
          else delete t.automation[key];
        });
      }
      get("select").onchange = (e) => {
        u.laneKeys.set(t.id, e.target.value);
        draw();
      };
      get(".laneEnable").disabled = get(".clearCurve").disabled =
        !points.length;
      get(".laneEnable").onclick = () => store(points, !lane.bypass);
      const selected = new Set(),
        group = get(".groupPoints"),
        clear = get(".clearCurve");
      function showSelection() {
        group.textContent = selected.size
          ? String(selected.size) + " selected"
          : "Select";
        group.setAttribute(
          "aria-pressed",
          row.classList.contains("selecting") || selected.size > 0,
        );
        clear.title = selected.size ? "Delete selected points" : "Clear lane";
        clear.setAttribute("aria-label", clear.title);
        plot(graph, t, key, points, steps, selected);
      }
      group.disabled = !points.length;
      group.onclick = () => {
        if (selected.size || row.classList.contains("selecting")) {
          row.classList.remove("selecting");
          selected.clear();
        } else {
          row.classList.add("selecting");
          row.classList.remove("erasing");
          get(".erase").setAttribute("aria-pressed", false);
        }
        showSelection();
      };
      clear.onclick = () =>
        store(
          selected.size ? points.filter((_, i) => !selected.has(i)) : [],
          lane.bypass,
        );
      get(".erase").onclick = (e) => {
        row.classList.remove("selecting");
        selected.clear();
        showSelection();
        e.currentTarget.setAttribute(
          "aria-pressed",
          row.classList.toggle("erasing"),
        );
      };
      const grid = get(".autoGrid");
      grid.oncontextmenu = (e) => e.preventDefault();
      grid.onpointerdown = (e) => {
        if (!e.isPrimary) return;
        const idx = Number(e.target.dataset.point);
        if (e.button === 2 || e.altKey || row.classList.contains("erasing")) {
          if (Number.isInteger(idx))
            store(
              points.filter((_, i) => i !== idx),
              lane.bypass,
            );
          return;
        }
        if (e.button !== 0) return;
        e.stopPropagation();
        const multi =
          e.shiftKey ||
          e.ctrlKey ||
          e.metaKey ||
          row.classList.contains("selecting");
        if (multi && !Number.isInteger(idx)) {
          selected.clear();
          showSelection();
          return;
        }
        if (multi && !selected.has(idx)) {
          selected.add(idx);
          showSelection();
          return;
        }
        const grouped = selected.has(idx);
        if (!grouped && selected.size) {
          selected.clear();
          showSelection();
        }
        grid.setPointerCapture(e.pointerId);
        editing = true;
        const rect = graph.getBoundingClientRect();
        let next;
        function move(ev) {
          if (grouped) {
            const dx = ev.clientX - e.clientX,
              dy = e.clientY - ev.clientY;
            if (Math.hypot(dx, dy) < 3 && !next) return;
            const delta =
              Math.sign(dx) * snap((Math.abs(dx) * steps) / rect.width);
            next = movePoints(
              points,
              selected,
              delta,
              Math.round((dy * (hi - lo) * 100) / rect.height) / 100,
              lo,
              hi,
              Math.min(65536, steps),
            );
            plot(graph, t, key, next, steps, selected);
            out.value = label(key, next[idx][1]);
            return;
          }
          const x = clamp(
            snap(((ev.clientX - rect.left) * steps) / rect.width),
            0,
            Math.min(65536, steps),
          );
          const y = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1);
          const v =
            key === "filter"
              ? Math.round(lo + y * (hi - lo))
              : Math.round(100 * (lo + y * (hi - lo))) / 100;
          next = points
            .filter(([s], i) => i !== idx && s !== x)
            .concat([[x, v]])
            .sort((a, b) => a[0] - b[0]);
          plot(graph, t, key, next, steps);
          out.value = label(key, v);
        }
        if (!Number.isInteger(idx)) move(e);
        grid.onpointermove = move;
        let cancelled = false;
        grid.onpointercancel = () => {
          cancelled = true;
          next = null;
        };
        grid.onlostpointercapture = () => {
          grid.onpointermove = null;
          editing = false;
          if (next) store(next, lane.bypass);
          else {
            if (grouped && !cancelled) selected.delete(idx);
            showSelection();
          }
        };
      };
    }
  return (step) => {
    for (const update of updates) update(step);
  };
}
