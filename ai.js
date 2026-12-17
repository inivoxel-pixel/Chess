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
    alert("CHESS MATE hanya untuk Computer, Puzzle, dan Review.");
    return;
  }

  const PROXY = "http://127.0.0.1:8787/api/cloud-eval";

  const style = document.createElement("style");
  style.textContent = `
    #${ID}{
      position:fixed;right:12px;top:90px;width:290px;
      max-height:72vh;overflow:auto;z-index:999999;
      background:#101820;color:#e8f5e9;
      border:1px solid #39e879;border-radius:12px;
      box-shadow:0 5px 25px #0009;
      font:13px Arial,sans-serif;padding:12px;
    }
    #${ID} button{
      background:#163d2a;color:white;border:1px solid #39e879;
      border-radius:7px;padding:8px 10px;margin:3px;
    }
    #${ID} button:disabled{opacity:.4}
    #${ID} .head{
      display:flex;justify-content:space-between;
      align-items:center;margin-bottom:9px;font-weight:bold
    }
    #${ID} pre{
      white-space:pre-wrap;word-break:break-word;
      background:#07110b;padding:8px;border-radius:7px;
      max-height:300px;overflow:auto
    }
    #${ID} .muted{color:#9db6a3;font-size:11px}
  `;

  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = ID;
  root.innerHTML = `
    <div class="head">
      <span>♟ CHESS MATE V5.1</span>
      <span>
        <button id="min">−</button>
        <button id="close">×</button>
      </span>
    </div>
    <div id="body">
      <div class="muted">Chess.com Board Detector</div>
      <p id="status">Mencari papan...</p>
      <button id="detect">Detect Board</button>
      <button id="analyze">Analyze Position</button>
      <pre id="output">Belum ada posisi.</pre>
      <div class="muted">
        Analisis untuk latihan, Computer, Puzzle, dan Review.
        Pastikan giliran dan hak rokade benar.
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
    const position = {};

    for (const el of board.querySelectorAll(".piece")) {
      const classes = [...el.classList];
      const piece = classes.find(c => /^(w|b)[kqrbnp]$/.test(c));
      const square = classes.find(c => /^square-[1-8][1-8]$/.test(c));

      if (!piece || !square) continue;

      const match = square.match(/^square-([1-8])([1-8])$/);
      if (!match) continue;

      // Chess.com square-XY: X = rank, Y = file.
      const rank = Number(match[1]);
      const file = Number(match[2]);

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

        row += piece[0] === "w"
          ? piece[1].toUpperCase()
          : piece[1].toLowerCase();
      }

      if (empty) row += empty;
      rows.push(row);
    }

    return rows.join("/");
  }

  function detect() {
    const board = getBoard();

    if (!board) {
      fen = null;
      $("status").textContent = "Papan tidak ditemukan.";
      $("output").textContent = "Pastikan papan sudah selesai dimuat.";
      return;
    }

    const position = readBoard(board);
    const count = Object.keys(position).length;

    if (!count || count > 32) {
      fen = null;
      $("status").textContent = `Jumlah bidak tidak valid: ${count}`;
      $("output").textContent = "Silakan periksa papan.";
      return;
    }

    const kings = Object.values(position).filter(p => p[1] === "k");
    const whiteKings = kings.filter(p => p[0] === "w").length;
    const blackKings = kings.filter(p => p[0] === "b").length;

    if (whiteKings !== 1 || blackKings !== 1) {
      fen = null;
      $("status").textContent = "Posisi raja tidak valid.";
      $("output").textContent = "Deteksi posisi gagal. Coba ulangi.";
      return;
    }

    const placement = toFen(position);

    // Ambil dan validasi FEN lengkap dari Chess.com.
    let liveFen = "";
    try {
      liveFen = window.game?.getFEN?.() || "";
    } catch (e) {}

    const fields = typeof liveFen === "string"
      ? liveFen.trim().split(/\s+/)
      : [];

    const fullFenValid =
      fields.length === 6 &&
      /^[wb]$/.test(fields[1]) &&
      /^(?:-|K?Q?k?q?)$/.test(fields[2]) &&
      /^(?:-|[a-h][36])$/.test(fields[3]) &&
      /^([1-8prnbqkPRNBQK]+\/){7}[1-8prnbqkPRNBQK]+$/.test(fields[0]) &&
      /^\d+$/.test(fields[4]) &&
      /^\d+$/.test(fields[5]);

    if (fullFenValid) {
      fen = fields.join(" ");
    } else {
      fen = placement + " w - - 0 1";
    }

    $("status").textContent = `Papan terdeteksi: ${count} bidak.`;
    $("output").textContent =
      "FEN posisi:\n" + fen +
      (fullFenValid
        ? "\n\nFEN lengkap berhasil dibaca dari Chess.com."
        : "\n\nPERINGATAN: FEN asli tidak tersedia atau tidak cocok dengan papan. FEN sementara digunakan.");
  }

  async function analyze() {
    if (!fen) {
      $("output").textContent = "Klik Detect Board terlebih dahulu.";
      return;
    }

    $("analyze").disabled = true;
    $("status").textContent = "Menghubungi Cloud Eval...";

    try {
      const url = PROXY +
        "?fen=" + encodeURIComponent(fen) +
        "&multiPv=3";

      const response = await fetch(url);

      if (response.status === 404) {
        throw new Error(
          "HTTP 404: Posisi tidak tersedia di Lichess Cloud Eval."
        );
      }

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const data = await response.json();

      if (!Array.isArray(data.pvs) || data.pvs.length === 0) {
        throw new Error("Tidak ada variasi evaluasi untuk posisi ini.");
      }

      $("status").textContent = "Analisis selesai.";

      $("output").textContent =
        "FEN DIKIRIM:\n" + fen + "\n\n" +
        "Kedalaman: " + (data.depth ?? "N/A") + "\n\n" +
        data.pvs.map((pv, i) =>
          `Variasi ${i + 1}\n` +
          `Evaluasi: ${
            pv.cp != null
              ? (pv.cp / 100).toFixed(2)
              : pv.mate != null
                ? "Mate " + pv.mate
                : "N/A"
          }\n` +
          `Langkah: ${pv.moves || "Tidak tersedia"}`
        ).join("\n\n") +
        "\n\nCatatan: FEN hasil deteksi masih memiliki asumsi giliran dan rokade.";
    } catch (error) {
      $("status").textContent = "Analisis gagal.";
      $("output").textContent =
        error.message +
        "\n\nPeriksa proxy Termux dan FEN yang terdeteksi.";
      console.error("[CHESS MATE]", error, fen);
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
