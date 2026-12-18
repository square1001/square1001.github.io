"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const {pixels, icon, marquee} = ArcadeArt;
  all("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));
  all("[data-art]").forEach(el => el.innerHTML = pixels(el.dataset.art));
  $("machine-name").innerHTML = marquee($("machine-name").textContent.toUpperCase());
  ReviewGame.demos.forEach((paper, index) => $("demo").add(new Option(paper.venue + " 2027 · " + paper.title, index)));

  let mode = "random", randomVenue = "SODA", venue, round, step, scores, honorIndex, busy = false;
  let audio, sound = false;

  // Keep both translations on each live label, including past log entries.
  // A language change never restarts a spin or draws another result.
  const language = () => document.documentElement.lang;
  function write(el, text) {
    if (typeof text === "string") {
      delete el.dataset.ja;
      delete el.dataset.en;
      el.textContent = text;
      return;
    }
    [el.dataset.ja, el.dataset.en] = text;
    el.textContent = el.dataset[language()];
  }
  function soundLabel() {
    const en = language() === "en";
    const button = $("sound");
    button.title = button.disabled ? (en ? "Sound is unavailable" : "この環境は効果音に対応していません")
      : en ? (sound ? "Mute sound" : "Enable sound") : (sound ? "効果音をオフにする" : "効果音をオンにする");
    button.setAttribute("aria-label", button.title);
  }
  function reviewerLabel(reel, i) {
    reel.setAttribute("aria-label", (language() === "en" ? "Reviewer " : "査読者 ") + (i+1));
  }
  function setLanguage() {
    const en = location.hash === "#en";
    document.documentElement.lang = en ? "en" : "ja";
    const link = $("language");
    link.lang = link.hreflang = en ? "ja" : "en";
    link.href = "#" + link.lang;
    link.textContent = en ? "日本語" : "English";
    all("[data-en]").forEach(el => {
      el.dataset.ja ??= el.textContent;
      el.textContent = el.dataset[language()];
    });
    $("machine").setAttribute("aria-label", en ? "Peer review slot machine" : "査読スロットマシン");
    $("close").setAttribute("aria-label", en ? "Close" : "閉じる");
    all(".reel").forEach(reviewerLabel);
    soundLabel();
  }
  window.addEventListener("hashchange", setLanguage);
  setLanguage();

  const venues = {
    SODA: {
      symbols: ["reject", "note", "pencil", "paper", "trophy"],
      preview: [4,3,5], note: ["査読者 3 人 ／ 5 段階評価", "3 reviewers · 5-point scale"], special: "Best Paper"
    },
    AAAI: {
      symbols: ["reject", "reject", "reject", "note", "note", "pencil", "paper", "paper", "trophy", "goldTrophy"],
      preview: [7,6], note: ["2 段階査読 ／ 10 段階評価", "2 phases · 10-point scale"], special: "Oral / Poster / Award"
    },
    ICLR: {
      symbols: ["reject", "note", "paper", "trophy"],
      preview: [3,2,4], note: ["査読者 3〜5 人 ／ 4 段階評価", "3–5 reviewers · 4-point scale"], special: "Poster / Spotlight / Oral / Award"
    }
  };
  function tracker(active, done = false) {
    const stages = [
      [["査読", "Review"], ["Review", "Initial scores"]],
      [["反論・再評価", "Rebuttal"], ["Rebuttal", "Score updates"]],
      [["採否判定", "Decision"], ["Decision", "Accept or reject"]],
      [["特別審査", venue === "SODA" ? "Awards" : "Presentation & awards"], venues[venue].special]
    ];
    $("stages").replaceChildren(...stages.map(([title, detail], i) => {
      const li = document.createElement("li");
      const passed = i < active || (done && i === active);
      li.className = passed ? "passed" : i === active ? "current" : "";
      if (i === active) li.setAttribute("aria-current","step");
      li.innerHTML = '<span class="step-number">'+(passed ? "✓" : String(i+1).padStart(2,"0"))+'</span><div><b></b><small></small></div>';
      write(li.querySelector("b"), title);
      write(li.querySelector("small"), detail);
      return li;
    }));
  }
  function setScreen(title, message, button, status) {
    $("readout-title").textContent = title;
    write($("readout-sub"), message);
    write($("action-text"), button);
    $("lamp-text").textContent = status;
    $("lamp").classList.toggle("active", status !== "STANDBY");
  }
  function logCount() {
    const count = $("log").children.length;
    write($("log-count"), [count + " 件", count + (count === 1 ? " entry" : " entries")]);
  }
  function record(title, message) {
    const li = document.createElement("li"), name = document.createElement("b");
    const detail = document.createElement("span");
    write(name, title);
    write(detail, message);
    li.append(name, detail);
    $("log").prepend(li);
    $("empty-log").hidden = true;
    logCount();
  }
  function cell(value) {
    const label = ReviewGame.labels[venue][value-1], picture = venues[venue].symbols[value-1];
    const compact = label.replace("Borderline ", "BL ").replace("Quality", "Qual.");
    const caption = compact === label ? label :
      '<span class="full-label">'+label+'</span><span class="short-label" aria-hidden="true">'+compact+'</span>';
    const row = document.createElement("div");
    row.className = "symbol " + picture;
    row.innerHTML = '<span class="symbol-art">'+pixels(picture)+'</span>'+
      '<span class="score-label" lang="en" aria-label="'+value+'. '+label+'"><b>'+value+'.</b> <span>'+caption+'</span></span>';
    return row;
  }
  function board(values) {
    const wide = values.length >= 4;
    $("reels").classList.toggle("crowded",wide);
    $("reviewers").replaceChildren(...values.map((_,i) => {
      const el = document.createElement("span");
      const number = String(i+1).padStart(2,"0");
      el.innerHTML = '<span class="reviewer-prefix">'+(wide ? "REV. " : "REVIEWER ")+'</span><span class="reviewer-short">R</span>'+number;
      return el;
    }));
    $("reels").replaceChildren(...values.map((score,i) => {
      const reel = document.createElement("div");
      reel.className = "reel";
      reel.setAttribute("role", "group");
      reviewerLabel(reel, i);
      reel.append(cell(score));
      return reel;
    }));
  }
  function tone(hz, duration = 0.07, delay = 0) {
    if (!sound || !audio || audio.state !== "running") return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.value = hz;
    const start = audio.currentTime + delay;
    gain.gain.setValueAtTime(.065, start);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration);
  }
  function controls(locked) {
    busy = locked;
    all("[data-mode], [data-venue], #demo, #advance").forEach(el => el.disabled = locked);
  }
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function roll(reel, value, order) {
    const landing = cell(value);
    if (!reducedMotion.matches && reel.animate) {
      const drum = document.createElement("div");
      drum.className = "drum";
      drum.setAttribute("aria-hidden", "true");
      const pictures = [...new Set(venues[venue].symbols)];
      const destination = pictures.indexOf(venues[venue].symbols[value-1]);
      drum.append(landing);
      for (let i = 1; i <= 8 + order * 2; i++) {
        const face = document.createElement("div");
        face.className = "moving-face";
        face.innerHTML = pixels(pictures[(destination + i) % pictures.length]);
        drum.append(face);
      }
      drum.append(reel.firstElementChild);
      reel.append(drum);
      const rotation = drum.animate([
        {transform: "translateY(calc(-100% + var(--reel-height)))"},
        {transform: "translateY(0)"}
      ], {duration: 1250 + order * 230, easing: "cubic-bezier(.30,.20,.35,1)"});
      await rotation.finished;
    }
    reel.replaceChildren(landing);
    tone(320 + order * 100);
  }
  async function spin(target, startIndex = 0) {
    board(target.map((value,i) => i < startIndex ? value : scores[i] || 1));
    const reels = $("reels");
    reels.setAttribute("aria-busy","true");
    try {
      await Promise.all([...reels.children].slice(startIndex).map((reel,j) =>
        roll(reel, target[startIndex+j], j)));
      scores = [...target];
    } finally {
      reels.setAttribute("aria-busy","false");
    }
  }

  const events = {
    rebuttal: {title: "Rebuttal", art: "pencil", theme: "violet", notes: [392, 494]},
    accept: {title: "Accepted!", art: "paper", theme: "mint", notes: [523, 659, 784]},
    reject: {title: "Rejected", art: "reject", theme: "rose", notes: [330, 262]},
    earlyReject: {title: "Phase 1 Reject", art: "reject", theme: "rose", notes: [330, 262]},
    nominee: {title: "Nominated!", art: "trophy", theme: "violet", notes: [523, 659, 880]},
    bestPaper: {title: "Best Paper!", art: "goldTrophy", theme: "gold", notes: [523, 659, 784, 1047]},
    outstanding: {title: "Outstanding Paper!", art: "goldTrophy", theme: "gold", notes: [587, 740, 880, 1175, 1480]},
    oral: {title: "Oral Presentation!", art: "mic", theme: "stage", notes: [587, 740, 880, 1175]},
    spotlight: {title: "Spotlight!", art: "spark", theme: "stage", notes: [523, 784, 1047, 1319]},
    notSelected: {title: "Not Selected", art: "paper", theme: "quiet", notes: [392]},
    poster: {title: "Poster Presentation", art: "paper", theme: "mint", notes: [523, 659]},
    pending: {title: "Oral Pending", art: "note", theme: "quiet", notes: [392]}
  };
  async function announce(kind, detail) {
    const event = events[kind], panel = $("announcement");
    $("announcement-title").textContent = event.title;
    write($("announcement-detail"), detail);
    $("announcement-art").innerHTML = pixels(event.art);
    panel.className = "event-" + event.theme;
    panel.hidden = false;
    event.notes.forEach((hz,i) => tone(hz, .16, .11 * i));
    await wait(reducedMotion.matches ? 1200 : 2100);
    panel.hidden = true;
  }
  function reset() {
    venue = mode === "demo" ? ReviewGame.demos[Number($("demo").value)].venue : randomVenue;
    round = null;
    step = "ready";
    honorIndex = 0;
    scores = venues[venue].preview;
    $("venue-tag").textContent = mode === "demo" ? venue + " 2027 · DEMO" : venue === "ICLR" ? "ICLR 2027" : venue;
    all("[data-mode]").forEach(b => b.setAttribute("aria-pressed",String(b.dataset.mode === mode)));
    all("[data-venue]").forEach(b => b.setAttribute("aria-pressed",String(b.dataset.venue === venue)));
    $("conferences").hidden = mode === "demo";
    $("demo-field").hidden = mode !== "demo";
    $("paper-title").textContent = ReviewGame.demos[Number($("demo").value)].title;
    write($("venue-note"), venues[venue].note);
    $("log").replaceChildren();
    $("empty-log").hidden = false;
    logCount();
    board(scores);
    tracker(0);
    setScreen("READY TO REVIEW", ["スタートを押して査読を始めよう", "Spin to reveal your scores."],
      ["査読スタート", "Start review"], "STANDBY");
  }
  const playAgain = ["もう一度プレイ", "Play again"];
  async function review(additional) {
    if (!additional) round = mode === "demo" ? ReviewGame.demos[Number($("demo").value)] : ReviewGame.draw(venue);
    const first = venue === "AAAI" && !additional;
    const phase = first ? "Phase 1" : additional ? "Phase 2" : "Review";
    const target = first ? round.initial.slice(0,2) : round.initial;
    setScreen("UNDER REVIEW", [phase + " の査読中…", "Reviewers are scoring your paper…"],
      ["査読中…", "Reviewing…"], "REVIEWING");
    await spin(target, additional ? 2 : 0);
    const sequence = scores.join(" · ");
    record(phase, ["査読スコア　" + sequence, "Scores " + sequence]);
    if (first && round.phase1Reject) {
      record("Decision", "Phase 1 Reject");
      step = "end";
      tracker(0,true);
      setScreen("PHASE 1 REJECT", ["初回査読で不採択が決まりました。", "Your paper was rejected in the first round."], playAgain, "FINISHED");
      await announce("earlyReject", ["Phase 1　" + sequence, "Phase 1 scores " + sequence]);
    } else if (first) {
      step = "additional";
      setScreen("PHASE 1 PASSED", [sequence + "　追加の査読に進みます。", sequence + " — More reviewers will join in Phase 2."],
        ["Phase 2 の査読へ", "Start Phase 2"], "PHASE 1");
    } else {
      step = "rebuttal";
      setScreen("REVIEWS RECEIVED", [sequence + "　初回スコアがそろいました。", "Initial scores " + sequence],
        ["Rebuttal に進む", "Start rebuttal"], "REVIEWED");
    }
  }
  async function rebuttal() {
    tracker(1);
    setScreen("REBUTTAL", ["査読者が反論を確認しています。", "Reviewers are reading your response."],
      ["再評価中…", "Reassessing…"], "REBUTTAL");
    await announce("rebuttal", ["反論・再評価", "Reviewers reconsider their scores"]);
    const changes = round.final.flatMap((s,i) => s === scores[i] ? [] : ["R"+(i+1)+" "+scores[i]+" → "+s]);
    scores = [...round.final];
    board(scores);
    scores.forEach((score,i) => {
      if (score !== round.initial[i]) $("reels").children[i].classList.add("updated");
    });
    const message = changes.length ? changes.join(" / ") : ["全員のスコアが据え置かれました。", "All scores stayed the same."];
    record("Rebuttal",message);
    step = "decision";
    setScreen("REBUTTAL COMPLETE", message, ["採否を確認", "Reveal decision"], "REBUTTAL");
  }
  async function decision() {
    const text = round.accepted ? "Accept" : "Reject";
    const special = Boolean(round.accepted && round.honors?.length);
    const sequence = scores.join(" · ");
    const finalScores = ["最終スコア　" + sequence, "Final scores " + sequence];
    record("Decision", [text + "　" + finalScores[0], text + " · " + finalScores[1]]);
    step = special ? "honors" : "end";
    tracker(2,!special);
    const message = round.accepted ? ["おめでとうございます！ 論文が採択されました。", "Congratulations! Your paper was accepted."]
      : ["今回の論文は不採択となりました。", "Your paper was rejected this time."];
    const next = ["特別審査へ", venue === "SODA" ? "Best Paper selection" : "Reveal presentation"];
    setScreen(text.toUpperCase(), message, special ? next : playAgain, special ? "DECISION" : "FINISHED");
    await announce(round.accepted ? "accept" : "reject", finalScores);
  }
  async function honors() {
    const event = round.honors[honorIndex++];
    const kind = event.kind, message = [event.message, event.messageEn];
    const finished = honorIndex === round.honors.length;
    step = finished ? "end" : "honors";
    record(["特別審査", venue === "SODA" || kind === "outstanding" ? "Award" : "Format"], message);
    tracker(3,finished);
    const title = venue === "SODA" ? "BEST PAPER" : kind === "outstanding" ? "OUTSTANDING PAPER AWARD" : "PRESENTATION";
    const nextAction = [venue === "SODA" ? "選考結果を見る" : "論文賞の結果を見る", "Reveal award result"];
    setScreen(title, message, finished ? playAgain : nextAction, finished ? "FINISHED" : "AWARD");
    await announce(kind, message);
  }
  $("advance").addEventListener("click", async () => {
    if (busy) return;
    controls(true);
    try {
      if (step === "end") reset();
      if (step === "ready" || step === "additional") await review(step === "additional");
      else if (step === "rebuttal") await rebuttal();
      else if (step === "decision") await decision();
      else if (step === "honors") await honors();
    } finally {
      controls(false);
    }
  });
  all("[data-mode]").forEach(b => b.onclick = () => { if(mode !== b.dataset.mode) { mode = b.dataset.mode; reset(); } });
  all("[data-venue]").forEach(b => b.onclick = () => { if(randomVenue !== b.dataset.venue) { randomVenue = b.dataset.venue; reset(); } });
  $("demo").onchange = reset;
  $("help").onclick = () => $("guide").showModal();
  $("close").onclick = () => $("guide").close();
  $("guide").onclick = event => { if(event.target === $("guide")) {
    const r = $("guide").getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) $("guide").close();
  }};
  $("sound").onclick = async () => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { $("sound").disabled = true; soundLabel(); return; }
    sound = !sound;
    $("sound").setAttribute("aria-pressed",String(sound));
    soundLabel();
    $("sound").innerHTML = icon(sound ? "sound" : "mute");
    if (sound) { audio ||= new Audio(); await audio.resume(); tone(520); }
  };
  reset();
})();
