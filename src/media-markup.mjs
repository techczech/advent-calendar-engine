import { icon } from "./icons.mjs";
import { escape } from "./shared.mjs";

export function recordingHtml(youtube, lang, { timed, preview = false } = {}) {
  const cs = lang === "cs";
  const { id, start = 0, end } = youtube;
  const panel = preview ? "preview-video" : "reader-video";
  const title = cs ? "Původní nahrávka" : "Original recording";
  const hint = timed === undefined ? "" : timed
    ? (cs ? " · časování po řádcích" : " · timed to the lines")
    : (cs ? " · bez časování po řádcích" : " · not timed to the lines");
  const play = cs ? "Přehrát" : "Play";
  const hide = cs ? "Skrýt" : "Hide";
  const link = `https://www.youtube.com/watch?v=${id}${start ? `&amp;t=${Math.floor(start)}s` : ""}`;
  const description = `<span class="reader-recording-icon">${icon("video")}</span><span class="reader-recording-text">
    <b>${title}</b><span>YouTube${hint}</span></span>`;
  return `<div class="reader-recording" ${preview ? "data-preview-recording" : "data-song-recording"}
    data-youtube="${id}" data-youtube-start="${start}"${end === undefined ? "" : ` data-youtube-end="${end}"`}>
    <button type="button" class="reader-recording-bar" data-play-performance data-open-label="${play}" data-close-label="${hide}"
      aria-expanded="false" aria-controls="${panel}" aria-label="${title} · ${play}" hidden>${description}<span data-performance-label>${play}</span></button>
    <noscript><a class="reader-recording-bar" href="${link}">${description}<span>${play}</span></a></noscript>
    <div class="reader-video" id="${panel}" data-youtube-player hidden>
      <div data-youtube-frame></div>
      <div class="studio-recording-fallback">
        <b>${cs ? "Původní nahrávka na YouTube" : "Original recording on YouTube"}</b>
        <p>${cs ? "Nahrávku se zde nepodařilo přehrát." : "The recording could not be played here."}</p>
        <a href="${link}">${cs ? "Přehrát na YouTube" : "Watch on YouTube"}</a>
      </div>
    </div>${preview ? '<p class="preview-media-status" role="status" data-preview-media-status></p>' : ""}
  </div>`;
}

export function videoHtml(media, mediaUrl, lang) {
  const cs = lang === "cs";
  const captionsLang = /\.([a-z]{2})\.vtt$/i.exec(media.captions)?.[1] ?? lang;
  const captionLabel = new Intl.DisplayNames([lang], { type: "language" }).of(captionsLang);
  return `<div class="video-poster"><video controls preload="none" poster="${mediaUrl(media.poster)}" src="${mediaUrl(media.video)}">
    <track kind="captions" src="${mediaUrl(media.captions)}" srclang="${captionsLang}" label="${escape(captionLabel)}" default>
    <a href="${mediaUrl(media.video)}">${cs ? "Stáhnout video" : "Download video"}</a>
  </video><button class="icon-button video-play" type="button" aria-label="${cs ? "Přehrát video" : "Play video"}" data-video-play hidden>${icon("play")}</button></div>
  <div class="media-foot"><span>${icon("captions")} ${cs ? "S titulky" : "Captioned"}</span>${media.duration ? `<span>${media.duration}</span>` : ""}</div>`;
}
