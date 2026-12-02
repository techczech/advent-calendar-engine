import { doorKey, stored } from "./preferences.js";

export function attachPicture() {
  const poster = document.querySelector(".picture-front .poster");
  if (!poster) return;
  const titles = [...poster.querySelectorAll(".picture-door-title")];
  function fitTitles() {
    for (const title of titles) {
      const window = title.closest(".picture-window");
      title.classList.add("fits");
      const lineHeight = parseFloat(getComputedStyle(title).lineHeight);
      const fits = window.clientWidth > 62 && title.scrollWidth <= title.clientWidth &&
        title.offsetHeight <= Math.ceil(lineHeight * 2) && title.parentElement.offsetHeight <= window.clientHeight;
      title.classList.toggle("fits", fits);
    }
  }
  new ResizeObserver(fitTitles).observe(poster);
  document.fonts.ready.then(fitTitles);
}

export function refreshPicture(filtering) {
  const front = document.querySelector(".picture-front");
  if (!front) return;
  const poster = front.querySelector(".poster");
  let saved = 0;
  for (const door of poster.querySelectorAll("[data-door]")) {
    const key = doorKey(door);
    const visited = stored("advent-visited:" + key) === "1";
    const favourite = stored("advent-favourite:" + key) === "1";
    door.classList.toggle("visited", visited);
    door.classList.toggle("favourite", favourite);
    door.querySelector(".picture-fav").hidden = !favourite;
    const description = [visited && front.dataset.visited, favourite && front.dataset.favourite].filter(Boolean).join(", ");
    if (description) door.setAttribute("aria-description", description);
    else door.removeAttribute("aria-description");
    if (favourite) saved++;
  }
  poster.classList.toggle("filtering", filtering);
  front.querySelector("[data-no-favourites]").hidden = !(filtering && saved === 0);
  front.querySelector("[data-show-all-picture]").hidden = !filtering || saved === 0;
}

export function animatePictureDoor(door) {
  if (!door.matches(".picture-today:not(.visited)")) return Promise.resolve();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced) {
    for (let i = 0; i < 12; i++) {
      const particle = document.createElement("span");
      particle.className = "picture-particle";
      door.append(particle);
      const angle = i * Math.PI / 6;
      const distance = 40 + Math.random() * 30;
      particle.animate([
        { opacity: 1, transform: "translate(0,0) scale(1)" },
        { opacity: 0, transform: `translate(${Math.cos(angle) * distance}px,${Math.sin(angle) * distance}px) scale(.2)` },
      ], { duration: 850, easing: "ease-out" }).finished.then(() => particle.remove());
    }
  }
  door.classList.add("picture-opening");
  return new Promise(resolve => setTimeout(resolve, reduced ? 150 : 850));
}
