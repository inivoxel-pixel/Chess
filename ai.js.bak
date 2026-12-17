
(() => {
  if (document.getElementById("chess-mate-tool")) {
    document.getElementById("chess-mate-tool").remove();
    return;
  }

  const root = document.createElement("div");
  root.id = "chess-mate-tool";

  Object.assign(root.style, {
    position: "fixed",
    top: "90px",
    right: "12px",
    width: "min(340px, calc(100vw - 24px))",
    background: "#10151c",
    color: "#e8fff2",
    border: "1px solid #16d982",
    borderRadius: "14px",
    padding: "14px",
    zIndex: "2147483647",
    font: "13px Arial",
    boxShadow: "0 5px 35px #000b"
  });

  root.innerHTML = `
    <div id="cm-head" style="
      display:flex;justify-content:space-between;
      align-items:center;cursor:move;margin-bottom:12px">
      <b style="color:#20ed9b;font-size:16px">
        ♟ CHESS MATE
      </b>
      <button id="cm-close">✕</button>
    </div>

    <div style="color:#9aabb0;margin-bottom:8px">
      Stockfish Cloud Analyzer
    </div>

    <textarea id="cm-fen" rows="3"
      placeholder="Paste FEN position here..."
      style="width:100%;box-sizing:border-box;
      background:#080d12;color:white;border:1px solid #285c46;
      border-radius:8px;padding:9px;resize:vertical"></textarea>

    <button id="cm-analyze" style="
      width:100%;margin-top:9px;padding:11px;
      background:#16c784;color:#06150e;
      font-weight:bold;border:0;border-radius:8px">
      ANALYZE POSITION
    </button>

    <div id="cm-status" style="margin-top:12px;color:#9daeb0">
      Waiting for FEN...
    </div>

    <div id="cm-results" style="
      margin-top:10px;line-height:1.8;overflow-wrap:anywhere">
    </div>

    <div style="margin-top:12px;color:#728b82;font-size:10px">
      Analysis for puzzles and practice.
      Powered by Lichess Cloud Eval.
    </div>
  `;

  document.body.appendChild(root);

  const $ = id => root.querySelector("#" + id);

  $("cm-close").onclick = () => root.remove();

  // Floating panel drag
  let drag = false, sx = 0, sy = 0, ox = 0, oy = 0;

  $("cm-head").addEventListener("pointerdown", e => {
    if (e.target.tagName === "BUTTON") return;
    drag = true;
    sx = e.clientX;
    sy = e.clientY;
    const r = root.getBoundingClientRect();
    ox = r.left;
    oy = r.top;
    $("cm-head").setPointerCapture(e.pointerId);
  });

  $("cm-head").addEventListener("pointermove", e => {
    if (!drag) return;
    root.style.left = Math.max(0, ox + e.clientX - sx) + "px";
    root.style.top = Math.max(0, oy + e.clientY - sy) + "px";
    root.style.right = "auto";
  });

  $("cm-head").addEventListener("pointerup", () => drag = false);
  $("cm-head").addEventListener("pointercancel", () => drag = false);

  function validFen(fen) {
    const parts = fen.trim().split(/\s+/);
    if (parts.length !== 6) return false;
    const ranks = parts[0].split("/");
    if (ranks.length !== 8) return false;

    for (const rank of ranks) {
      let count = 0;
      for (const ch of rank) {
        if (/[1-8]/.test(ch)) count += Number(ch);
        else if (/[prnbqkPRNBQK]/.test(ch)) count++;
        else return false;
      }
      if (count !== 8) return false;
    }

    return /^[wb]$/.test(parts[1]) &&
      /^(?:-|K?Q?k?q?)$/.test(parts[2]) &&
      /^(?:-|[a-h][36])$/.test(parts[3]);
  }

  $("cm-analyze").onclick = async () => {
    const fen = $("cm-fen").value.trim();
    const status = $("cm-status");
    const results = $("cm-results");
    const button = $("cm-analyze");

    results.innerHTML = "";

    if (!validFen(fen)) {
      status.textContent = "Invalid FEN. Check your position.";
      return;
    }

    button.disabled = true;
    status.textContent = "Searching engine database...";

    try {
      const url = new URL("https://lichess.org/api/cloud-eval");
      url.searchParams.set("fen", fen);
      url.searchParams.set("multiPv", "3");

      const response = await fetch(url, {
        headers: { Accept: "application/json" }
      });

      if (response.status === 404) {
        status.textContent =
          "Position not available in cloud database.";
        return;
      }

      if (!response.ok) {
        throw new Error("Engine HTTP " + response.status);
      }

      const data = await response.json();

      if (!data.pvs || !data.pvs.length) {
        status.textContent = "No analysis available.";
        return;
      }

      status.textContent =
        "Analysis depth: " + data.depth +
        " | Nodes: " + data.knodes + "k";

      data.pvs.forEach((pv, index) => {
        const moves = pv.moves.split(" ");
        const firstMove = moves[0] || "-";

        let evaluation = pv.mate !== undefined
          ? "MATE IN " + Math.abs(pv.mate)
          : "Evaluation: " +
            (pv.cp / 100).toFixed(2);

        const card = document.createElement("div");

        Object.assign(card.style, {
          background: "#192820",
          border: "1px solid #285c46",
          borderRadius: "8px",
          padding: "10px",
          marginBottom: "8px"
        });

        const title = document.createElement("b");
        title.style.color = index === 0 ? "#20ed9b" : "#d5e9dd";
        title.textContent = "LINE " + (index + 1);

        const evalText = document.createElement("div");
        evalText.textContent = evaluation;

        const moveText = document.createElement("div");
        moveText.style.color = "#b8e8ce";
        moveText.textContent = "Best move: " + firstMove;

        const variation = document.createElement("div");
        variation.style.color = "#91a99a";
        variation.style.fontSize = "11px";
        variation.textContent = "PV: " + moves.join(" ");

        card.append(title, evalText, moveText, variation);
        results.appendChild(card);
      });

      status.textContent += " | Analysis complete";

    } catch (err) {
      status.textContent = "Error: " + err.message;
    } finally {
      button.disabled = false;
    }
  };
})();

