"use strict";

const ReviewGame = (() => {
  const theory = ["Reject", "Weak Reject", "Weak Accept", "Accept", "Strong Accept"];
  const aaai = ["Desk Reject", "Strong Reject", "Clear Reject", "Reject", "Borderline Reject",
    "Borderline Accept", "Accept", "Clear Accept", "Strong Accept", "Award Quality"];
  const labels = { SODA: theory, AAAI: aaai };
  const honors = {
    nominee: {kind: "nominee", message: "Best Paper 候補にノミネート"},
    finalist: {kind: "nominee", message: "Best Paper 候補 10 件にノミネート"},
    bestPaper: {kind: "bestPaper", message: "Best Paper 受賞"},
    notSelected: {kind: "notSelected", message: "Best Paper 選外"},
    oral: {kind: "oral", message: "Oral Presentation に採択"},
    poster: {kind: "poster", message: "Poster Presentation に採択"},
    outstanding: {kind: "outstanding", message: "AAAI Outstanding Paper Award 受賞"},
    pending: {kind: "pending", message: "Oral の結果は未定"}
  };
  const demos = [
    { venue: "SODA", title: "The Balanced Four-Color Theorem", initial: [4, 3, 4], final: [4, 3, 4], accepted: true },
    { venue: "SODA", title: "Online Graph Coloring for k-Colorable Graphs", initial: [5, 4, 5], final: [5, 4, 5], accepted: true, honors: [honors.finalist, honors.notSelected] },
    { venue: "AAAI", title: "Graph Coloring with Color Preferences", initial: [7, 6, 6, 6, 5], final: [7, 6, 6, 7, 5], accepted: true, honors: [honors.pending] },
    { venue: "AAAI", title: "Fair Division with Soft Conflicts", initial: [5, 7, 4], final: [5, 7, 5], accepted: false }
  ];
  const mean = scores => scores.reduce((a, b) => a + b, 0) / scores.length;
  const bounded = (x, min, max) => Math.min(max, Math.max(min, x));
  const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  // Thresholds on a standard-normal opinion, one for each step from 1 to 10.
  // The upper tail is deliberately sparse, including promotions after rebuttal.
  const aaaiThresholds = [-2.05, -1.35, -0.65, 0.07, 0.78, 1.48, 2.16, 2.86, 3.72];
  function revisedScore(score, isAAAI) {
    let rise = isAAAI ? 0.125 : 0.038;
    if (isAAAI && score === 8) rise = 0.03;
    if (isAAAI && score === 9) rise = 0.012;
    const change = Math.random();
    const direction = change < rise ? 1 : change > (isAAAI ? 0.954 : 0.986) ? -1 : 0;
    if (direction === 0) return score;

    // Of the revisions, a small fraction move more than one scale point.
    const size = Math.random();
    let points = 1;
    if (size < (isAAAI ? 0.04 : 0.02)) points = 2;
    if (isAAAI && size < 0.001) points = 3;
    return bounded(score + direction * points, 1, isAAAI ? aaai.length : theory.length);
  }

  function draw(venue) {
    const isAAAI = venue === "AAAI";
    const quality = normal();
    const countDraw = Math.random();
    const count = isAAAI ? (countDraw < 0.14 ? 3 : countDraw < 0.47 ? 4 : 5) : 3;
    // Shared paper quality induces agreement. Each reviewer also has independent noise.
    const initial = Array.from({length: count}, () => {
      const opinion = 0.67 * quality + 0.74 * normal();
      const thresholds = isAAAI ? aaaiThresholds : [-0.98, -0.13, 0.48, 2.01];
      return 1 + thresholds.filter(limit => opinion > limit).length;
    });
    const phase1Reject = isAAAI && mean(initial.slice(0, 2)) + 0.45 * normal() < 4.65;
    if (phase1Reject) return { venue, initial: initial.slice(0, 2), phase1Reject, accepted: false };

    const final = initial.map(score => revisedScore(score, isAAAI));
    const average = mean(final);
    const accepted = isAAAI ? average + 0.47 * normal() >= 5.70 : average + 0.16 * normal() >= 3.45;
    const specialReview = [];
    if (accepted && isAAAI) {
      specialReview.push(average + 0.55 * normal() >= 7.18 ? honors.oral : honors.poster);
      if (average >= 7 && Math.max(...final) >= 8 && Math.random() < 0.012) {
        specialReview.push(honors.outstanding);
      }
    } else if (accepted && average >= 4.33 && Math.random() < 0.36) {
      specialReview.push(honors.nominee, Math.random() < 0.16 ? honors.bestPaper : honors.notSelected);
    }
    return { venue, initial, final, phase1Reject, accepted, honors: specialReview };
  }
  return { labels, demos, draw };
})();
