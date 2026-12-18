"use strict";

const ReviewGame = (() => {
  const theory = ["Reject", "Weak Reject", "Weak Accept", "Accept", "Strong Accept"];
  const aaai = ["Desk Reject", "Strong Reject", "Clear Reject", "Reject", "Borderline Reject",
    "Borderline Accept", "Accept", "Clear Accept", "Strong Accept", "Award Quality"];
  const labels = {
    SODA: theory,
    AAAI: aaai,
    ICLR: ["Clear Reject", "Weak Reject", "Weak Accept", "Clear Accept"]
  };
  const honors = {
    nominee: {kind: "nominee", message: "Best Paper 候補にノミネート", messageEn: "Your paper is on the Best Paper shortlist."},
    finalist: {kind: "nominee", message: "Best Paper 候補 10 件にノミネート", messageEn: "Your paper is one of 10 Best Paper finalists."},
    bestPaper: {kind: "bestPaper", message: "Best Paper 受賞", messageEn: "You won the Best Paper Award!"},
    notSelected: {kind: "notSelected", message: "Best Paper 選外", messageEn: "Your paper did not win Best Paper."},
    oral: {kind: "oral", message: "Oral Presentation に採択", messageEn: "Selected for an oral presentation."},
    spotlight: {kind: "spotlight", message: "Spotlight に選出", messageEn: "Selected for a spotlight presentation."},
    poster: {kind: "poster", message: "Poster Presentation に採択", messageEn: "Selected for a poster presentation."},
    outstanding: {kind: "outstanding", message: "AAAI Outstanding Paper Award 受賞", messageEn: "You won the AAAI Outstanding Paper Award!"},
    iclrAward: {kind: "outstanding", message: "ICLR Outstanding Paper Award 受賞", messageEn: "You won the ICLR Outstanding Paper Award!"},
    pending: {kind: "pending", message: "Oral の結果は未定", messageEn: "The oral presentation decision is still pending."}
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

  // The six-class ICLR model from experiment/iclr.py. Each class gives one
  // reviewer's joint probabilities in row-major order (initial x final).
  // Only model parameters are needed at play time.
  const iclrClasses = [
    {weight: 0.291651067, probabilities: [
      0.086824004, 0.023127156, 0.000002984, 0.000001218,
      0.000033221, 0.600438393, 0.096668233, 0.000255224,
      0.000010160, 0.000070985, 0.174388023, 0.009478379,
      0.000000555, 0.000139176, 0.000537593, 0.008024697
    ]},
    {weight: 0.120189281, probabilities: [
      0.039059684, 0.072996279, 0.000006911, 0.000004577,
      0.004343279, 0.514241000, 0.110593854, 0.006201391,
      0.001894941, 0.010565923, 0.222576497, 0.006878656,
      0.000002124, 0.000005713, 0.000005604, 0.010623567
    ]},
    {weight: 0.226946069, probabilities: [
      0.013301475, 0.022025818, 0.009859451, 0.000003476,
      0.002830248, 0.207403815, 0.312302158, 0.002203441,
      0.000008158, 0.000003335, 0.392008860, 0.025599706,
      0.000081140, 0.000013634, 0.000020153, 0.012335133
    ]},
    {weight: 0.224043843, probabilities: [
      0.381314758, 0.004845221, 0.000107170, 0.000000687,
      0.006779742, 0.491225368, 0.000024995, 0.000002324,
      0.000628233, 0.010107446, 0.099288640, 0.000009737,
      0.000000485, 0.000357141, 0.000576454, 0.004731600
    ]},
    {weight: 0.066902417, probabilities: [
      0.078123803, 0.051710782, 0.000030307, 0.000007907,
      0.015118677, 0.260643731, 0.195782474, 0.000164799,
      0.000159157, 0.000017547, 0.340070556, 0.000127481,
      0.000004902, 0.000465869, 0.001238062, 0.056333945
    ]},
    {weight: 0.070267323, probabilities: [
      0.027303353, 0.013765247, 0.015524052, 0.000820283,
      0.002627064, 0.113639645, 0.273318495, 0.019117396,
      0.000006471, 0.000007724, 0.319133259, 0.124778388,
      0.000004455, 0.000019754, 0.001284298, 0.088650114
    ]}
  ];

  // Coefficients of the regularized log-linear adjustment, in features() order.
  const iclrCorrection = [
    0.163821687, 0.242396181, 0.119594817, -0.525812685, 0.027367455, -0.133563547,
    -0.115569568, 0.221765660, -0.171139599, -0.135838622, 0.090468352, 0.201014574,
    0.115510789, 0.043859842, -0.031816028, -0.143049898, -0.055831616, -0.037007148,
    0.052024913, -0.044137424, -0.013583323, -0.047141372, -0.071790352, -0.071570060,
    -0.068726344, -0.077008042, -0.032276359, 0.008095694, 0.014353507, 0.094669824,
    -0.009466865, 0.100889192, 0.136655112, 0.050905529, -0.012575941, 0.028466946,
    -0.002452440, -0.028540107, 0.029667197, 0.073715783, -0.032960575, 0.036936957,
    -0.042406893, -0.045673639, -0.116212189, 0.048399661, 0.073530096, -0.095169929,
    0.085061514, 0.023152078, 0.103401652
  ];

  function correctionWeight(pairs) {
    const counts = Array(8).fill(0);
    for (const pair of pairs) {
      counts[Math.floor(pair / 4)]++;
      counts[4 + pair % 4]++;
    }
    let index = 0;
    let logWeight = 0;
    for (const n of counts) logWeight += iclrCorrection[index++] * n;
    for (let i = 0; i < counts.length; i++) {
      for (let j = i; j < counts.length; j++) {
        logWeight += iclrCorrection[index++] * counts[i] * counts[j];
      }
    }

    // Match ranks only for the histogram-distance features. Preserve each
    // simulated reviewer's actual pair of scores when displaying the result.
    const before = pairs.map(pair => Math.floor(pair / 4)); // already sorted
    const after = pairs.map(pair => pair % 4).sort((a,b) => a - b);
    const delta = after.map((score, i) => score - before[i]);
    const change = delta.reduce((sum, d) => sum + d, 0);
    const moved = delta.filter(d => d !== 0).length;
    const squared = delta.reduce((sum, d) => sum + d*d, 0);
    const features = [Math.abs(change), moved, squared, change === 0,
      change === 1, change === 2, moved === 0];
    for (const feature of features) logWeight += iclrCorrection[index++] * feature;
    return Math.exp(logWeight);
  }

  // Enumerate unordered sets of reviewer pairs once per reel count, including
  // outcomes never observed in the training sample. Multiplicity accounts for
  // every ordering of a set (n! divided by the repeated-pair factorials).
  const iclrDistributions = new Map();
  function iclrDistribution(count) {
    if (iclrDistributions.has(count)) return iclrDistributions.get(count);
    const outcomes = [];
    let total = 0;
    function enumerate(pairs, multiplicity, repeats) {
      if (pairs.length === count) {
        let probability = 0;
        for (const group of iclrClasses) {
          let mass = group.weight;
          for (const pair of pairs) mass *= group.probabilities[pair];
          probability += mass;
        }
        total += probability * multiplicity * correctionWeight(pairs);
        outcomes.push({pairs, cumulative: total});
        return;
      }
      const last = pairs[pairs.length - 1];
      for (let pair = last ?? 0; pair < 16; pair++) {
        const copies = pair === last ? repeats + 1 : 1;
        enumerate([...pairs, pair], multiplicity * (pairs.length + 1) / copies, copies);
      }
    }
    enumerate([], 1, 0);
    const distribution = {outcomes, total};
    iclrDistributions.set(count, distribution);
    return distribution;
  }

  function drawICLRReviews(count) {
    const {outcomes, total} = iclrDistribution(count);
    const ticket = Math.random() * total;
    let lo = 0, hi = outcomes.length - 1;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (outcomes[mid].cumulative > ticket) hi = mid;
      else lo = mid + 1;
    }
    const pairs = [...outcomes[lo].pairs];
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    return {
      initial: pairs.map(pair => 1 + Math.floor(pair / 4)),
      final: pairs.map(pair => 1 + pair % 4)
    };
  }

  // Logistic fit to aggregate decision rates with ridge regularization.
  function iclrAcceptance(scores) {
    const average = mean(scores);
    const margin = average - 8 / 3;
    const support = scores.filter(score => score >= 3).length / scores.length;
    const variance = mean(scores.map(score => (score - average) ** 2));
    const logOdds = -0.2561 + 3.356 * margin + 2.5119 * (support - 0.5)
      + (0.275 * margin - 0.2248) * variance + 0.0827 * (scores.length - 3)
      + (support > 0.5 ? 0.2843 : 0);
    return 1 / (1 + Math.exp(-logOdds));
  }

  // Six quality classes approximate a standard normal via Gauss-Hermite
  // quadrature. All reviewers share a class and a response to the rebuttal.
  const qualityClasses = [
    {quality: -3.32426, cumulative: 0.002556},
    {quality: -1.88918, cumulative: 0.091172},
    {quality: -0.61671, cumulative: 0.5},
    {quality:  0.61671, cumulative: 0.908828},
    {quality:  1.88918, cumulative: 0.997444},
    {quality:  3.32426, cumulative: 1}
  ];
  const profiles = {
    AAAI: {
      thresholds: [-2.05, -1.35, -0.65, 0.10, 0.81, 1.51, 2.19, 2.86, 3.74],
      shared: 0.67, rise: 0.074, fall: 0.042, feedback: 0.72, agreement: 0.53,
      qualityEffect: 0.42, highScoreRise: {8: 0.23, 9: 0.09},
      double: 0.04, triple: 0.001
    },
    SODA: {
      thresholds: [-0.98, -0.13, 0.48, 2.01],
      shared: 0.67, rise: 0.037, fall: 0.013, feedback: 0.25, agreement: 0.22,
      qualityEffect: 0.06, highScoreRise: {},
      double: 0.02, triple: 0
    }
  };

  function revisedScore(score, profile, response, average) {
    // An unusually low review is more likely to rise during discussion.
    const effect = response + profile.agreement * (average - score);
    const max = profile.thresholds.length + 1;
    const rise = score === max ? 0 : profile.rise * (profile.highScoreRise[score] ?? 1);
    const fall = score === 1 ? 0 : profile.fall;
    const up = rise * Math.exp(effect);
    const down = fall * Math.exp(-effect);
    const stay = 1 - rise - fall;
    const ticket = Math.random() * (stay + up + down);
    if (ticket < stay) return score;
    const direction = ticket < stay + up ? 1 : -1;
    const size = Math.random();
    const points = size < profile.triple ? 3 : size < profile.double ? 2 : 1;
    return bounded(score + direction * points, 1, max);
  }

  function drawReviews(venue) {
    const countDraw = Math.random();
    if (venue === "ICLR") {
      return drawICLRReviews(countDraw < 0.9091 ? 3 : countDraw < 0.9918 ? 4 : 5);
    }
    const profile = profiles[venue];
    const qualityDraw = Math.random();
    const {quality} = qualityClasses.find(group => qualityDraw < group.cumulative);
    const noise = Math.sqrt(1 - profile.shared ** 2);
    function review() {
      const opinion = profile.shared * quality + noise * normal();
      return 1 + profile.thresholds.filter(limit => opinion > limit).length;
    }
    const initial = [review(), review()];
    if (venue === "AAAI" && mean(initial) + 0.45 * normal() < 4.65) {
      return {initial, phase1Reject: true};
    }
    const count = venue === "SODA" ? 3 : countDraw < 0.14 ? 3 : countDraw < 0.47 ? 4 : 5;
    while (initial.length < count) initial.push(review());
    const response = profile.feedback * normal() + profile.qualityEffect * quality;
    const average = mean(initial);
    const final = initial.map(score => revisedScore(score, profile, response, average));
    return {initial, final};
  }

  function draw(venue) {
    const {initial, final, phase1Reject = false} = drawReviews(venue);
    if (phase1Reject) return {venue, initial, phase1Reject, accepted: false};
    const average = mean(final);
    let accepted;
    if (venue === "ICLR") accepted = Math.random() < iclrAcceptance(final);
    else if (venue === "AAAI") accepted = average + 0.47 * normal() >= 5.70;
    else accepted = average + 0.16 * normal() >= 3.45;

    const specialReview = [];
    if (accepted && venue === "ICLR") {
      const presentation = average + 0.34 * normal();
      if (presentation >= 3.68) specialReview.push(honors.oral);
      else if (presentation >= 3.35) specialReview.push(honors.spotlight);
      else specialReview.push(honors.poster);
      if (average >= 3.33 && Math.random() < 0.003) specialReview.push(honors.iclrAward);
    } else if (accepted && venue === "AAAI") {
      specialReview.push(average + 0.55 * normal() >= 7.18 ? honors.oral : honors.poster);
      if (average >= 7 && Math.max(...final) >= 8 && Math.random() < 0.012) {
        specialReview.push(honors.outstanding);
      }
    } else if (accepted && average >= 4.33 && Math.random() < 0.36) {
      specialReview.push(honors.nominee, Math.random() < 0.16 ? honors.bestPaper : honors.notSelected);
    }
    return {venue, initial, final, phase1Reject, accepted, honors: specialReview};
  }
  return { labels, demos, draw };
})();
