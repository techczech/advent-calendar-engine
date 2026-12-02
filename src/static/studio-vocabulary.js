function csv(rows) {
  return rows.map(row => row.map(value => {
    const field = String(value);
    return /[",\r\n]/.test(field) ? '"' + field.replaceAll('"', '""') + '"' : field;
  }).join(",")).join("\r\n") + "\r\n";
}

export function attachStudioVocabulary(song, czech) {
  const panel = song.querySelector("[data-vocab-tag]");
  if (!panel) return;
  const tag = panel.dataset.vocabTag;
  const body = panel.querySelector("tbody");
  const entries = [...body.rows].map(row => {
    const [czCell, enCell, inSong] = row.cells;
    const [cz, en] = [czCell, enCell].map(cell => cell.querySelector("span").textContent);
    const [pos, note] = [czCell, enCell].map(cell => cell.querySelector("small")?.textContent ?? "");
    return { row, cz, en, pos, note, form: inSong.textContent, line: Number(row.dataset.vocabLine) };
  });

  const collators = [new Intl.Collator("cs"), new Intl.Collator("en")];
  const headings = [...panel.querySelectorAll("th")];
  headings.forEach((heading, column) => heading.querySelector("button").addEventListener("click", () => {
    const ascending = heading.getAttribute("aria-sort") !== "ascending";
    headings.forEach(cell => cell.removeAttribute("aria-sort"));
    heading.setAttribute("aria-sort", ascending ? "ascending" : "descending");
    const key = ["cz", "en"][column];
    const sorted = [...entries].sort((a, b) => (ascending ? 1 : -1) *
      (key ? collators[column].compare(a[key], b[key]) : a.line - b.line));
    body.append(...sorted.map(item => item.row));
  }));

  for (const button of panel.querySelectorAll("[data-vocab-download]")) {
    button.addEventListener("click", () => {
      const anki = button.dataset.vocabDownload === "anki";
      const rows = anki ? entries.map(({ cz, en }) => [cz, en, tag]) : [
        ["cz", "en", "pos", "form", "line", "note"],
        ...entries.map(({ cz, en, pos, form, line, note }) => [cz, en, pos, form, line, note]),
      ];
      const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = tag + (anki ? "-anki.csv" : "-vocabulary.csv");
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  const status = panel.querySelector("[data-vocab-status]");
  const fallback = panel.querySelector("[data-vocab-text]");
  panel.querySelector("[data-vocab-copy]").addEventListener("click", async () => {
    const field = text => text.replace(/[\t\r\n]+/g, " ");
    const text = entries.map(({ cz, en }) => field(cz) + "\t" + field(en)).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      fallback.hidden = true;
      status.textContent = czech ? "Zkopírováno pro Quizlet." : "Copied for Quizlet.";
    } catch {
      status.textContent = czech ? "Zkopírujte vybraný text." : "Copy the selected text.";
      fallback.value = text;
      fallback.hidden = false;
      fallback.select();
    }
  });
}
