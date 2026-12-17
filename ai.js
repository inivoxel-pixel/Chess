
(() => {
  const ID = "chess-mate-v2";
  document.getElementById(ID)?.remove();

  const root = document.createElement("div");
  root.id = ID;

  Object.assign(root.style, {
    position: "fixed",
    top: "80px",
    right: "10px",
    width: "min(340px, calc(100vw - 20px))",
    padding: "14px",
    background: "#10151c",
    color: "#eafff2",
    border: "1px solid #16d982",
    borderRadius: "14px",
    zIndex: "2147483647",
    font: "13px Arial",
    boxShadow: "0 5px 30px #000b"
  });

  root.innerHTML = `
    <div id="head" style="display:flex;justify-content:space-between">
      <b style="color:#20ed9b;font-size:17px">♟ CHESS MATE V2</b>
      <button id="close">✕</button>
    </div>

    <div style="margin:12px 0;color:#9bb4a5">
      AUTO POSITION DETECTOR
    </div>

    <div id="side" style="padding:10px;background:#1b2923;border-radius:8px">
      Side: Detecting...
    </div>

    <div id="board" style="margin-top:8px">
      Board: Not detected
    </div>

    <button id="detect" style="
      width:100%;padding:12px;margin-top:12px;
      background:#16c784;border:0;border-radius:8px;
      font-weight:bold;color:#06150e">
      DETECT POSITION
    </button>

    <button id="analyze" style="
      width:100%;padding:12px;margin-top:8px;
      background:#243b30;border:1px solid #16c784;
      border-radius:8px;color:white">
      ANALYZE POSITION
    </button>

    <div id="status" style="margin-top:12px;color:#20ed9b">
      Ready
    </div>

    <div id="result" style="
      margin-top:10px;overflow-wrap:anywhere;line-height:1.8">
    </div>

    <div style="font-size:10px;color:#718c7d;margin-top:12px">
      Practice analyzer · Stockfish cloud evaluation
    </div>
  `;

  document.body.appendChild(root);

  const $ = id => root.querySelector("#" + id);
  let currentFen = null;

  $("close").onclick = () => root.remove();

  function detectBoard() {
    const board = document.querySelector(
      "wc-chess-board, chess-board, .board"
    );

    if (!board) {
      throw Error("Chess board element not found.");
    }

    const nodes = board.querySelectorAll(
      '[data-piece][data-square]'
    );

    if (nodes.length >= 2) {
      const pieces = [];

      nodes.forEach(node => {
        const square = node.dataset.square;
        const piece = node.dataset.piece;

        if (/^[a-h][1-8]$/.test(square) &&
            /^(w|b)(P|N|B|R|Q|K)$/.test(piece)) {
          pieces.push({ square, piece });
        }
      });

      if (pieces.length >= 2) {
        return { board, pieces, method: "data attributes" };
      }
    }

    // Alternative: inspect common chess piece class names.
    const alternatives = board.querySelectorAll(
      '[class*="piece"]'
    );

    const pieces = [];

    alternatives.forEach(node => {
      const classes = [...node.classList].join(" ");

      const pieceMatch = classes.match(
        /(?:^|\s)(wP|wN|wB|wR|wQ|wK|bP|bN|bB|bR|bQ|bK)(?:\s|$)/
      );

      const squareMatch = classes.match(
        /square-([1-8])([1-8])(?:\s|$)/
      );

      if (pieceMatch && squareMatch) {
        pieces.push({
          piece: pieceMatch[1],
          rawSquare: squareMatch[1] + squareMatch[2]
        });
      }
    });

    if (pieces.length) {
      throw Error(
        "Pieces found, but square orientation needs calibration. " +
        "Cannot safely create FEN."
      );
    }

    throw Error(
      "Chess.com DOM does not expose readable square coordinates."
    );
  }

  function createFen(pieces) {
    const board = Array.from(
      { length: 8 },
      () => Array(8).fill(null)
    );

    const map = {
      wP:"P", wN:"N", wB:"B", wR:"R", wQ:"Q", wK:"K",
      bP:"p", bN:"n", bB:"b", bR:"r", bQ:"q", bK:"k"
    };

    for (const item of pieces) {
      const file = item.square.charCodeAt(0) - 97;
      const rank = Number(item.square[1]) - 1;

      if (board[rank][file] !== null) {
        throw Error("Duplicate square detected.");
      }

      board[rank][file] = map[item.piece];
    }

    const rows = [];

    for (let rank = 7; rank >= 0; rank--) {
      let row = "";
      let empty = 0;

      for (let file = 0; file < 8; file++) {
        const piece = board[rank][file];

        if (!piece) {
          empty++;
        } else {
          if (empty) row += empty;
          empty = 0;
          row += piece;
        }
      }

      if (empty) row += empty;
      rows.push(row);
    }

    const fen = rows.join("/") + " w - - 0 1";

    if (!fen.includes("K") || !fen.includes("k")) {
      throw Error("Both kings must be detected.");
    }

    return fen;
  }

  $("detect").onclick = () => {
    try {
      const data = detectBoard();
      currentFen = createFen(data.pieces);

      const white = data.pieces.filter(
        p => p.piece[0] === "w"
      ).length;

      const black = data.pieces.filter(
        p => p.piece[0] === "b"
      ).length;

      $("side").textContent =
        "Pieces detected: " + data.pieces.length;

      $("board").textContent =
        "White: " + white + " | Black: " + black;

      $("status").textContent =
        "Position captured using " + data.method;

      $("result").textContent = "FEN: " + currentFen;

    } catch (error) {
      currentFen = null;
      $("status").textContent = error.message;
      $("result").textContent =
        "This board layout needs a compatible DOM reader.";
    }
  };

  $("analyze").onclick = async () => {
    if (!currentFen) {
      $("status").textContent =
        "Detect a supported position first.";
      return;
    }

    $("status").textContent = "Analyzing...";
    $("result").textContent = "";

    try {
      const url = new URL(
        "https://lichess.org/api/cloud-eval"
      );

      url.searchParams.set("fen", currentFen);
      url.searchParams.set("multiPv", "3");

      const response = await fetch(url);

      if (response.status === 404) {
        throw Error("Position not found in cloud database.");
      }

      if (!response.ok) {
        throw Error("HTTP " + response.status);
      }

      const data = await response.json();

      data.pvs.forEach((pv, i) => {
        const card = document.createElement("div");

        card.style.cssText =
          "padding:10px;margin:8px 0;background:#1b2923;" +
          "border-radius:8px;overflow-wrap:anywhere";

        const heading = document.createElement("b");
        heading.textContent = "Variation " + (i + 1);

        const score = document.createElement("div");
        score.textContent = pv.mate !== undefined
          ? "Mate in " + Math.abs(pv.mate)
          : "Evaluation: " + (pv.cp / 100).toFixed(2);

        const moves = document.createElement("div");
        moves.textContent = "Moves: " + pv.moves;

        card.append(heading, score, moves);
        $("result").appendChild(card);
      });

      $("status").textContent =
        "Depth " + data.depth + " · Analysis complete";

    } catch (error) {
      $("status").textContent = error.message;
    }
  };
})();
