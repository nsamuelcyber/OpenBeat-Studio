import { esc, icon } from "./view";
export function panel(title, subtitle, content) {
  const el = document.createElement("dialog");
  el.className = "panel";
  el.innerHTML =
    '<div class="dialoghead"><strong>' +
    esc(title) +
    '</strong><button aria-label="Close">' +
    icon("X") +
    "</button></div><small>" +
    esc(subtitle) +
    "</small>" +
    content;
  document.body.append(el);
  el.querySelector("button").onclick = () => el.close();
  el.onclose = () => el.remove();
  el.showModal();
  return el;
}
export function field(name, title, items, selected) {
  return (
    "<label>" +
    title +
    '<select id="' +
    name +
    '">' +
    items
      .map((item) => {
        const [v, text] = Array.isArray(item) ? item : [item, item];
        return (
          '<option value="' +
          esc(v) +
          '" ' +
          (v === selected ? "selected" : "") +
          ">" +
          esc(text) +
          "</option>"
        );
      })
      .join("") +
    "</select></label>"
  );
}
export function slider(id, title, min, max, value, unit = "", step = 1) {
  return `<label>${title}<output>${value}${unit}</output><input type="range" id="${id}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
}
export function sliders(el) {
  function update() {
    el.querySelectorAll("input[type=range]").forEach((v) => {
      v.style.setProperty(
        "--fill",
        (100 * (v.value - v.min)) / (v.max - v.min) + "%",
      );
      v.previousElementSibling.textContent = v.value + v.dataset.unit;
    });
  }
  el.addEventListener("input", update);
  update();
  return update;
}
