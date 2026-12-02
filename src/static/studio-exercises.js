export function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function button(text, action, className = "button") {
  const node = element("button", text, className);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

export function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function attachStudioExercises(song, czech, playback, gaps) {
  const t = (en, cs) => czech ? cs : en;
  const panel = song.querySelector("#exercises");
  const nav = panel.querySelector("nav");
  const body = panel.querySelector(".studio-exercise-body");
  const lines = [...song.querySelectorAll("[data-reader-line]")].map((line, index) => {
    const original = line.querySelector("[data-lyric-text]");
    const lang = original.closest("[lang]").lang;
    const words = [...line.querySelectorAll(".words > .word")].map(word => {
      const text = word.querySelector(".original").textContent;
      const choice = text.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "").trim();
      return { text, choice, key: choice.normalize("NFC").toLocaleLowerCase(lang), gloss: word.querySelector(".gloss")?.textContent };
    });
    return { index, text: original.textContent, lang, words,
      meaning: line.querySelector(".translation")?.textContent };
  });
  const pool = [...new Map(lines.flatMap(line => line.words).filter(word => word.choice).map(word => [word.key, word])).values()];
  const gapLines = lines.filter(line => line.words.some(word => word.choice));
  const matching = [];
  for (const word of pool) {
    if (word.gloss && !matching.some(item => item.gloss === word.gloss)) matching.push(word);
    if (matching.length === 5) break;
  }
  const stanza = lines.slice(0, song.querySelector("[data-stanza]").querySelectorAll("[data-reader-line]").length);
  const correctOrder = stanza.length >= 4 ? stanza : lines;
  const exercises = [];
  let authored;
  if (pool.length >= 3) exercises.push([t("Missing word", "Chybějící slovo"), gap]);
  if (matching.length >= 2) exercises.push([t("Match the words", "Spojte slova"), match]);
  if (new Set(correctOrder.map(line => line.text)).size > 1) exercises.push([t("Lines in order", "Seřaďte řádky"), order]);
  if (gaps) exercises.push([gaps.title, () => {
    authored ??= gaps.whole(playback);
    body.replaceChildren(authored.node);
    authored.refreshPlayback();
  }]);
  if (!exercises.length) return () => {};
  song.querySelector("#tab-exercises").hidden = false;

  let listen;
  function refreshPlayback() {
    authored?.refreshPlayback();
    if (!listen) return;
    const source = playback.label();
    listen.button.hidden = !playback.canPlay(listen.from, listen.to);
    listen.button.textContent = listen.label + " · " + (source ?? "");
  }

  function listenTo(from, to, label) {
    listen = { from, to, label, button: button("", () => playback.play(from, to)) };
    refreshPlayback();
    return listen.button;
  }

  function show(title, prompt, ...controls) {
    const feedback = element("p", "", "studio-exercise-feedback");
    feedback.setAttribute("role", "status");
    body.replaceChildren(element("h2", title), element("p", prompt), ...controls, feedback);
    return feedback;
  }

  let gapIndex = 0;
  let correct = 0;
  let answers = 0;
  function gap() {
    const line = gapLines[gapIndex % gapLines.length];
    const pick = line.words.reduce((longest, word) => word.choice.length > longest.choice.length ? word : longest);
    const opts = shuffle([pick, ...shuffle(pool.filter(word => word.key !== pick.key)).slice(0, 2)]);
    const sentence = element("p", "", "studio-exercise-line");
    sentence.lang = line.lang;
    const blank = element("b", "?", "studio-exercise-blank");
    for (const word of line.words) {
      if (sentence.childNodes.length) sentence.append(" ");
      if (word !== pick) sentence.append(word.text);
      else {
        const start = word.text.indexOf(word.choice);
        sentence.append(word.text.slice(0, start), blank, word.text.slice(start + word.choice.length));
      }
    }
    const options = element("div", "", "studio-exercise-actions");
    const actions = element("div", "", "studio-exercise-actions");
    const next = button(t("Next line", "Další řádek"), () => {
      gapIndex++;
      gap();
      body.querySelector(".studio-exercise-choices button").focus();
    }, "button primary");
    const score = element("span", "", "studio-exercise-score");
    const updateScore = () => { score.textContent = t(`Line ${line.index + 1} of ${lines.length} · ${correct} right of ${answers}`,
      `Řádek ${line.index + 1} z ${lines.length} · správně ${correct} z ${answers}`); };
    updateScore();
    options.classList.add("studio-exercise-choices");
    actions.append(listenTo(line.index, line.index, t("Hear the line", "Poslechnout řádek")), next);
    const feedback = show(t("Fill the missing word", "Doplňte chybějící slovo"),
      t("Choose the word that fits.", "Vyberte správné slovo."), score, sentence,
      element("p", line.meaning, "studio-exercise-meaning"), options, actions);
    for (const word of opts) {
      const choice = button(word.choice, () => {
        answers++;
        if (word === pick) {
          correct++;
          blank.textContent = word.choice;
          choice.dataset.result = "right";
          feedback.textContent = word.gloss ? t(`Correct. ${word.choice} means “${word.gloss}”.`, `Správně. ${word.choice} znamená „${word.gloss}“.`)
            : t("Correct.", "Správně.");
          for (const option of options.children) option.disabled = true;
          next.focus();
        } else {
          choice.dataset.result = "wrong";
          feedback.textContent = t("Try another word.", "Zkuste jiné slovo.");
        }
        updateScore();
      });
      choice.lang = line.lang;
      options.append(choice);
    }
  }

  function match() {
    const grid = element("div", "", "studio-exercise-match");
    const czechWords = element("div");
    const meanings = element("div");
    const chosen = new Map();
    let selected;
    let matched = 0;
    grid.append(czechWords, meanings);
    const feedback = show(t("Match the words", "Spojte slova"),
      t("Choose a Czech word, then its meaning.", "Vyberte české slovo a pak jeho význam."), grid);
    for (const word of matching) {
      const option = button(word.choice, () => {
        selected?.option.setAttribute("aria-pressed", "false");
        selected = { word, option };
        option.setAttribute("aria-pressed", "true");
      });
      option.lang = lines[0].lang;
      option.setAttribute("aria-pressed", "false");
      czechWords.append(option);
      chosen.set(word, option);
    }
    for (const word of shuffle(matching)) {
      const option = button(word.gloss, () => {
        if (selected?.word !== word) {
          feedback.textContent = selected ? t("Try another meaning.", "Zkuste jiný význam.") : t("Choose a Czech word first.", "Nejprve vyberte české slovo.");
          return;
        }
        matched++;
        option.disabled = chosen.get(word).disabled = true;
        option.dataset.result = chosen.get(word).dataset.result = "right";
        feedback.textContent = t(`${matched} of ${matching.length} matched.`, `Správné dvojice: ${matched} z ${matching.length}.`);
        selected = undefined;
        czechWords.querySelector("button:enabled")?.focus();
      });
      meanings.append(option);
    }
  }

  let arranged = shuffle(correctOrder);
  if (arranged.every((line, i) => line.text === correctOrder[i].text)) {
    const distinct = arranged.findIndex(line => line.text !== arranged[0]?.text);
    if (distinct > 0) [arranged[0], arranged[distinct]] = [arranged[distinct], arranged[0]];
  }

  function order() {
    const list = element("ol", "", "studio-exercise-order");
    function paintOrder() {
      list.replaceChildren(...arranged.map((line, index) => {
        const row = element("li");
        const text = element("span", line.text);
        text.lang = line.lang;
        row.append(text);
        for (const [offset, label] of [[-1, t("Move up", "Nahoru")], [1, t("Move down", "Dolů")]]) {
          const move = button(offset < 0 ? "↑" : "↓", () => {
            const next = index + offset;
            [arranged[index], arranged[next]] = [arranged[next], arranged[index]];
            feedback.textContent = "";
            paintOrder();
            const focus = list.children[next].querySelectorAll("button");
            const moveIndex = offset < 0 ? 0 : 1;
            (focus[moveIndex].disabled ? focus[1 - moveIndex] : focus[moveIndex]).focus();
          });
          move.setAttribute("aria-label", label + " · " + line.text);
          move.disabled = !arranged[index + offset];
          row.append(move);
        }
        return row;
      }));
    }
    const actions = element("div", "", "studio-exercise-actions");
    actions.append(listenTo(correctOrder[0].index, correctOrder.at(-1).index, t("Hear these lines", "Poslechnout řádky")),
      button(t("Check", "Zkontrolovat"), () => {
        let right = 0;
        for (const [i, row] of [...list.children].entries()) {
          const fits = arranged[i].text === correctOrder[i].text;
          right += Number(fits);
          row.dataset.result = fits ? "right" : "wrong";
        }
        feedback.textContent = t(`${right} of ${arranged.length} lines in place.`, `Na správném místě: ${right} z ${arranged.length}.`);
      }, "button primary"));
    const feedback = show(t("Put the lines in order", "Seřaďte řádky"),
      t("Move the lines into their order in the song.", "Seřaďte řádky tak, jak jdou v písni za sebou."), list, actions);
    paintOrder();
  }

  function choose(index) {
    [...nav.children].forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
    listen = undefined;
    exercises[index][1]();
    body.scrollTop = 0;
  }

  for (const [index, [label]] of exercises.entries()) nav.append(button(label, () => choose(index)));
  choose(0);
  return refreshPlayback;
}
