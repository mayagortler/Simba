// Original backdrop: a grainy paper-cut valley seen from a very high bridge.
(function () {
  const canvas = document.getElementById("land");
  let seed = 1;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

  function paint() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr); seed = 7;
    const fill = c => { g.fillStyle = c; g.fill(); };
    const oval = (x, y, rx, ry, c) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); fill(c); };
    const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const poly = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); fill(c); };

    // sky
    rect(0, 0, W, H, "#f8f4e6");
    for (let y = 0; y < H * .2; y += 5) for (let x = (y / 5 % 2) * 2.5; x < W; x += 5) oval(x, y, 1.5 * (1 - y / (H * .2)), 1.5 * (1 - y / (H * .2)), "#9cc9d6");

    // a ridge: a soft wavy band reaching to the bottom of the screen
    const ridge = (top, amp, c) => {
      const step = W / 3, ys = [0, 1, 2, 3].map(() => top + rnd(-amp, amp));
      g.beginPath(); g.moveTo(0, ys[0]);
      for (let i = 0; i < 3; i++) g.bezierCurveTo(step * (i + .4), ys[i] - amp, step * (i + .6), ys[i + 1] - amp, step * (i + 1), ys[i + 1]);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath(); fill(c);
    };
    const cypress = (x, y, s, c) => { rect(x - s * .08, y - s * .3, s * .16, s * .4, "#8a4b2c"); oval(x, y - s * 1.1, s * .34, s, c); };
    const bush = (x, y, s, c, dot) => {
      oval(x, y, s, s * .7, c); oval(x - s * .65, y + s * .18, s * .62, s * .48, c); oval(x + s * .65, y + s * .2, s * .6, s * .46, c);
      if (dot) for (let i = 0; i < 6; i++) oval(x + rnd(-.8, .8) * s, y + rnd(-.45, .35) * s, s * .09, s * .09, dot);
    };
    const house = (x, y, s) => {
      rect(x - s, y - s * .9, s * 2, s * 1.2, "#fbf8ef");
      poly([[x - s * 1.2, y - s * .9], [x - s * .5, y - s * 1.8], [x + s * .9, y - s * 1.8], [x + s * 1.3, y - s * .9]], "#d2603b");
      rect(x - s * .15, y - s * .3, s * .35, s * .6, "#8a4b2c"); rect(x + s * .45, y - s * .45, s * .28, s * .28, "#8a4b2c");
    };

    ridge(H * .17, H * .015, "#b9d3c4");
    ridge(H * .205, H * .025, "#86b56a");
    for (const [fx, fy] of [[.08, .2], [.12, .202], [.9, .198]]) cypress(W * fx, H * fy, 11, "#2c6650");
    house(W * .83, H * .212, 7);
    ridge(H * .27, H * .03, "#5f9d55");
    house(W * .09, H * .285, 8); cypress(W * .93, H * .29, 16, "#245b47");
    ridge(H * .35, H * .025, "#a9c563");

    // valley floor: patchwork fields, furrowed
    const fields = ["#8fb556", "#c3d174", "#6aa35a", "#dcd783", "#4f8f58", "#a9c563"];
    for (let i = 0, y = H * .42; y < H; i++, y += H * (.055 + i * .006)) {
      ridge(y, H * .018, fields[i % fields.length]);
      g.strokeStyle = "#ffffff30"; g.lineWidth = 2;
      const side = i % 2 ? W * .66 : -W * .05;
      for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(side + k * W * .045, y + 8); g.lineTo(side + k * W * .045 - 14, y + H * .045); g.stroke(); }
    }
    // a river far below
    g.strokeStyle = "#86bfd0"; g.lineCap = "round";
    let px = W * .62, py = H * .36;
    for (let i = 1; i <= 8; i++) {
      const nx = W * (i % 2 ? .3 : .68), ny = H * (.36 + i * .085);
      g.lineWidth = 3 + i * 3; g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(px, py + H * .05, nx, ny - H * .05, nx, ny); g.stroke();
      px = nx; py = ny;
    }
    // trees and bushes hugging both edges, growing as they get closer
    const paints = [["#e9785a", null], ["#f1c4c4", "#de7a75"], ["#efc24f", "#dca338"], ["#a9d3d2", "#5fa3a0"], ["#7f9c3f", null]];
    for (let i = 0; i < 12; i++) {
      const left = i % 2 === 0, y = H * (.37 + i * .054), s = 12 + i * 2.6;
      const x = left ? rnd(-4, W * .1) : W - rnd(-4, W * .1);
      if (i % 3 === 0) { cypress(x + (left ? s : -s), y, s * 1.5, "#2f7152"); cypress(x, y + 8, s, "#4c82ad"); }
      const [c, dot] = paints[i % paints.length];
      bush(x, y + s * .5, s, c, dot);
    }
    for (let i = 0; i < 34; i++) {
      const x = rnd(0, W), y = rnd(H * .45, H);
      oval(x, y, 2.2, 2.2, ["#fffaf0", "#e2553a", "#3568a8", "#f0a0a8"][i % 4]);
    }
    // someone tiny, a long way down
    const hx = W * .17, hy = H * .73;
    oval(hx + 6, hy + 8, 7, 2, "#2c665066"); rect(hx - 2, hy, 4, 8, "#c4533a"); rect(hx - 3, hy - 8, 6, 8, "#3568a8"); oval(hx, hy - 11, 3, 3, "#1d1a1a");

    // mist between the bridge and the ground
    for (const [y, h, a] of [[.19, .07, "cc"], [.4, .1, "70"], [.66, .12, "45"]]) {
      const m = g.createLinearGradient(0, H * y, 0, H * (y + h));
      m.addColorStop(0, "#f8f4e600"); m.addColorStop(.5, "#f8f4e6" + a); m.addColorStop(1, "#f8f4e600");
      g.fillStyle = m; g.fillRect(0, H * y, W, H * h);
    }
    rect(0, 0, W, H, "#f8f4e62b"); // a light veil keeps the controls readable
    // paper grain
    for (let i = 0, n = W * H / 22; i < n; i++) rect(rnd(0, W), rnd(0, H), 1.3, 1.3, i % 2 ? "#ffffff30" : "#1c3a2a1a");
  }

  let timer;
  addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(paint, 150); });
  paint();
})();
