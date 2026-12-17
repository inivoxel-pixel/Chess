(() => {
  const ID = "chess-mate-v3";
  document.getElementById(ID)?.remove();

  const root = document.createElement("section");
  root.id = ID;
  root.style.cssText = "position:fixed;top:70px;right:8px;width:min(360px,calc(100vw - 16px));max-height:82vh;overflow:auto;padding:14px;background:#10151c;color:#eafff2;border:1px solid #16d982;border-radius:14px;z-index:2147483647;font:13px Arial,sans-serif;box-shadow:0 8px 32px #000c";

  root.innerHTML =
    '<header style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b style="color:#20ed9b;font-size:17px">♟ CHESS MATE V3</b><button id="close" class="cm-btn">✕</button></header>' +
    '<p style="color:#9bb4a5;margin:9px 0">Puzzle & game-review analyzer · FEN / PGN</p>' +
    '<div style="display:flex;gap:6px;margin-bottom:8px"><button id="fenTab" class="cm-tab active">FEN</button><button id="pgnTab" class="cm-tab">PGN</button></div>' +
    '<textarea id="source" spellcheck="false" style="box-sizing:border-box;width:100%;height:105px;padding:10px;background:#080d13;color:#eafff2;border:1px solid #29483b;border-radius:9px;resize:vertical" placeholder="Paste FEN position here..."></textarea>' +
    '<div style="display:flex;gap:7px;margin-top:8px"><button id="load" class="cm-primary" style="flex:1">LOAD POSITION</button><button id="analyze" class="cm-secondary" style="flex:1">ANALYZE</button></div>' +
    '<div id="status" style="margin:10px 0;color:#20ed9b">Loading chess rules...</div>' +
    '<div id="meta" style="color:#9bb4a5;margin-bottom:8px"></div>' +
    '<div id="board" style="display:grid;grid-template-columns:repeat(8,1fr);border:2px solid #334b3d;border-radius:5px;overflow:hidden"></div>' +
    '<div style="display:flex;gap:7px;margin-top:8px"><button id="copy" class="cm-secondary" style="flex:1">COPY FEN</button><button id="start" class="cm-secondary" style="flex:1">START POSITION</button></div>' +
    '<div id="result" style="margin-top:10px;line-height:1.6;overflow-wrap:anywhere"></div>' +
    '<small style="display:block;color:#718c7d;margin-top:12px">For puzzles, study positions and completed-game review. No live-game automation.</small>';

  const style = document.createElement("style");
  style.textContent = "#" + ID + " button{cursor:pointer;border:0;border-radius:8px;padding:10px;font-weight:700}#" + ID + " .cm-btn{background:#38434b;color:white}#" + ID + " .cm-tab{flex:1;background:#202b32;color:#c9d8d0}#" + ID + " .cm-tab.active{background:#14583d;color:#fff;border:1px solid #16c784}#" + ID + " .cm-primary{background:#16c784;color:#06150e}#" + ID + " .cm-secondary{background:#243b30;color:#fff;border:1px solid #16c784}#" + ID + " button:disabled{opacity:.5;cursor:wait}";
  document.head.appendChild(style);
  document.body.appendChild(root);

  const $ = id => root.querySelector("#" + id);
  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const glyph = {wK:"♔",wQ:"♕",wR:"♖",wB:"♗",wN:"♘",wP:"♙",bK:"♚",bQ:"♛",bR:"♜",bB:"♝",bN:"♞",bP:"♟"};
  let ChessCtor = null, game = null, mode = "fen", currentFen = START_FEN;

  function status(message, bad=false) {
    $("status").textContent = message;
    $("status").style.color = bad ? "#ff9b9b" : "#20ed9b";
  }

  function loadChessLibrary() {
    if (window.Chess) { ChessCtor = window.Chess; return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.min.js";
      script.onload = () => {
        if (window.Chess) { ChessCtor = window.Chess; resolve(); }
        else reject(new Error("Chess rules library did not initialize."));
      };
      script.onerror = () => reject(new Error("Could not load chess.js. Check your connection."));
      document.head.appendChild(script);
    });
  }

  function renderBoard() {
    const board = game.board(), host = $("board");
    host.replaceChildren();
    const files = "abcdefgh";
    board.forEach((rank, r) => rank.forEach((piece, f) => {
      const cell = document.createElement("div");
      cell.style.cssText = "aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:clamp(22px,7vw,36px);position:relative;background:" + ((r+f)%2 ? "#769656" : "#eeeed2");
      if (piece) {
        const span = document.createElement("span");
        span.textContent = glyph[(piece.color === "w" ? "w" : "b") + piece.type.toUpperCase()];
        span.style.color = piece.color === "w" ? "#fff" : "#171717";
        span.style.textShadow = piece.color === "w" ? "0 1px 2px #333" : "0 1px 2px #aaa";
        cell.appendChild(span);
      }
      if (f === 0) {
        const label = document.createElement("small");
        label.textContent = String(8-r);
        label.style.cssText = "position:absolute;left:3px;top:2px;font-size:9px;color:#263326";
        cell.appendChild(label);
      }
      if (r === 7) {
        const label = document.createElement("small");
        label.textContent = files[f];
        label.style.cssText = "position:absolute;right:3px;bottom:1px;font-size:9px;color:#263326";
        cell.appendChild(label);
      }
      host.appendChild(cell);
    }));
    currentFen = game.fen();
    $("meta").textContent = (game.turn() === "w" ? "White" : "Black") + " to move · " + game.history().length + " half-moves loaded · " + (game.in_check() ? "Check" : "Not in check");
  }

  function loadFen() {
    const candidate = new ChessCtor();
    if (!candidate.load($("source").value.trim())) throw new Error("Invalid FEN. Check the six FEN fields.");
    game = candidate;
    renderBoard();
    $("result").replaceChildren();
    status("FEN position loaded.");
  }

  function loadPgn() {
    const pgn = $("source").value.trim();
    if (!pgn) throw new Error("Paste a PGN game first.");
    const candidate = new ChessCtor();
    if (!candidate.load_pgn(pgn)) throw new Error("PGN could not be parsed. Check its notation.");
    game = candidate;
    renderBoard();
    $("result").replaceChildren();
    status("PGN loaded · showing final position.");
  }

  function addLineCard(pv, index) {
    const card = document.createElement("div");
    card.style.cssText = "padding:10px;margin:8px 0;background:#1b2923;border-radius:8px";
    const title = document.createElement("b");
    title.textContent = "Variation " + (index + 1);
    const score = document.createElement("div");
    score.textContent = pv.mate !== undefined ? "Mate score: " + pv.mate : "Centipawn score: " + (Number(pv.cp || 0) / 100).toFixed(2);
    const moves = document.createElement("div");
    moves.textContent = "PV (UCI): " + (pv.moves || "Not supplied");
    card.append(title, score, moves);
    $("result").appendChild(card);
  }

  $("close").onclick = () => { root.remove(); style.remove(); };
  $("fenTab").onclick = () => {
    mode = "fen"; $("fenTab").classList.add("active"); $("pgnTab").classList.remove("active");
    $("source").placeholder = "Paste FEN position here...";
  };
  $("pgnTab").onclick = () => {
    mode = "pgn"; $("pgnTab").classList.add("active"); $("fenTab").classList.remove("active");
    $("source").placeholder = "Paste a completed game's PGN here...";
  };
  $("load").onclick = () => {
    try { mode === "fen" ? loadFen() : loadPgn(); }
    catch (error) { status(error.message, true); }
  };
  $("start").onclick = () => {
    game = new ChessCtor(); $("source").value = START_FEN; mode = "fen";
    $("fenTab").classList.add("active"); $("pgnTab").classList.remove("active");
    renderBoard(); $("result").replaceChildren(); status("Starting position loaded.");
  };
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText(currentFen); status("FEN copied."); }
    catch (_) {
      $("source").value = currentFen; mode = "fen";
      $("fenTab").classList.add("active"); $("pgnTab").classList.remove("active");
      status("FEN placed in the text field; copy it manually.");
    }
  };
  $("analyze").onclick = async () => {
    if (!game) { status("Load a valid FEN or PGN first.", true); return; }
    const button = $("analyze"); button.disabled = true; $("result").replaceChildren();
    status("Querying Lichess Cloud Eval...");
    try {
      const url = new URL("https://lichess.org/api/cloud-eval");
      url.searchParams.set("fen", currentFen); url.searchParams.set("multiPv", "3");
      const response = await fetch(url.toString());
      if (response.status === 404) throw new Error("No cloud evaluation is stored for this position.");
      if (!response.ok) throw new Error("Lichess returned HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data.pvs) || !data.pvs.length) throw new Error("No variations were returned.");
      data.pvs.forEach(addLineCard);
      status("Analysis found · depth " + data.depth + " · cloud data");
    } catch (error) {
      status(error.message + " You can still inspect or edit the loaded position.", true);
    } finally { button.disabled = false; }
  };

  $("source").value = START_FEN;
  loadChessLibrary().then(() => {
    game = new ChessCtor(); renderBoard(); status("Ready · paste FEN or switch to PGN.");
  }).catch(error => status(error.message, true));
})();
