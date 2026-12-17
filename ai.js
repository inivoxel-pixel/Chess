
(() => {
  const ID = "chess-mate-v4";
  document.getElementById(ID)?.remove();

  const path = location.pathname.toLowerCase();
  const liveGame = /\/(live\/)?game\/[^/]+/.test(path) &&
    !/\/(review|analysis)/.test(path);

  const allowed =
    path.includes("/play/computer") ||
    path.includes("/puzzles") ||
    path.includes("/analysis") ||
    /\/game\/[^/]+\/(review|analysis)/.test(path) ||
    path.includes("/games/archive");

  const root = document.createElement("div");
  root.id = ID;
  root.style.cssText = `
    position:fixed;right:8px;top:65px;
    width:min(270px,calc(100vw - 16px));
    max-height:65vh;overflow:auto;z-index:2147483647;
    background:#101820;color:#eafff2;
    border:1px solid #16c784;border-radius:12px;
    box-shadow:0 8px 28px #000b;padding:10px;
    font:12px Arial
  `;

  root.innerHTML = `
    <header style="display:flex;align-items:center;gap:6px">
      <b style="color:#20e69a;flex:1;font-size:15px">♟ CHESS MATE V4</b>
      <button id="min">−</button>
      <button id="close">✕</button>
    </header>

    <div id="body">
      <p id="scope" style="color:#9bb8aa"></p>

      <button id="detect" class="main">DETECT BIDAK</button>

      <p id="status">Menunggu deteksi...</p>
      <p id="count"></p>

      <div id="board" style="
        display:grid;grid-template-columns:repeat(8,1fr);
        width:100%;aspect-ratio:1;border:1px solid #456;
      "></div>

      <label>Giliran</label>
      <select id="turn">
        <option value="w">Putih</option>
        <option value="b">Hitam</option>
      </select>

      <label>FEN</label>
      <textarea id="fen" placeholder="FEN akan muncul di sini"></textarea>

      <div class="buttons">
        <button id="copy" class="sub">COPY FEN</button>
        <button id="analyze" class="sub">ANALYZE</button>
      </div>

      <div id="result"></div>

      <small style="color:#718b7d">
        Untuk puzzle, mode komputer, dan review.
      </small>
    </div>
  `;

  const style = document.createElement("style");
  style.textContent = `
    #${ID} button,#${ID} select,#${ID} textarea {
      box-sizing:border-box;border-radius:7px;
      padding:8px;font-size:12px;
    }
    #${ID} button {
      border:0;background:#263840;color:white;
      font-weight:bold;
    }
    #${ID} .main {
      width:100%;background:#16c784;color:#07150e;
    }
    #${ID} .sub {
      flex:1;background:#244334;
      border:1px solid #16a875;
    }
    #${ID} .buttons {
      display:flex;gap:6px;margin-top:7px;
    }
    #${ID} label {
      display:block;margin-top:8px;color:#a9c2b4;
    }
    #${ID} select,#${ID} textarea {
      width:100%;background:#080d12;color:white;
      border:1px solid #355;margin-top:4px;
    }
    #${ID} textarea {height:65px;resize:vertical}
    #${ID} #status {color:#20e69a}
  `;
  document.head.appendChild(style);
  document.body.appendChild(root);

  const $ = id => root.querySelector("#" + id);

  const pieces = {
    wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",
    bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"
  };

  let currentFen = "";

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").style.color = error ? "#ff9999" : "#20e69a";
  }

  $("scope").textContent = liveGame
    ? "Pertandingan live terdeteksi."
    : allowed
      ? "Mode latihan/review terdeteksi."
      : "Buka puzzle, komputer, atau halaman review.";

  if (!allowed || liveGame) {
    $("detect").disabled = true;
    $("analyze").disabled = true;
    status("Deteksi dinonaktifkan pada halaman ini.", true);
  }

  function getBoard() {
    const candidates = [
      ...document.querySelectorAll(
        "wc-chess-board, chess-board, .board"
      )
    ];

    return candidates.find(board =>
      board.querySelector(".piece")
    );
  }

  function detectBoard() {
    if (!allowed || liveGame) return;

    const board = getBoard();

    if (!board) {
      status("Papan catur tidak ditemukan.", true);
      return;
    }

    const grid = Array.from(
      { length: 8 },
      () => Array(8).fill("")
    );

    let detected = 0;
    let skipped = 0;

    board.querySelectorAll(".piece").forEach(element => {
      const classes = [...element.classList];

      const pieceClass = classes.find(c =>
        /^(w|b)[kqrbnp]$/i.test(c)
      );

      const squareClass = classes.find(c =>
        /^square-[1-8][1-8]$/.test(c)
      );

      if (!pieceClass || !squareClass) {
        skipped++;
        return;
      }

      const file = Number(squareClass[7]) - 1;
      const rank = Number(squareClass[8]) - 1;

      const color = pieceClass[0].toLowerCase();
      const type = pieceClass[1].toLowerCase();

      grid[7 - rank][file] =
        color === "w" ? type.toUpperCase() : type;

      detected++;
    });

    if (!detected) {
      status("Bidak belum terbaca. Struktur halaman berbeda.", true);
      return;
    }

    const placement = grid.map(row => {
      let result = "";
      let empty = 0;

      for (const piece of row) {
        if (!piece) {
          empty++;
        } else {
          if (empty) result += empty;
          result += piece;
          empty = 0;
        }
      }

      if (empty) result += empty;
      return result;
    }).join("/");

    currentFen =
      placement + " " + $("turn").value + " - - 0 1";

    $("fen").value = currentFen;
    $("count").textContent =
      `${detected} bidak terbaca · ${skipped} tidak dikenali`;

    renderBoard(grid);

    status("Deteksi selesai. Periksa posisi dan giliran.");
  }

  function renderBoard(grid) {
    const container = $("board");
    container.replaceChildren();

    grid.forEach((row, r) => {
      row.forEach((piece, f) => {
        const cell = document.createElement("div");

        cell.style.cssText = `
          aspect-ratio:1;
          display:grid;
          place-items:center;
          background:${(r + f) % 2 ? "#769656" : "#eeeed2"};
          font-size:clamp(17px,5vw,27px);
        `;

        if (piece) {
          const key =
            (piece === piece.toUpperCase() ? "w" : "b") +
            piece.toLowerCase();

          cell.textContent = pieces[key];
          cell.style.color = key[0] === "w" ? "white" : "#171717";
        }

        container.appendChild(cell);
      });
    });
  }

  $("detect").onclick = detectBoard;

  $("turn").onchange = () => {
    if (!currentFen) return;

    const fields = currentFen.split(" ");
    fields[1] = $("turn").value;
    currentFen = fields.join(" ");
    $("fen").value = currentFen;
  };

  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("fen").value);
      status("FEN berhasil disalin.");
    } catch {
      $("fen").select();
      status("Salin FEN secara manual.");
    }
  };

  $("analyze").onclick = async () => {
    const fen = $("fen").value.trim();

    if (!fen) {
      status("Deteksi papan terlebih dahulu.", true);
      return;
    }

    $("result").textContent = "Menganalisis posisi...";

    try {
      const url = new URL(
        "https://lichess.org/api/cloud-eval"
      );

      url.searchParams.set("fen", fen);
      url.searchParams.set("multiPv", "3");

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Evaluasi tidak tersedia.");
      }

      const data = await response.json();

      $("result").replaceChildren();

      if (!data.pvs?.length) {
        throw new Error("Belum ada evaluasi untuk posisi ini.");
      }

      data.pvs.forEach((pv, index) => {
        const item = document.createElement("p");

        item.textContent =
          `Variasi ${index + 1}: ` +
          (pv.mate !== undefined
            ? `Mate ${pv.mate}`
            : `Score ${((pv.cp || 0) / 100).toFixed(2)}`) +
          ` · ${pv.moves}`;

        $("result").appendChild(item);
      });

      status("Analisis selesai · depth " + data.depth);

    } catch (error) {
      $("result").textContent = error.message;
      status("Analisis gagal.", true);
    }
  };

  $("min").onclick = () => {
    $("body").hidden = !$("body").hidden;
    $("min").textContent = $("body").hidden ? "+" : "−";
  };

  $("close").onclick = () => {
    root.remove();
    style.remove();
  };

  if (allowed && !liveGame) {
    setTimeout(detectBoard, 1000);
  }
})();
