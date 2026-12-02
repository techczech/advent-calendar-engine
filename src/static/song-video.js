import { songRates } from "./studio-speed.js";

let loadingApi;

function youtubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (loadingApi) return loadingApi;
  loadingApi = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = setTimeout(fail, 12000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      reject(new Error("YouTube API unavailable"));
    }
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      resolve(window.YT);
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  }).catch(error => {
    loadingApi = undefined;
    throw error;
  });
  return loadingApi;
}

export function youtubeRecording(recording, czech, notify, preferredRate = () => 1) {
  const button = recording.querySelector("[data-play-performance]");
  const panel = recording.querySelector("[data-youtube-player]");
  const host = panel.querySelector("[data-youtube-frame]");
  const label = button.querySelector("[data-performance-label]");
  const title = button.querySelector("b").textContent;
  const { youtube: id, youtubeStart, youtubeEnd } = recording.dataset;
  const start = Number(youtubeStart);
  const end = youtubeEnd === undefined ? undefined : Number(youtubeEnd);
  let player;
  let loading;
  let seek;
  let disposed = false;
  let playing = false;

  const rates = () => player ? songRates.filter(rate => player.getAvailablePlaybackRates().includes(rate)) : [];
  const setRate = rate => {
    if (rates().includes(rate) && rate !== player.getPlaybackRate()) player.setPlaybackRate(rate);
  };

  function show(open) {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    label.textContent = open ? button.dataset.closeLabel : button.dataset.openLabel;
    button.setAttribute("aria-label", `${title} · ${label.textContent}`);
  }

  function prepare() {
    show(true);
    if (loading) return loading;
    recording.dataset.youtubeState = "loading";
    loading = youtubeApi().then(api => new Promise((resolve, reject) => {
      if (disposed) return reject(new Error("Recording was closed"));
      const params = new URLSearchParams({
        playsinline: "1", enablejsapi: "1", origin: location.origin, start: String(Math.floor(start)),
      });
      if (end !== undefined) params.set("end", String(Math.ceil(end)));
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${id}?${params}`;
      iframe.title = czech ? "Původní nahrávka na YouTube" : "Original recording on YouTube";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture";
      iframe.allowFullscreen = true;
      host.replaceChildren(iframe);

      let instance;
      let settled = false;
      const timeout = setTimeout(fail, 12000);
      function fail() {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        instance?.destroy();
        host.replaceChildren();
        reject(new Error("YouTube player unavailable"));
      }
      instance = new api.Player(iframe, {
        events: {
          onReady(event) {
            if (disposed) {
              fail();
              return;
            }
            if (settled) return;
            clearTimeout(timeout);
            settled = true;
            player = event.target;
            recording.dataset.youtubeState = "ready";
            setRate(preferredRate());
            resolve();
            notify("update");
          },
          onStateChange({ data }) {
            if (!player || disposed) return;
            if (data === 0) {
              playing = false;
              notify("ended");
            } else if (data === 1) {
              playing = true;
              notify("play");
            } else if (data === 2) {
              playing = false;
              notify("pause");
            } else notify("update");
          },
          onPlaybackRateChange() { notify("update"); },
          onAutoplayBlocked() { notify("blocked"); },
          onError() {
            recording.dataset.youtubeState = "error";
            if (player) notify("error");
            else fail();
          },
        },
      });
    })).catch(error => {
      loading = undefined;
      recording.dataset.youtubeState = "error";
      throw error;
    });
    return loading;
  }

  button.hidden = false;
  return {
    button,
    get visible() { return !panel.hidden; },
    get playing() { return playing; },
    get ended() { return player?.getPlayerState() === 0; },
    get time() {
      const actual = player?.getCurrentTime() ?? start;
      // While seekTo is in flight the API can still return the previous line's position.
      if (seek && Math.abs(actual - seek.time) > 0.25 && performance.now() < seek.until) return seek.time;
      seek = undefined;
      return actual;
    },
    get duration() { return end ?? player?.getDuration() ?? 0; },
    get rate() { return player?.getPlaybackRate() ?? 1; },
    get rates() { return rates(); },
    prepare,
    play(time) {
      if (time !== undefined) {
        seek = { time, until: performance.now() + 650 };
        player.seekTo(time, true);
      }
      player.playVideo();
    },
    pause() {
      seek = undefined;
      playing = false;
      player?.pauseVideo();
    },
    hide() { show(false); },
    setRate,
    dispose() {
      disposed = true;
      player?.destroy();
    },
  };
}

export function mountPreviewRecording(element, czech) {
  const status = element.querySelector("[data-preview-media-status]");
  let request = 0;
  const fail = () => {
    status.textContent = czech ? "Video z YouTube se nepodařilo přehrát." : "The YouTube recording could not be played.";
  };
  const recording = youtubeRecording(element, czech, event => {
    if (event === "error") fail();
    if (event === "blocked") status.textContent = czech
      ? "Spusťte nahrávku tlačítkem ve videu." : "Use the play button in the video to start the recording.";
    if (event === "play") status.textContent = "";
  });
  const embedded = element.closest(".studio-screen");
  if (embedded) recording.prepare().catch(fail);
  recording.button.addEventListener("click", async () => {
    const ticket = ++request;
    status.textContent = "";
    if (recording.visible) {
      recording.pause();
      recording.hide();
      return;
    }
    try {
      await recording.prepare();
      if (ticket === request) recording.play();
    } catch {
      if (ticket === request) fail();
    }
  });
  return () => {
    request++;
    recording.dispose();
  };
}
