import { stored } from "./preferences.js";
import { rememberedSpeed, rememberSpeed, songRates } from "./studio-speed.js";
import { youtubeRecording } from "./song-video.js";

function spokenReading(audio, notify) {
  audio.controls = false;
  audio.hidden = true;
  audio.preload = "metadata";
  const preferred = rememberedSpeed("song");
  if (songRates.includes(preferred)) audio.playbackRate = preferred;
  for (const [event, message] of [
    ["timeupdate", "update"], ["loadedmetadata", "update"], ["ratechange", "update"],
    ["play", "play"], ["pause", "pause"], ["ended", "ended"], ["error", "error"],
  ]) audio.addEventListener(event, () => notify(message));

  return {
    get time() { return audio.currentTime; },
    get duration() { return Number.isFinite(audio.duration) ? audio.duration : 0; },
    get rate() { return audio.playbackRate; },
    rates: songRates,
    get ended() { return audio.ended; },
    get playing() { return !audio.paused && !audio.ended; },
    play(time) {
      if (time !== undefined) audio.currentTime = time;
      return audio.play();
    },
    pause() { audio.pause(); },
    setRate(rate) { audio.playbackRate = rate; },
  };
}

export function songSources(song, czech, onEvent) {
  const preference = "advent-song-source";
  const controls = [...song.querySelectorAll("[data-song-source]")];
  const markers = [...song.querySelectorAll(".reader-number")];
  const recording = song.querySelector("[data-song-recording]");
  const audio = song.querySelector("audio");
  const media = {
    audio: audio && spokenReading(audio, event => notify("audio", event)),
    youtube: recording && youtubeRecording(recording, czech, event => notify("youtube", event), () => rememberedSpeed("song")),
  };
  const available = Object.keys(media).filter(source => media[source]);
  const preferred = stored(preference);
  let selected = available.includes(preferred) ? preferred : (media.youtube ? "youtube" : available[0]);
  let current = selected;
  let request = 0;
  let needsPlay = false;
  const sourceLabels = czech
    ? { youtube: "Píseň", audio: "Čtený text" }
    : { youtube: "The song", audio: "Spoken reading" };
  const timings = Object.fromEntries(available.map(source => {
    const lines = markers.map((marker, index) => {
      if (source === "youtube" && song.hasAttribute("data-youtube-sidecar")) {
        const { youtubeCueStart, youtubeCueEnd } = marker.dataset;
        return youtubeCueStart === undefined ? null
          : { index, start: Number(youtubeCueStart), end: Number(youtubeCueEnd), explicitWords: false };
      }
      return marker.hasAttribute("data-play-line") && song.dataset.timing === source
        ? { index, start: Number(marker.dataset.start), end: Number(marker.dataset.end), explicitWords: true }
        : null;
    });
    return [source, { lines, ordered: lines.filter(Boolean).sort((a, b) => a.start - b.start) }];
  }));

  function notify(source, event) {
    if (source !== current) {
      if (event === "play") media[source].pause();
      return;
    }
    if (event === "play" || event === "error" || event === "blocked") needsPlay = false;
    if (event === "pause" && (needsPlay || media[source].playing)) return;
    if (event === "pause" && media[source].ended) return;
    onEvent(event);
  }

  function paint() {
    controls.forEach(control => {
      control.checked = control.value === selected;
    });
  }

  function pause(reset = true) {
    request++;
    needsPlay = false;
    const player = media[current];
    if (reset) current = selected;
    player?.pause();
  }

  function select(source) {
    if (!media[source]) return;
    pause();
    selected = current = source;
    paint();
    if (available.length > 1) stored(preference, source);
  }

  function prepare(showRecording = false) {
    if (!media.youtube || (!showRecording && selected !== "youtube")) return;
    const ticket = request;
    media.youtube.prepare().catch(() => {
      if (ticket === request) notify("youtube", "error");
    });
  }

  async function play(time, source = selected) {
    if (!media[source]) return;
    if (current !== source) {
      const previous = media[current];
      current = source;
      previous.pause();
    }
    const ticket = ++request;
    needsPlay = true;
    try {
      const player = media[source];
      if (player.prepare) await player.prepare();
      if (ticket !== request) return;
      await player.play(time);
    } catch {
      if (ticket === request) notify(source, "error");
    }
  }

  paint();
  return {
    controls, recording: media.youtube, select, prepare, play, pause,
    get selected() { return selected; },
    get current() { return current; },
    get available() { return available.length > 0; },
    get selectedLabel() { return sourceLabels[selected]; },
    get label() { return sourceLabels[current]; },
    get time() { return media[current]?.time ?? 0; },
    get duration() { return media[current]?.duration ?? 0; },
    get playing() { return media[current]?.playing; },
    get ended() { return media[current]?.ended; },
    get rate() { return media[current]?.rate ?? 1; },
    get rates() { return media[current]?.rates ?? [1]; },
    cue(index, source = current) { return timings[source]?.lines[index]; },
    hasCues(source) { return Boolean(timings[source]?.ordered.length); },
    cueAt(time) { return timings[current]?.ordered.findLast(cue => cue.start <= time); },
    nextCue(time) { return timings[current]?.ordered.find(cue => cue.start > time); },
    setRate(rate) {
      if (!media[current]?.rates.includes(rate)) return;
      rememberSpeed("song", rate);
      for (const player of Object.values(media)) {
        player?.setRate(player.rates.includes(rate) ? rate : 1);
      }
    },
  };
}
