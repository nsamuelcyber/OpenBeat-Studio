import { panel, slider, sliders } from "./panels";
import { duration as elapsed } from "./timing";
import { crossfade } from "./song";
export function clipPanel(p, t, c, change) {
  const duration = elapsed(p, c.start, c.length);
  const box = panel(
    "Clip gain & fades",
    c.name + " · " + duration.toFixed(2) + " s",
    slider("clipLevel", "Gain", -48, 12, c.gainDb ?? 0, " dB", 0.5) +
      '<div class="fields">' +
      slider(
        "fadeIn",
        "Fade in",
        0,
        100,
        Math.round((c.fadeIn || 0) * 100),
        "%",
      ) +
      slider(
        "fadeOut",
        "Fade out",
        0,
        100,
        Math.round((c.fadeOut || 0) * 100),
        "%",
      ) +
      "</div>" +
      '<label class="check"><input id="cross" type="checkbox">Crossfade overlapping clips on this track</label><p>For a crossfade, overlap the end of one clip with the start of another.</p><div class="panelbuttons"><button class="primary" id="saveFades">Apply</button></div>',
  );
  sliders(box);
  box.querySelector("#saveFades").onclick = () => {
    const get = (id) => +box.querySelector("#" + id).value;
    change(() => {
      c.gainDb = get("clipLevel");
      c.fadeIn = get("fadeIn") / 100;
      c.fadeOut = get("fadeOut") / 100;
      if (box.querySelector("#cross").checked) crossfade(t, c);
    });
    box.close();
  };
}
