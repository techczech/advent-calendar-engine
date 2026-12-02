import type { ScheduleEntry } from "../calendar";
import type { CalendarView } from "../view";
export type SceneName = "town-square" | "larder" | "dresser";
type Slot = [string, number, number, number, number, "rect" | "arch" | "round", number];
export interface Scene {
  slots: Slot[];
  draw(theme: "light" | "dark", id: string): string;
}
export const scenes: Record<SceneName, Scene>;
export function calendarScene(calendar: CalendarView<ScheduleEntry>): { name: SceneName; scene: Scene };
export function sceneSvg(scene: Scene, theme: "light" | "dark"): string;
