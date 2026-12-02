import { icon } from "./icons.mjs";
import { escape } from "./shared.mjs";
import { calendarScene } from "./scenes/index.mjs";
import { type CalendarView, type Skin, skinFor } from "./view";

export function link(href: string, label: string, image: string, style = "button", attributes = "") {
  return `<a class="${style}" href="${escape(href)}"${attributes}>${icon(image)}${escape(label)}</a>`;
}

export function button(label: string, image: string, attributes: string, style = "button") {
  return `<button class="${style}" type="button" ${attributes}>${icon(image)}${escape(label)}</button>`;
}

const inks = {
  songs: ["#E0E9DF", "#285240", "#916B37", "#76511E"],
  ai: ["#DFEBEB", "#0E5E6E", "#53767E", "#375961"],
  foods: ["#E7EBF1", "#11457E", "#D7141A", "#AD181B"],
};

export function socialImage(title: string, skin: Skin = "songs", days = 0) {
  const [background, ink, alternate, alternateInk] = inks[skin];
  const paper = "#FFFDF7";
  const gap = 12;
  const width = Math.min(148, (1040 - Math.max(0, days - 1) * gap) / Math.max(days, 1));
  const left = (1200 - days * width - Math.max(0, days - 1) * gap) / 2;
  const cardHeight = Math.min(168, Math.max(80, width * 2.4));
  const numberSize = Math.min(48, width * 0.57);
  const cards = Array.from({ length: days }, (_, index) => {
    const edge = index % 2 ? alternate : ink;
    const x = left + index * (width + gap);
    return `<g transform="translate(${x} 383)">
      <rect width="${width}" height="${cardHeight}" rx="3" fill="${paper}" stroke="${edge}"/>
      <rect width="${width}" height="7" rx="2" fill="${edge}"/>
      <text x="${width / 2}" y="${cardHeight * 0.62}" text-anchor="middle" font-size="${numberSize}" fill="${index % 2 ? alternateInk : ink}">${index + 1}</text>
    </g>`;
  }).join("");
  const lines = title.trim().split(/\s+/u).reduce<string[]>((rows, word) => {
    const last = rows.at(-1);
    if (last && (last + " " + word).length <= 32) rows[rows.length - 1] += " " + word;
    else rows.push(word);
    return rows;
  }, []);
  const heading = lines.slice(0, 3).map((line, i) => {
    const text = line.length > 32 || (i === 2 && lines.length > 3) ? line.slice(0, 31) + "…" : line;
    return `<text x="600" y="${(days ? 196 : 315) + (i - (Math.min(lines.length, 3) - 1) / 2) * 66}">${escape(text)}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <title>${escape(title)}</title><rect width="1200" height="630" fill="${background}"/>
    <g font-family="${skin === "ai" ? "Inter, sans-serif" : "Literata, serif"}" font-weight="bold">
      <g fill="${ink}" font-size="58" text-anchor="middle">${heading}</g>${cards}
    </g>
  </svg>`;
}

export function calendarSocial(calendar: CalendarView) {
  const { title, days } = calendar;
  const skin = skinFor(calendar);
  const { name, scene } = calendarScene(calendar);
  if (scene.slots.length !== days) return socialImage(title, skin, days);

  const [paper, line, ink] = {
    songs: ["#F3E8D2", "#24313D", "#24313D"],
    ai: ["#FFF6E4", "#2E2218", "#2E2218"],
    foods: ["#FFFFFF", "#173A63", "#11457E"],
  }[skin];
  const doors = scene.slots.map(([, x, y, w, h, shape, day]) => {
    const radius = w / 2;
    const edge = `fill="${paper}" stroke="${line}" stroke-width="2"`;
    const leaf = shape === "round"
      ? `<ellipse cx="${x + radius}" cy="${y + h / 2}" rx="${radius}" ry="${h / 2}" ${edge}/>`
      : shape === "arch"
        ? `<path d="M${x} ${y + radius}a${radius} ${radius} 0 0 1 ${w} 0V${y + h}H${x}Z" ${edge}/>`
        : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${edge}/>`;
    return `<g class="closed-door">${leaf}<text x="${x + radius}" y="${y + h / 2 + 11}">${day}</text></g>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" data-scene="${name}">
    <title>${escape(title)}</title><rect width="1200" height="630" fill="${paper}"/>
    <text x="600" y="53" text-anchor="middle" fill="${ink}" font-family="${skin === "ai" ? "sans-serif" : "Georgia, serif"}"
      font-weight="bold" font-size="${Math.min(42, Math.round(1900 / title.length))}">${escape(title)}</text>
    <svg x="186" y="70" width="828" height="552" viewBox="0 0 1200 800">
      ${scene.draw("light", "social-")}
      <g font-family="Georgia, serif" font-weight="bold" font-size="32" text-anchor="middle" fill="${ink}">${doors}</g>
    </svg></svg>`;
}
