import type { Day } from "./calendar";
import type { Language } from "./view";

export function recordingHtml(
  youtube: NonNullable<Day["media"]["youtube"]>,
  lang: Language,
  options?: { timed?: boolean; preview?: boolean },
): string;
export function videoHtml(media: Day["media"], mediaUrl: (file: string) => string, lang: Language): string;
