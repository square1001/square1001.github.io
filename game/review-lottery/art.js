"use strict";

const ArcadeArt = (() => {
  // Each character paints a single pixel in a reel symbol.
  const palette = {
    k:"#332e4a", w:"#fffdfa", l:"#f5edff", p:"#bc96f0", v:"#976bd3", u:"#7758a7",
    g:"#6fd5ad", m:"#36ab88", h:"#d6ffdd", d:"#268068", y:"#ffda76", a:"#f2ac43",
    o:"#ce773e", r:"#f1989e", e:"#d76a79", f:"#ffe2bf", b:"#afbce4", n:"#69789f"
  };
  const pictures = {
    paper: [
      "     kkkkkkkkkkk     ","    kwwwwwwwwwwpk    ","    kwwhhwwwwwkpvk   ",
      "    kwghhgwwwwkppvk  ","    kwggggwwwwkkkkkk ","    kwwwwwwwwwwwwwpk ",
      "    kwwkkkkkkkwwwlpk ","    kwwwwwwwwwwwwlpk ","    kwwkkkkkwwwwwlpk ",
      "    kwwwwwwwwwkkkkk  ","    kwwwwwwwkkghhhgk ","    kwwkkkkkghggwggmk",
      "    kwwwwwwkgggwwggmk","    kwwwwwkggwkwgggmk","    kwwwwwkggwwggggmk",
      "    kwwwwwkgggwgggmdk","    kllllllkgggggmmdk","    kpppppppkmmmmmdk ",
      "     kkkkkkkkkddddk  ","               kkk   "
    ],
    pencil: [
      "              kkkk   ","             krrrkk  ","            krwwrrrk ",
      "           krrwrrrek ","          kbbkrrreek ","         kybbbkreeek ",
      "        kywybbbkekk  ","       kywyaybbbk    ","      kywyayokkk     ",
      "     kywyayook       ","    kywyayook        ","   kywyayook         ",
      "  kffyayook          ","  kfffaook           "," kfffffkk            ",
      " kkkffk              "," knkkk               "," kkk                 "
    ],
    trophy: [
      "    kkkkkkkkkkkk     "," kkkklllllllllvkkkk  ","klllklwwppppppvkllvk ",
      "klkkklwpppppppvkkkvk ","klk klwpppwpppvk kvk ","klk klwppwwwppvk kvk ",
      "klvkkllpwwwwwpvkkvvk "," kllkllppwwwppukvvk  ","  kkkklpppwppukkkk   ",
      "      klppppvuk      ","       kpppvuk       ","        kpvuk        ",
      "         kvk         ","         klk         ","        klpvk        ",
      "      kkkppvvkk      ","     kllpppppvvk     ","     kkkkkkkkkkk     ",
      "    kyyyyyyyyyyak    ","    kkaaaaaaaaakk    ","     kkkkkkkkkkk     "
    ],
    reject: [
      "   kkkkkkkkkk    ","   kwwwwwwwrkk   ","   kwwwwwwwkrrk  ","   kwwwwwwwkkkkk ",
      "   kwwkkkkwwwwrk ","   kwwwwwwwwwwrk ","   kwwkkkkkkwwrk ","   kwwwwwwwwwwrk ",
      "   kwwwwwkkkkkk  ","   kwwwkkrrrrrrk ","   kwwkrrwrrrwrek","   kwwkrrrwrwrrek",
      "   kwwkrrrrwrrrek","   krrkrrrwrwrrek","   kkkkrrwrrrwrek","       krrrrrrek ",
      "        kkkkkkk  "
    ],
    note: [
      "   kkkkkkkkkkk    ","   kwwwwwwwwwkk   ","   kwwwyywwwkffk  ","   kwwwyywwwkkkkk ",
      "   kwwwwwwwwwwwak ","   kwwkkkkkkwwwak ","   kwwwwwwwwwwwak ","   kwwkkkkwwwwwak ",
      "   kwwwwwwwkkkwwk ","   kwwwwwkkyyykkk ","   kwwwwkyyywyyak ","   kwwwkyyyykyyaak",
      "   kwwwkyyyykyyaak","   kwwkyyyyykyyyak","   kffkyyyyyyyyyaak","   kkkkyyyyykyyyaak",
      "      kyyyyyyyyyaaak","      kkkkkkkkkkkkkk"
    ],
    mic: [
      "        kkkkkk  ","       kllpppvk ","      klppppvvk ","      klpkkppuk ",
      "      kppppvvuk ","      kpkppkvuk ","       kpppvuk  ","      kkkvvuk   ",
      "     kbnnkkk    ","    kbbnnk      ","   kbbnnk       ","  kbbnnk        ",
      "   knnk         ","    kk          "
    ],
    spark: ["   yy   ","   yy   ","  yyyy  ","yyyaayyy","yyyaayyy","  yyyy  ","   yy   ","   yy   "],
    cabinet: [
      "   kkkkkkkkkkk  ","   klllllllpvk  ","   kkkkkkkkkvk  ","   kgggkgggkvk  ",
      "   kghgkghgkvk  ","   kgggkgggkvk  ","   kkkkkkkkkvk  ","  kplllppppvvk  ",
      " kpllllpppvvykk "," kkkkkkkkkkkkkk "," kplpppppvvvvvk "," kplkkpppvvvvvk ",
      " kppkkpppvvvvvk "," kpppppppvvvvvk "," kkkkkkkkkkkkkk "
    ]
  };
  const cache = {};
  function pixels(key) {
    if (cache[key]) return cache[key];
    const gold = key === "goldTrophy";
    const rows = pictures[gold ? "trophy" : key], width = Math.max(...rows.map(row => row.length));
    const colors = gold ? {...palette, l: "#fff1ae", p: "#ffcf61", v: "#eba544", u: "#c67b36"} : palette;
    // One path per color keeps a moving strip of sprites light enough to animate.
    const paths = {};
    rows.forEach((row, y) => [...row].forEach((cell, x) => {
      if (colors[cell]) paths[cell] = (paths[cell] || "") + "M"+x+" "+y+"h1v1h-1z";
    }));
    const shapes = Object.entries(paths).map(([cell, path]) =>
      '<path fill="'+colors[cell]+'" d="'+path+'"/>').join('');
    return cache[key] = '<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 '+width+' '+rows.length+'">'+shapes+'</svg>';
  }
  const paths = {
    mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
    sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.5 2.5 0 1 1 4.1 2c-1 .7-1.6 1.1-1.6 2.5m0 2.5v.1"/>',
    play:'<path d="m6 4 13 8-13 8z" fill="currentColor" stroke-linejoin="round"/>',
    settings:'<path d="M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11"/><path d="M8 3v6m6 0v6m-8 0v6" stroke-width="3"/>',
    dice:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1" stroke-width="3"/>',
    film:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M7 4l3 5m4-5 3 5m-7 3 4 2-4 2z"/>',
    route:'<path d="M5 6h9a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h10"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/>',
    log:'<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>'
  };
  function icon(key) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[key]+'</svg>'; }
  const glyphs = {R:["11110","11011","11011","11110","11100","11010","11011"],E:["11111","11000","11000","11110","11000","11000","11111"],V:["11011","11011","11011","11011","11011","01010","00100"],I:["1111","0110","0110","0110","0110","0110","1111"],W:["1100011","1100011","1100011","1101011","1111111","1110111","1100011"],S:["01111","11000","11000","01110","00011","00011","11110"],L:["11000","11000","11000","11000","11000","11000","11111"],O:["01110","11011","11011","11011","11011","11011","01110"],T:["111111","001100","001100","001100","001100","001100","001100"],Y:["11011","11011","01010","00100","00100","00100","00100"]," ":["00"]};
  function marquee(str) {
    let x = 0, shapes = '';
    for (const char of str) {
      const rows = glyphs[char];
      rows.forEach((row,y) => [...row].forEach((bit,i) => { if(bit==="1") shapes += 'M'+(x+i)+' '+y+'h1v1h-1z'; }));
      x += rows[0].length+1;
    }
    return '<svg aria-hidden="true" viewBox="0 0 '+(x-1)+' 7" shape-rendering="crispEdges"><path fill="currentColor" d="'+shapes+'"/></svg>';
  }
  return { pixels, icon, marquee };
})();
