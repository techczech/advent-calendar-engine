import { stored } from "./preferences.js";
import { attachMenu } from "./studio-menu.js";

export const songRates = [0.5, 0.75, 1, 1.25];
export const videoRates = [0.75, 1, 1.25, 1.5, 1.75, 2];
export const speedLabel = (rate, language) => rate.toLocaleString(language) + "×";
export const rememberedSpeed = kind => Number(stored(`advent-speed:${kind}`)) || 1;
export const rememberSpeed = (kind, rate) => stored(`advent-speed:${kind}`, String(rate));

export function attachSpeedMenu(studio, language, choose) {
  const button = studio.querySelector("[data-reader-speed]");
  if (!button) return () => {};
  const menu = studio.querySelector("#studio-speed");
  const value = button.querySelector("[data-speed-value]");
  const items = [...menu.querySelectorAll("[data-speed-rate]")];
  attachMenu(button, menu, items, item => choose(Number(item.dataset.speedRate)));

  return (rates, rate) => {
    const label = speedLabel(rate, language);
    if (value.textContent !== label) value.textContent = label;
    button.setAttribute("aria-label", `${menu.getAttribute("aria-label")} · ${label}`);
    for (const item of items) {
      const option = Number(item.dataset.speedRate);
      item.hidden = !rates.includes(option);
      item.ariaChecked = String(option === rate);
    }
    button.disabled = !rates.length;
  };
}
