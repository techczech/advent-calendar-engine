// The line cue and any explicit word times use seconds on the same source clock.
export function wordTimings(words, cue, explicit = false) {
  if (!cue) return [];
  const authored = words.map(word => [Number(word.dataset.wordStart), Number(word.dataset.wordEnd)]);
  if (explicit && authored.every(([start, end], index) =>
    start >= cue.start && end <= cue.end && end > start && (!index || start >= authored[index - 1][1]))) {
    return authored;
  }

  const lengths = words.map(word => Array.from(word.textContent.normalize("NFC")).length);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let offset = 0;
  const timeAt = count => cue.start + (cue.end - cue.start) * count / total;
  return lengths.map(length => {
    const start = timeAt(offset);
    offset += length;
    return [start, timeAt(offset)];
  });
}

// Cue the next word just before it starts or as the current word ends.
export const WORD_LEAD = 0.25;

export function guidedWord(timings, cue, time, lead = WORD_LEAD) {
  if (!Number.isFinite(time) || !cue || !timings.length || time < cue.start - lead || time >= cue.end) return -1;
  let word = 0;
  for (let index = 1; index < timings.length; index++) {
    const [previousStart, previousEnd] = timings[index - 1];
    const wordLead = Math.min(lead, (previousEnd - previousStart) / 2);
    if (timings[index][0] - wordLead <= time || previousEnd - wordLead <= time) word = index;
    else break;
  }
  return word;
}

export function wordHighlighter(lines) {
  const wordsByLine = lines.map(line =>
    [...line.querySelectorAll("[data-lyric-text], .words")].map(copy => [...copy.querySelectorAll("[data-reader-word]")]));
  let lastCue;
  let lastIndex;
  let usedExplicit;
  let timings = [];
  let marked = [];

  return function highlight(index, cue, time, explicit = true) {
    const [plain, annotated] = wordsByLine[index];
    if (index !== lastIndex || cue !== lastCue || explicit !== usedExplicit) {
      timings = wordTimings(plain, cue, explicit);
      lastIndex = index;
      lastCue = cue;
      usedExplicit = explicit;
    }
    const word = guidedWord(timings, cue, time);
    const next = word === -1 ? [] : [plain[word], annotated[word]];
    if (next.length === marked.length && next.every((item, i) => item === marked[i])) return;
    marked.forEach(item => item.classList.remove("is-reading"));
    next.forEach(item => item.classList.add("is-reading"));
    marked = next;
  };
}
