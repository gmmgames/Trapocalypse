// ------------------------------------------------------------
// winter.js
// Puts a cap of snow on the logo during the holiday season. The picture is read once it has
// loaded, the top edge of the artwork is found column by column, and a lumpy white drift is
// painted along it. If anything goes wrong (the picture is missing, or the browser will not let
// a page read it) the plain logo simply stays.
// ------------------------------------------------------------

const Winter = {
  snowLogo(img) {
    try {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || img.dataset.snowy) return;
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const c = canvas.getContext("2d");
      c.drawImage(img, 0, 0);
      const pixels = c.getImageData(0, 0, w, h).data;
      const solid = (x, y) => pixels[(y * w + x) * 4 + 3] > 150;
      const unit = Math.max(2, Math.round(h / 38));   // how big a drift is, scaled to the picture
      for (let x = 0; x < w; x++) {
        let top = -1;
        for (let y = 0; y < h; y++) if (solid(x, y)) { top = y; break; }
        if (top < 0) continue;
        let depth = unit * (1.5 + 0.8 * Math.sin(x * 0.11) + 0.6 * Math.sin(x * 0.037 + 2) + 0.35 * Math.sin(x * 0.29));
        while (depth > 1 && (top + Math.floor(depth) >= h || !solid(x, top + Math.floor(depth)))) depth -= 1;   // stay on the letter
        if (depth < 1) continue;
        c.fillStyle = "#ffffff"; c.fillRect(x, Math.max(0, top - 1), 1, depth + 1);
        c.fillStyle = "#cfe6f7"; c.fillRect(x, top + Math.max(1, depth * 0.7), 1, Math.max(1, depth * 0.3));   // a blue shadow along the underside
      }
      img.dataset.snowy = "1";
      img.src = canvas.toDataURL("image/png");
    } catch (error) { /* keep the plain logo */ }
  },

  start() {
    if (!Level.winterSeason()) return;
    const img = document.getElementById("menu-logo");
    if (!img) return;
    if (img.complete && img.naturalWidth) this.snowLogo(img);
    else img.addEventListener("load", () => this.snowLogo(img), { once: true });
  },
};

window.addEventListener("DOMContentLoaded", () => Winter.start());