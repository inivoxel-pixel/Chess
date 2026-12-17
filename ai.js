
(() => {
  "use strict";

  const ID = "chess-mate-v5";
  document.getElementById(ID)?.remove();

  const path = location.pathname.toLowerCase();

  const allowed =
    path.includes("/play/computer") ||
    path.includes("/puzzles") ||
    path.includes("/analysis") ||
    /\/game\/[^/]+\/(review|analysis)/.test(path) ||
    path.includes("/games/archive");

  if (!allowed) {
    alert("Chess Mate V5 hanya berjalan di Computer, Puzzle, dan Review.");
    return;
  }

  const style = document.createElement("style");
  style.textContent = `
    #${ID}{
      position:fixed;right:12px;top:90px;width:270px;
      max-height:65vh;overflow:auto;z-index:999999;
      background:#101820;color:#e8f5e9;
      border:1px solid #39e879;border-radius:12px;
      box-shadow:0 5px 25px #0009;
      font:13px Arial,sans-serif;padding:12px;
    }
    #${ID} button{
      background:#163d2a;color:white;border:1px solid #39e879;
      border-radius:7px;padding:7px 10px;margin:3px;
    }
    #${ID} button:disabled{opacity:.4}
    #${ID} .head{display:flex;justify-content:space-between;
      align-items:center;margin-bottom:9px;font-weight:bold}
    #${ID} pre{white-space:pre-wrap;word-break:break-word;
      background:#07110b;padding:8px;border-radius:7px}
    #${ID} .muted{color:#9db6a3;font-size:11px}
  `;

  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = ID;
  root.innerHTML = `
    <div class="head">
      <span>♟ CHESS MATE V5</span>
      <span>
        <button id="min">−</button>
        <button id="close">×</button>
      </span>
    </div>
    <div id="body">
      <div class="muted">Chess.com board detector</div>
      <p id="status">Mencari papan...</p>
      <button id="detect">Detect Board</button>
      <button id="analyze">Analyze Position</button>
      <pre id="output">Belum ada posisi.</pre>
      <div class="muted">
        Analisis posisi untuk Computer, Puzzle, dan Review.
        Periksa kembali posisi dan giliran sebelum menggunakan hasil.
      </div>
    </div>
  `;

  document.body.appendChild(root);

  const $ = id => root.querySelector("#" + id);

  let fen = null;
  let minimized = false;

  function getBoard() {
    return document.querySelector("wc-chess-board");
  }

  function readBoard(board) {
    const pieces = [...board.querySelectorAll(".piece")];
    const position = {};

    for (const el of pieces) {
      const classes = [...el.classList];
      const piece = classes.find(c => /^(w|b)[kqrbnp]$/.test(c));
      const square = classes.find(c => /^square-[1-8][1-8]$/.test(c));

      if (!piece || !square) continue;

      const match = square.match(/^square-([1-8])([1-8])$/);
      if (!match) continue;

      const file = Number(match[1]);
      const rank = Number(match[2]);

      position[`${file}${rank}`] = piece;
    }

    return position;
  }

  function toFen(position) {
    const rows = [];

    for (let rank = 8; rank >= 1; rank--) {
      let row = "";
      let empty = 0;

      for (let file = 1; file <= 8; file++) {
        const piece = position[`${file}${rank}`];

        if (!piece) {
          empty++;
          continue;
        }

        if (empty) {
          row += empty;
          empty = 0;
        }

        const color = piece[0];
        const type = piece[1];

        row += color === "w"
          ? type.toUpperCase()
          : type.toLowerCase();
      }

      if (empty) row += empty;
      rows.push(row);
    }

    return rows.join("/");
  }

  function detect() {
    const board = getBoard();

    if (!board) {
      $("status").textContent = "Papan tidak ditemukan.";
      $("output").textContent = "Pastikan halaman sudah selesai dimuat.";
      fen = null;
      return;
    }

    const position = readBoard(board);
    const count = Object.keys(position).length;

    if (count !== 32) {
      $("status").textContent = `Terdeteksi ${count}/32 bidak.`;
      $("output").textContent =
        "Posisi belum lengkap atau ada koordinat yang tidak terbaca.\n" +
        [...board.querySelectorAll(".piece")]
          .map(el => el.className)
          .join("\n");
      fen = null;
      return;
    }

    const placement = toFen(position);

    fen = placement + " w - - 0 1";

    $("status").textContent = "Papan ditemukan: 32 bidak.";
    $("output").textContent =
      "FEN sementara:\n" + fen +
      "\n\nCatatan: giliran, rokade, dan en passant belum diketahui.";
  }

  async function analyze() {
    if (!fen) {
      $("output").textContent = "Klik Detect Board terlebih dahulu.";
      return;
    }

    $("analyze").disabled = true;
    $("status").textContent = "Menghubungi Lichess Cloud Eval...";

    try {
      const url =
        "http://127.0.0.1:8787/api/cloud-eval?fen=" +
        encodeURIComponent(fen) +
        "&multiPv=3";

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Cloud Eval tidak tersedia: HTTP " + response.status);
      }

      const data = await response.json();

      if (!data.pvs || !data.pvs.length) {
        throw new Error("Analisis tidak tersedia untuk posisi ini.");
      }

      $("status").textContent = "Analisis selesai.";

      $("output").textContent =
        "FEN:\n" + fen + "\n\n" +
        data.pvs.map((pv, i) =>
          `Variasi ${i + 1}\n` +
          `Evaluasi: ${pv.cp != null ? (pv.cp / 100).toFixed(2) : pv.mate != null ? "Mate " + pv.mate : "N/A"}\n` +
          `Langkah: ${pv.moves}`
        ).join("\n\n");

    } catch (error) {
      $("status").textContent = "Analisis gagal.";
      $("output").textContent = error.message;
    } finally {
      $("analyze").disabled = false;
    }
  }

  $("detect").addEventListener("click", detect);
  $("analyze").addEventListener("click", analyze);

  $("min").addEventListener("click", () => {
    minimized = !minimized;
    $("body").style.display = minimized ? "none" : "block";
    $("min").textContent = minimized ? "+" : "−";
  });

  $("close").addEventListener("click", () => {
    root.remove();
    style.remove();
  });

  detect();
})();
