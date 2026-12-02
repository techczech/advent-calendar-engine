export const calendarIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const mediaPathPattern = /^(?:images\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function validDate(value) {
  if (typeof value !== "string" || !datePattern.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function datePlus(start, days) {
  return new Date(Date.parse(start + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);
}

export function escape(value) {
  return String(value).replace(/[<>&"']/g, char =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[char]);
}

export const padded = day => String(day).padStart(2, "0");
export const dayPath = (id, day) => `/${id}/${day}/`;


export function skinFor(calendar) {
  if (calendar.skin) return calendar.skin;
  if (calendar.view === "gallery") return "foods";
  return { song: "songs", video: "ai", article: "foods", gallery: "foods" }[calendar.kindDefault];
}
