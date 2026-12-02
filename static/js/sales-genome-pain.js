(function () {
  var D = window.SG_PAIN;
  if (!D) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function pct(x) { return (x * 100).toFixed(1) + "%"; }
  function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } }

  // ---- Seller-wise pain taxonomy ----
  var tax = document.getElementById("sg-pain-tax");
  if (tax) {
    var vendors = D.vendors.map(function (v, i) { return { v: v, i: i }; })
      .sort(function (a, b) { return a.v.n.localeCompare(b.v.n); });
    var corpusTot = sum(D.corpus.dm);
    var topBySub = D.sub.map(function () { return []; });
    D.pains.forEach(function (p, i) { topBySub[p[1]].push(i); });
    topBySub.forEach(function (l) { l.sort(function (a, b) { return D.pains[b][2] - D.pains[a][2]; }); l.splice(6); });

    tax.innerHTML =
      '<div class="sg-controls"><label for="sg-pain-seller">Seller</label> <select id="sg-pain-seller"><option value="">All sellers (representative corpus)</option>' +
      vendors.map(function (x) { return '<option value="' + x.i + '">' + esc(x.v.n) + " (" + fmt(x.v.np) + " pains)</option>"; }).join("") +
      "</select></div>" +
      '<div class="sg-legend" id="sg-pain-legend"></div><div id="sg-pain-bars"></div>' +
      '<div class="sg-controls" style="margin-top:14px"><input id="sg-pain-filter" type="search" placeholder="Filter pains (e.g. latency, attribution, compliance)" aria-label="Filter pain taxonomy"> ' +
      '<button type="button" id="sg-pain-expand">Expand all</button> <button type="button" id="sg-pain-collapse">Collapse all</button></div>' +
      '<p class="sg-sub" id="sg-pain-note"></p><div id="sg-pain-tree"></div><p id="sg-pain-none" class="sg-sub" hidden>No matches.</p>';

    var sel = document.getElementById("sg-pain-seller");
    var filt = document.getElementById("sg-pain-filter");
    var treeEl = document.getElementById("sg-pain-tree");

    function drawBars(v) {
      var share = D.dom.map(function (_, i) { return v ? v.dm[i] / sum(v.dm) : D.corpus.dm[i] / corpusTot; });
      var base = D.dom.map(function (_, i) { return D.corpus.dm[i] / corpusTot; });
      var scale = Math.ceil(Math.max.apply(null, share.concat(base)) * 20) / 20;
      var order = D.dom.map(function (_, i) { return i; }).sort(function (a, b) { return share[b] - share[a]; });
      document.getElementById("sg-pain-legend").innerHTML = v
        ? '<span class="sg-legend-bar"></span> share of ' + esc(v.n) + '&rsquo;s pain evidence <span class="sg-legend-tick"></span> corpus share <span class="sg-lift-hi">1.3&times;</span> lift &ge; 1.25&times;'
        : '<span class="sg-legend-bar"></span> share of pain mentions across the representative corpus';
      document.getElementById("sg-pain-bars").innerHTML = order.map(function (i) {
        var s = share[i], b = base[i], lift = b ? s / b : 0;
        var cls = lift >= 1.25 ? "sg-lift-hi" : "sg-lift";
        return '<div class="sg-row" title="' + esc(D.dom[i].n + ": " + D.dom[i].d) + '">' +
          '<div class="sg-lab"><span class="sg-sw" style="background:' + D.dom[i].c + '"></span>' + esc(D.dom[i].n) + "</div>" +
          '<div class="sg-track"><div class="sg-fill" style="width:' + (s / scale * 100) + "%;background:" + D.dom[i].c + '"></div>' +
          (v ? '<div class="sg-tick" style="left:' + (b / scale * 100) + '%"></div>' : "") + "</div>" +
          '<div class="sg-val">' + pct(s) + (v ? ' <span class="' + cls + '">' + lift.toFixed(1) + "&times;</span>" : "") + "</div></div>";
      }).join("");
    }

    function drawTree(v) {
      var bySub = {};
      if (v) {
        v.p.forEach(function (x) { (bySub[D.pains[x[0]][1]] = bySub[D.pains[x[0]][1]] || []).push(x); });
      } else {
        topBySub.forEach(function (l, si) { bySub[si] = l.map(function (pi) { return [pi, D.pains[pi][2]]; }); });
      }
      var byDom = D.dom.map(function () { return []; });
      Object.keys(bySub).forEach(function (si) { byDom[D.sub[si][1]].push(+si); });
      var domScore = byDom.map(function (l) { return sum(l.map(function (si) { return sum(bySub[si].map(function (x) { return x[1]; })); })); });
      var domOrder = D.dom.map(function (_, i) { return i; }).filter(function (i) { return byDom[i].length; })
        .sort(function (a, b) { return v ? domScore[b] - domScore[a] : 0; });

      function pain(x) {
        var p = D.pains[x[0]];
        var meta = v ? fmt(x[1]) + " evidence links" : fmt(p[2]) + " mentions &middot; " + fmt(p[3]) + " seller" + (p[3] === 1 ? "" : "s");
        return '<li class="sg-item" data-t="' + esc(p[0].toLowerCase()) + '">' + esc(p[0]) + ' <span class="sg-meta">' + meta + "</span></li>";
      }
      treeEl.innerHTML = domOrder.map(function (di) {
        var d = D.dom[di];
        var subs = byDom[di].sort(function (a, b) {
          return sum(bySub[b].map(function (x) { return x[1]; })) - sum(bySub[a].map(function (x) { return x[1]; }));
        });
        var dmeta = v ? fmt(domScore[di]) + " evidence links &middot; " + subs.length + " subthemes"
          : fmt(D.corpus.dm[di]) + " mentions &middot; " + subs.length + " subthemes &middot; " + fmt(sum(subs.map(function (si) { return D.sub[si][3]; }))) + " pains";
        return '<details class="sg-node sg-fam sg-item" data-t="' + esc((d.n + " " + d.d).toLowerCase()) + '" style="border-left-color:' + d.c + '">' +
          "<summary>" + esc(d.n) + ' <span class="sg-meta">' + dmeta + "</span></summary>" +
          '<div class="sg-body"><p class="sg-desc">' + esc(d.d) + "</p>" +
          subs.map(function (si) {
            var s = D.sub[si], l = bySub[si];
            var smeta = v ? fmt(sum(l.map(function (x) { return x[1]; }))) + " evidence links &middot; " + l.length + " pain" + (l.length === 1 ? "" : "s")
              : fmt(s[2]) + " mentions &middot; " + fmt(s[3]) + " pains";
            var more = v ? 0 : s[3] - l.length;
            return '<details class="sg-node sg-item" data-t="' + esc(s[0].toLowerCase()) + '"><summary>' + esc(s[0]) + ' <span class="sg-meta">' + smeta + "</span></summary>" +
              '<div class="sg-body"><ul class="sg-leaf">' + l.map(pain).join("") +
              (more > 0 ? '<li class="sg-more">+ ' + fmt(more) + " more pain" + (more === 1 ? "" : "s") + "</li>" : "") + "</ul></div></details>";
          }).join("") + "</div></details>";
      }).join("");
      document.getElementById("sg-pain-note").innerHTML = v
        ? "Pains attributed to " + esc(v.n) + " (via its capabilities or its customers&rsquo; case studies), showing up to 80 with the most evidence."
        : fmt(D.corpus.np) + " canonical pains in " + D.corpus.ns + " subthemes and " + D.dom.length + " domains. Showing the most frequently mentioned pains per subtheme.";
    }

    function apply(el, q) {
      var self = el.getAttribute("data-t").indexOf(q) >= 0;
      var kids = el.matches("details") ? el.querySelectorAll(":scope > .sg-body > .sg-item, :scope > .sg-body > ul > .sg-item") : [];
      var any = false;
      kids.forEach(function (k) { if (apply(k, self ? "" : q)) any = true; });
      var show = self || any;
      el.hidden = !show;
      if (el.matches("details")) el.open = q !== "" && any;
      return show;
    }
    function runFilter() {
      var q = filt.value.trim().toLowerCase(), n = 0;
      treeEl.querySelectorAll(":scope > .sg-item").forEach(function (f) { if (apply(f, q)) n++; });
      if (!q) treeEl.querySelectorAll("details").forEach(function (d) { d.open = false; });
      document.getElementById("sg-pain-none").hidden = n > 0;
    }
    function draw() {
      var v = sel.value === "" ? null : D.vendors[+sel.value];
      drawBars(v);
      drawTree(v);
      if (filt.value.trim()) runFilter();
    }
    function setOpen(o) { treeEl.querySelectorAll("details").forEach(function (d) { d.open = o; }); }
    document.getElementById("sg-pain-expand").addEventListener("click", function () { setOpen(true); });
    document.getElementById("sg-pain-collapse").addEventListener("click", function () { setOpen(false); });
    filt.addEventListener("input", runFilter);
    sel.addEventListener("change", draw);
    draw();
  }

  // ---- Illustrative evidence graph ----
  var gEl = document.getElementById("sg-graph");
  if (gEl) {
    var NS = "http://www.w3.org/2000/svg";
    var COLS = ["Seller", "Products", "Capabilities", "Pains", "Customers"];
    var TYPES = ["Seller", "Product", "Capability", "Pain", "Customer"];
    var RELS = ["offers", "provides", "addresses", "experiences"];
    var FILL = ["#333", "#eaf1fb", "#eaf5ea", null, "#fdf0e3"];
    var STROKE = ["#333", "#7a9cc6", "#7fae7f", null, "#d4a06a"];
    var W = 860, NW = 150, GAP = (W - 5 * NW) / 4, LH = 15, PAD = 7, VGAP = 12, TOP = 38;
    var names = Object.keys(D.graphs);

    gEl.innerHTML =
      '<div class="sg-controls"><label for="sg-graph-seller">Seller</label> <select id="sg-graph-seller">' +
      names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + "</option>"; }).join("") +
      "</select></div>" +
      '<div class="sg-graph-wrap"><svg id="sg-graph-svg" role="img" aria-label="Illustrative Sales Genome subgraph"></svg></div>' +
      '<div class="sg-legend" id="sg-graph-legend"></div>' +
      '<div id="sg-graph-detail" class="sg-detail"></div>';
    var gsel = document.getElementById("sg-graph-seller");
    var svg = document.getElementById("sg-graph-svg");
    var detail = document.getElementById("sg-graph-detail");
    gsel.value = names.indexOf("Cloudflare") >= 0 ? "Cloudflare" : names[0];

    function wrap(t, n) {
      var words = t.split(" "), lines = [], cur = "";
      words.forEach(function (w) {
        if (cur && (cur + " " + w).length > n) { lines.push(cur); cur = w; } else cur = cur ? cur + " " + w : w;
      });
      if (cur) lines.push(cur);
      if (lines.length > 4) { lines = lines.slice(0, 4); lines[3] = lines[3].replace(/\s*\S*$/, "") + "…"; }
      return lines;
    }
    function el(tag, attrs, parent) {
      var e = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      if (parent) parent.appendChild(e);
      return e;
    }
    function quote(e) {
      if (!e.q && !e.u) return "";
      return "<blockquote>" + (e.q ? "&ldquo;" + esc(e.q) + "&rdquo;" : "") +
        (e.u ? '<cite><a href="' + esc(e.u) + '" target="_blank" rel="noopener noreferrer">' + esc(host(e.u)) + "</a></cite>" : "") + "</blockquote>";
    }
    function edgeLine(g, e) {
      return "<b>" + esc(g.n[e.s].l) + '</b> <span class="sg-rel">' + e.r + "</span> <b>" + esc(g.n[e.t].l) + "</b>" + quote(e);
    }
    var defaultMsg = '<p class="sg-sub" style="margin:0">Hover over a node to trace its connections; click a node or edge to see the evidence behind it.</p>';

    function drawGraph() {
      var g = D.graphs[gsel.value];
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      detail.innerHTML = defaultMsg;

      var cols = [[], [], [], [], []];
      g.n.forEach(function (n, i) { cols[n.c].push(i); });
      var pos = {};
      cols[3].forEach(function (i, k) { pos[i] = k; });
      function avgPain(i, dir) {
        var ks = g.e.filter(function (e) { return dir ? e.s === i : e.t === i; }).map(function (e) { return dir ? e.t : e.s; });
        return ks.length ? sum(ks.map(function (k) { return pos[k] == null ? 0 : pos[k]; })) / ks.length : 0;
      }
      [2, 1].forEach(function (c) {
        cols[c].forEach(function (i) { pos[i] = avgPain(i, true); });
        cols[c].sort(function (a, b) { return pos[a] - pos[b]; });
        cols[c].forEach(function (i, k) { pos[i] = k; });
      });
      cols[4].forEach(function (i) { pos[i] = avgPain(i, true); });
      cols[4].sort(function (a, b) { return pos[a] - pos[b]; });

      var box = {}, colH = [0, 0, 0, 0, 0];
      g.n.forEach(function (n, i) {
        var lines = wrap(n.l, n.c === 0 ? 15 : 22);
        box[i] = { lines: lines, h: lines.length * LH + 2 * PAD, x: n.c * (NW + GAP) };
        colH[n.c] += box[i].h + VGAP;
      });
      var H = Math.max.apply(null, colH) + TOP;
      cols.forEach(function (l, c) {
        var y = TOP + (H - TOP - colH[c]) / 2;
        l.forEach(function (i) { box[i].y = y; y += box[i].h + VGAP; });
      });
      svg.setAttribute("viewBox", "0 0 " + W + " " + (H + 4));

      COLS.forEach(function (t, c) {
        var tx = el("text", { x: c * (NW + GAP) + NW / 2, y: 14, "text-anchor": "middle", "class": "sg-g-head" }, svg);
        tx.textContent = t;
        if (c < 4) {
          var rx = el("text", { x: c * (NW + GAP) + NW + GAP / 2, y: 31, "text-anchor": "middle", "class": "sg-g-rel" }, svg);
          rx.textContent = c === 3 ? "\u2190 " + RELS[3] : RELS[c] + " \u2192";
        }
      });

      var edgeG = el("g", {}, svg), nodeG = el("g", {}, svg);
      var edgeEls = [], nodeEls = [];
      g.e.forEach(function (e, k) {
        var a = box[e.s], b = box[e.t], x1, x2;
        if (a.x < b.x) { x1 = a.x + NW; x2 = b.x; } else { x1 = a.x; x2 = b.x + NW; }
        var y1 = a.y + a.h / 2, y2 = b.y + b.h / 2, mx = (x1 + x2) / 2;
        var d = "M" + x1 + "," + y1 + " C" + mx + "," + y1 + " " + mx + "," + y2 + " " + x2 + "," + y2;
        var grp = el("g", { "class": "sg-g-edge" + (e.r === "experiences" ? " sg-g-exp" : ""), tabindex: "0" }, edgeG);
        el("path", { d: d, "class": "sg-g-line" }, grp);
        el("path", { d: d, "class": "sg-g-hit" }, grp);
        var tt = el("title", {}, grp);
        tt.textContent = g.n[e.s].l + " " + e.r + " " + g.n[e.t].l;
        function show() { detail.innerHTML = edgeLine(g, e); }
        grp.addEventListener("click", show);
        grp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") show(); });
        edgeEls.push(grp);
      });
      g.n.forEach(function (n, i) {
        var b = box[i];
        var dc = n.d != null ? D.dom[n.d].c : null;
        var grp = el("g", { "class": "sg-g-node", tabindex: "0", transform: "translate(" + b.x + "," + b.y + ")" }, nodeG);
        el("rect", { width: NW, height: b.h, rx: 5, fill: dc ? dc + "26" : FILL[n.c], stroke: dc || STROKE[n.c], "stroke-width": n.c === 3 ? 1.6 : 1 }, grp);
        b.lines.forEach(function (ln, k) {
          var t = el("text", { x: NW / 2, y: PAD + LH * (k + 1) - 4, "text-anchor": "middle", fill: n.c === 0 ? "#fff" : "#222", "class": n.c === 0 ? "sg-g-seller" : "" }, grp);
          t.textContent = ln;
        });
        var tt = el("title", {}, grp);
        tt.textContent = TYPES[n.c] + ": " + n.l;
        function nb(on) {
          var keep = {};
          keep[i] = 1;
          g.e.forEach(function (e, k) {
            var hit = e.s === i || e.t === i;
            if (hit) { keep[e.s] = keep[e.t] = 1; }
            edgeEls[k].classList.toggle("sg-hi", on && hit);
            edgeEls[k].classList.toggle("sg-dim", on && !hit);
          });
          nodeEls.forEach(function (ne, j) { ne.classList.toggle("sg-dim", on && !keep[j]); });
        }
        function show() {
          var es = g.e.filter(function (e) { return e.s === i || e.t === i; });
          detail.innerHTML = '<p style="margin:0 0 6px"><span class="sg-meta">' + TYPES[n.c] + "</span> <b>" + esc(n.l) + "</b>" +
            (dc ? ' <span class="sg-meta"><span class="sg-sw" style="background:' + dc + '"></span>' + esc(D.dom[n.d].n) + "</span>" : "") + "</p>" +
            '<ul class="sg-edges">' + es.map(function (e) { return "<li>" + edgeLine(g, e) + "</li>"; }).join("") + "</ul>";
        }
        grp.addEventListener("mouseenter", function () { nb(true); });
        grp.addEventListener("mouseleave", function () { nb(false); });
        grp.addEventListener("focus", function () { nb(true); });
        grp.addEventListener("blur", function () { nb(false); });
        grp.addEventListener("click", show);
        grp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") show(); });
        nodeEls.push(grp);
      });

      var used = [];
      g.n.forEach(function (n) { if (n.d != null && used.indexOf(n.d) < 0) used.push(n.d); });
      document.getElementById("sg-graph-legend").innerHTML = "Pain domains: " + used.map(function (d) {
        return '<span><span class="sg-sw" style="background:' + D.dom[d].c + '"></span>' + esc(D.dom[d].n) + "</span>";
      }).join(" ");
    }
    gsel.addEventListener("change", drawGraph);
    drawGraph();
  }
})();
