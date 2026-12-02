import { skinFor } from "../shared.mjs";
import townSquare from "./town-square.mjs";

import larder from "./larder.mjs";
import dresser from "./dresser.mjs";

export const scenes = { "town-square": townSquare, larder, dresser };
const defaultScene = { songs: "town-square", ai: "larder", foods: "dresser" };

export function calendarScene(calendar) {
  const name = calendar.scene ?? defaultScene[skinFor(calendar)];
  return { name, scene: scenes[name] };
}

// The artwork and coordinates never read calendar manifests or day contents.
export function sceneSvg(scene, theme) {
  const motion = `<style>
    .flake{animation:fall linear infinite}
    @keyframes fall{from{transform:translateY(-40px)}to{transform:translateY(840px)}}
    .twinkle{animation:tw 3s ease-in-out infinite}
    @keyframes tw{50%{opacity:.35}}
    @media(prefers-reduced-motion:reduce){.flake{display:none}.twinkle{animation:none}}
  </style>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">${motion}${scene.draw(theme, "g2-")}</svg>`;
}

export function slotStyles(name, scene) {
  const rules = scene.slots.map(([, x, y, width, height, shape, day]) => {
    const half = x >= 600;
    const radius = shape === "round" ? "50%" : shape === "arch"
      ? `50% 50% 3px 3px / ${width / (2 * height) * 100}% ${width / (2 * height) * 100}% 3px 3px` : "3px";
    return `.poster-${name} [data-slot="${day}"] {
      --slot-x: ${x / 12}%; --slot-y: ${y / 8}%;
      --slot-w: ${width / 12}%; --slot-h: ${height / 8}%; --slot-radius: ${radius};
      --fold-x: ${(x % 600) / 6}%; --fold-y: calc(${(y + (half ? 800 : 0)) / 6}cqw${half ? " + var(--fold-gap)" : ""});
      --fold-w: ${width / 6}%; --fold-h: ${height / 6}cqw;
    }`;
  });
  return `.poster-${name} { --scene-light: url("/static/${name}-light.svg"); --scene-dark: url("/static/${name}-dark.svg"); }\n${rules.join("\n")}`;
}
