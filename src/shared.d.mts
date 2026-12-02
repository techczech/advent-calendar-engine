export const calendarIdPattern: RegExp;
export const datePattern: RegExp;
export const mediaPathPattern: RegExp;
export function validDate(value: unknown): value is string;
export function datePlus(start: string, days: number): string;
export function escape(value: unknown): string;
export function padded(day: number): string;
export function dayPath(id: string, day: number): string;
export function skinFor(calendar: { skin?: "songs" | "ai" | "foods"; view: "calendar" | "gallery"; kindDefault: "song" | "video" | "article" | "gallery" }): "songs" | "ai" | "foods";
