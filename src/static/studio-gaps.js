import { button, element, shuffle } from "./studio-exercises.js";

function feedback(status, symbol, text, result) {
  const icon = element("span", symbol);
  icon.setAttribute("aria-hidden", "true");
  status.dataset.result = result;
  status.replaceChildren(icon, " ", text);
}

function gapLine(line, gaps, t, onFirstCorrect = () => {}) {
  const node = element("div", "", "studio-gap-line");
  const question = element("div");
  const sentence = element("p", "", "studio-gap-sentence");
  const groups = element("div", "", "studio-gap-groups");
  const answer = element("div", "", "studio-gap-answer");
  const answerStatus = element("p", "", "studio-gap-feedback");
  const glosses = element("div", "", "studio-gap-glosses");
  const words = [...line.querySelectorAll(".words > .word")];
  const blanks = new Map();
  const questions = [];
  const lang = line.querySelector("[data-lyric-text]").closest("[lang]").lang;
  sentence.lang = lang;
  answer.hidden = true;
  answer.tabIndex = -1;
  answer.setAttribute("role", "group");
  answer.setAttribute("aria-label", t("Answer", "Řešení"));
  answerStatus.setAttribute("role", "status");
  answer.append(glosses);

  function reveal(solved) {
    question.hidden = true;
    answer.hidden = false;
    feedback(answerStatus, solved ? "✓" : "↳", solved ? t("Correct.", "Správně.") : t("Answer shown.", "Řešení."), solved ? "right" : "shown");
    answer.focus({ preventScroll: true });
  }

  for (const [index, gap] of gaps.entries()) {
    const label = t(`Gap ${index + 1}`, `Mezera ${index + 1}`);
    const blank = element("span", String(index + 1), "studio-gap-blank");
    blank.setAttribute("aria-label", label);
    blanks.set(gap.unit, { ...gap, blank });
    const group = element("fieldset", "", "studio-gap-group");
    const options = element("div", "", "studio-gap-choices");
    const status = element("p", "", "studio-gap-feedback");
    status.setAttribute("role", "status");
    group.append(element("legend", label), options);
    let tried = false;

    for (const option of shuffle(gap.options)) {
      const choice = button(option, () => {
        const correct = option === gap.answer;
        options.querySelector("[data-result]")?.removeAttribute("data-result");
        choice.dataset.result = correct ? "right" : "wrong";
        feedback(status, correct ? "✓" : "✕",
          correct ? t("Correct.", "Správně.") : t("Try another word.", "Zkuste jiné slovo."),
          choice.dataset.result);
        if (correct) {
          if (!tried) onFirstCorrect();
          const original = words[gap.unit].querySelector(".original").textContent;
          blank.replaceWith(original.slice(gap.prefix.length, original.length - gap.suffix.length));
          group.disabled = true;
          const next = questions.find(item => !item.disabled);
          if (next) next.querySelector("[data-gap-choice]").focus();
          else reveal(true);
        }
        tried = true;
      });
      choice.dataset.gapChoice = "";
      choice.lang = lang;
      options.append(choice);
    }

    if (gap.hint) {
      const hint = element("p", gap.hint, "studio-gap-hint");
      hint.lang = "en";
      hint.hidden = true;
      const toggle = button(t("Hint", "Nápověda"), () => {
        hint.hidden = !hint.hidden;
        toggle.setAttribute("aria-expanded", String(!hint.hidden));
      }, "button studio-gap-hint-toggle");
      toggle.setAttribute("aria-expanded", "false");
      options.append(toggle);
      group.append(hint);
    }
    group.append(status);
    groups.append(group);
    questions.push(group);
  }

  for (const [index, word] of words.entries()) {
    const original = word.querySelector(".original");
    const gloss = word.querySelector(".gloss");
    const gap = blanks.get(index);
    if (index > 0) sentence.append(" ");
    if (gap) {
      const unit = element("span", "", "studio-gap-unit");
      unit.append(gap.prefix, gap.blank, gap.suffix);
      sentence.append(unit);
    } else {
      sentence.append(original.textContent);
    }

    const pair = element("span", "", "studio-gap-word");
    if (gloss) {
      const meaning = element("span", gloss.textContent, "gloss");
      meaning.lang = gloss.lang;
      pair.append(meaning);
    }
    const source = element("span", original.textContent, "studio-gap-original");
    source.lang = lang;
    pair.append(source);
    glosses.append(pair);
  }

  question.append(sentence, groups, button(t("Show answer", "Zobrazit řešení"), () => reveal(false)));
  node.append(question, answerStatus, answer);
  return node;
}

export function studioGaps(lines, czech) {
  const authored = new Map();
  for (const [index, line] of lines.entries()) {
    if (line.dataset.lineGaps) authored.set(index, JSON.parse(line.dataset.lineGaps));
  }
  if (!authored.size) return;
  const t = (en, cs) => czech ? cs : en;
  const title = t("Fill the gaps", "Doplňte slova");
  const cards = new Map();

  function whole(playback) {
    const node = element("section", "", "studio-gap-song");
    const bar = element("div", "", "studio-gap-scorebar");
    const score = element("p", "", "studio-gap-score");
    score.setAttribute("role", "status");
    const total = [...authored.values()].reduce((sum, gaps) => sum + gaps.length, 0);
    const list = element("div", "", "studio-gap-lines");
    let firstCorrect;
    let controls;

    function updateScore() {
      score.textContent = t(`${firstCorrect} of ${total} right first time`, `Napoprvé správně: ${firstCorrect} z ${total}`);
    }

    function refreshPlayback() {
      for (const [index, listen] of controls) {
        const playing = playback.isPlaying(index);
        const label = playing ? t("Pause this line", "Pozastavit řádek") : t("Play this line", "Přehrát řádek");
        listen.hidden = !playback.canPlay(index, index);
        listen.setAttribute("aria-pressed", String(playing));
        listen.textContent = `${label} · ${playback.label()}`;
      }
    }

    function reset() {
      firstCorrect = 0;
      controls = [];
      const rows = [];
      for (const [index, gaps] of authored) {
        const row = element("section", "", "studio-gap-row");
        const heading = element("h3", t(`Line ${index + 1}`, `Řádek ${index + 1}`));
        const listen = button("", () => playback.isPlaying(index) ? playback.pause() : playback.play(index, index));
        controls.push([index, listen]);
        row.append(heading, gapLine(lines[index], gaps, t, () => { firstCorrect++; updateScore(); }), listen);
        rows.push(row);
      }
      list.replaceChildren(...rows);
      updateScore();
      refreshPlayback();
    }

    bar.append(score, button(t("Start again", "Začít znovu"), reset));
    node.append(element("h2", title), bar, list);
    reset();
    return { node, refreshPlayback };
  }

  return {
    title,
    has: index => authored.has(index),
    card(index) {
      if (!cards.has(index)) cards.set(index, gapLine(lines[index], authored.get(index), t));
      return cards.get(index);
    },
    whole,
  };
}
