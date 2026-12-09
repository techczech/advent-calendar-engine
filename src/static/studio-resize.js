import { stored } from "./preferences.js";

const preference = "advent-video-width";
const step = 2;
const minVideo = 355;
const minReading = 360;

// Drag, keyboard and double-click resizing of the video column. The width is a percentage of the grid, kept per viewer.
// A saved width overrides the Video size preset; picking a preset forgets it.
export function attachVideoResize(studio) {
  const grid = studio.querySelector(".studio-grid");
  const splitter = studio.querySelector("[data-video-splitter]");
  const left = studio.querySelector(".studio-left");
  const presets = studio.querySelector("[data-studio-view=video]");
  const desktop = matchMedia("(min-width: 761px)");
  if (!splitter) return;

  const metrics = () => {
    const style = getComputedStyle(grid);
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const gap = parseFloat(style.columnGap) || 0;
    const width = grid.clientWidth - padding;
    // Round inwards so the pixel limits always hold.
    return { padding, gap, width, min: Math.ceil(minVideo / width * 100), max: Math.floor((width - gap - minReading) / width * 100) };
  };
  const saved = () => Number(stored(preference)) || 0;
  const clamp = (value, { min, max }) => Math.max(min, Math.min(Math.max(min, max), value));

  // The handle sits in the middle of the gap, wherever the stylesheet or a drag put the column edge.
  const place = ({ gap }) => {
    splitter.style.left = left.getBoundingClientRect().right - grid.getBoundingClientRect().left + gap / 2 + "px";
  };

  function paint(value) {
    const limits = metrics();
    splitter.setAttribute("aria-valuemin", limits.min);
    splitter.setAttribute("aria-valuemax", Math.max(limits.min, limits.max));
    if (value === undefined) {
      // No saved width: report the preset's width, and leave the layout to the stylesheet.
      const current = Math.round(left.getBoundingClientRect().width / limits.width * 100);
      splitter.setAttribute("aria-valuenow", clamp(current, limits));
      place(limits);
      return;
    }
    const width = clamp(Math.round(value), limits);
    studio.style.setProperty("--video-width", width);
    studio.classList.add("studio-video-sized");
    splitter.setAttribute("aria-valuenow", width);
    place(limits);
  }

  function set(value, remember = true) {
    const width = clamp(Math.round(value), metrics());
    if (remember) stored(preference, String(width));
    paint(width);
  }

  function reset() {
    stored(preference, "");
    studio.style.removeProperty("--video-width");
    studio.classList.remove("studio-video-sized");
    paint();
  }

  const refresh = () => {
    splitter.hidden = !desktop.matches;
    if (!desktop.matches) return;
    paint(saved() || undefined);
  };

  splitter.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.preventDefault();
    splitter.setPointerCapture(event.pointerId);
    studio.classList.add("studio-resizing");
    // Capture the grid geometry once: the pointer sits in the middle of the gap.
    const { padding, gap, width } = metrics();
    const origin = grid.getBoundingClientRect().left + padding / 2;
    const move = ({ clientX }) => set((clientX - origin - gap / 2) / width * 100, false);
    const end = () => {
      splitter.removeEventListener("pointermove", move);
      splitter.removeEventListener("pointerup", end);
      splitter.removeEventListener("pointercancel", end);
      studio.classList.remove("studio-resizing");
      stored(preference, String(splitter.getAttribute("aria-valuenow")));
    };
    splitter.addEventListener("pointermove", move);
    splitter.addEventListener("pointerup", end);
    splitter.addEventListener("pointercancel", end);
  });
  splitter.addEventListener("keydown", event => {
    const limits = metrics();
    const now = Number(splitter.getAttribute("aria-valuenow"));
    const next = { ArrowLeft: now - step, ArrowRight: now + step, Home: limits.min, End: limits.max }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    set(next);
  });
  splitter.addEventListener("dblclick", reset);
  presets?.addEventListener("change", reset);
  desktop.addEventListener("change", refresh);
  window.addEventListener("resize", refresh);
  refresh();
}
