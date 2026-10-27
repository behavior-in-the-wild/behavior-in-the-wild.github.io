(function () {
  var D = window.SG_PERSUASION;
  if (!D) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function pct(x) { return (x * 100).toFixed(1) + "%"; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } }

  // ---- Seller persuasion profiles ----
  var prof = document.getElementById("sg-profile");
  if (prof) {
    var maxShare = 0;
    D.vendors.forEach(function (v) { v.sh.forEach(function (x) { if (x > maxShare) maxShare = x; }); });
    D.base.forEach(function (x) { if (x > maxShare) maxShare = x; });
    var scale = Math.ceil(maxShare * 20) / 20;

    var opts = D.vendors.map(function (v, i) {
      return '<option value="' + i + '">' + esc(v.n) + " (" + fmt(v.t) + " spans)</option>";
    }).join("");
    prof.innerHTML =
      '<div class="sg-controls"><label for="sg-vendor">Seller</label> <select id="sg-vendor">' + opts + "</select></div>" +
      '<div class="sg-legend"><span class="sg-legend-bar"></span> seller share <span class="sg-legend-tick"></span> corpus baseline <span class="sg-lift-hi">1.3&times;</span> lift &ge; 1.25&times; baseline</div>' +
      '<div id="sg-bars"></div><div id="sg-top"></div>';

    var sel = document.getElementById("sg-vendor");
    var def = D.vendors.findIndex(function (v) { return v.n === "Cloudflare"; });
    sel.value = String(def >= 0 ? def : 0);

    function draw() {
      var v = D.vendors[+sel.value];
      var order = D.fam.map(function (_, i) { return i; }).sort(function (a, b) { return v.sh[b] - v.sh[a]; });
      document.getElementById("sg-bars").innerHTML = order.map(function (i) {
        var s = v.sh[i], b = D.base[i], lift = b ? s / b : 0;
        var cls = lift >= 1.25 ? "sg-lift-hi" : lift <= 0.75 ? "sg-lift-lo" : "sg-lift";
        return '<div class="sg-row" title="' + esc(D.fam[i]) + ": " + pct(s) + " vs " + pct(b) + ' baseline">' +
          '<div class="sg-lab"><span class="sg-sw" style="background:' + D.col[i] + '"></span>' + esc(D.fam[i]) + "</div>" +
          '<div class="sg-track"><div class="sg-fill" style="width:' + (s / scale * 100) + "%;background:" + D.col[i] + '"></div>' +
          '<div class="sg-tick" style="left:' + (b / scale * 100) + '%"></div></div>' +
          '<div class="sg-val">' + pct(s) + ' <span class="' + cls + '">' + lift.toFixed(1) + "&times;</span></div></div>";
      }).join("");
      document.getElementById("sg-top").innerHTML =
        '<p class="sg-sub">Most frequent strategies in ' + esc(v.n) + "&rsquo;s pages</p><ol class=\"sg-strats\">" +
        v.s.map(function (s) {
          var src = s.u ? ' &mdash; <a href="' + esc(s.u) + '" target="_blank" rel="noopener noreferrer">' + esc(host(s.u)) + "</a>" : "";
          return '<li><span class="sg-sw" style="background:' + D.col[s.f] + '"></span><b>' + esc(s.n) + "</b> " +
            '<span class="sg-meta">' + esc(D.fam[s.f]) + " &middot; " + fmt(s.c) + " spans</span>" +
            (s.q ? '<blockquote>&ldquo;' + esc(s.q) + "&rdquo;<cite>" + (s.qc ? esc(s.qc) : "") + src + "</cite></blockquote>" : "") +
            "</li>";
        }).join("") + "</ol>";
    }
    sel.addEventListener("change", draw);
    draw();
  }

  // ---- Persuasion strategy taxonomy ----
  var tax = document.getElementById("sg-taxonomy");
  if (tax) {
    function meta(n) {
      return '<span class="sg-meta">' + fmt(n.a) + " spans &middot; " + fmt(n.k) + " strategies &middot; " + fmt(n.v) + " sellers</span>";
    }
    function strat(s) {
      var t = (s.n + " " + (s.q || "") + " " + (s.qv || "") + " " + (s.qc || "")).toLowerCase();
      return '<li class="sg-item" data-t="' + esc(t) + '"><b>' + esc(s.n) + '</b> <span class="sg-meta">' +
        fmt(s.a) + " spans &middot; " + fmt(s.v) + " sellers</span>" +
        (s.q ? "<blockquote>&ldquo;" + esc(s.q) + "&rdquo;<cite>" + esc(s.qv) + (s.qc ? " on " + esc(s.qc) : "") + "</cite></blockquote>" : "") +
        "</li>";
    }
    function sub(n) {
      var t = (n.n + " " + n.d).toLowerCase();
      var h = '<details class="sg-node sg-item" data-t="' + esc(t) + '"><summary>' + esc(n.n) + " " + meta(n) + "</summary>" +
        '<div class="sg-body">' + (n.d ? '<p class="sg-desc">' + esc(n.d) + "</p>" : "");
      if (n.ch) h += n.ch.map(sub).join("");
      if (n.s) h += '<ul class="sg-leaf">' + n.s.map(strat).join("") +
        (n.more ? '<li class="sg-more">+ ' + fmt(n.more) + " more strateg" + (n.more === 1 ? "y" : "ies") + "</li>" : "") + "</ul>";
      return h + "</div></details>";
    }
    var c = D.corpus;
    tax.innerHTML =
      '<div class="sg-controls"><input id="sg-filter" type="search" placeholder="Filter strategies, sellers or quotes (e.g. risk, ROI, Adobe)" aria-label="Filter taxonomy"> ' +
      '<button type="button" id="sg-expand">Expand all</button> <button type="button" id="sg-collapse">Collapse all</button></div>' +
      '<p class="sg-sub">' + fmt(c.n_strategies) + " strategies induced from " + fmt(c.n_spans) + " persuasion spans across " + fmt(c.n_vendors) +
      " sellers, organized into " + D.tax.length + " families. Showing the most frequent strategies per subtheme.</p>" +
      '<div id="sg-tree">' + D.tax.map(function (f) {
        var t = (f.n + " " + f.d).toLowerCase();
        return '<details class="sg-node sg-fam sg-item" data-t="' + esc(t) + '" style="border-left-color:' + f.c + '"><summary>' + esc(f.n) + " " + meta(f) + "</summary>" +
          '<div class="sg-body">' + (f.d ? '<p class="sg-desc">' + esc(f.d) + "</p>" : "") +
          (f.ch || []).map(sub).join("") +
          (f.s ? '<ul class="sg-leaf">' + f.s.map(strat).join("") + "</ul>" : "") + "</div></details>";
      }).join("") + '</div><p id="sg-none" class="sg-sub" hidden>No matches.</p>';

    var tree = document.getElementById("sg-tree");
    function setOpen(o) { tree.querySelectorAll("details").forEach(function (d) { d.open = o; }); }
    document.getElementById("sg-expand").addEventListener("click", function () { setOpen(true); });
    document.getElementById("sg-collapse").addEventListener("click", function () { setOpen(false); });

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
    document.getElementById("sg-filter").addEventListener("input", function (e) {
      var q = e.target.value.trim().toLowerCase();
      var n = 0;
      tree.querySelectorAll(":scope > .sg-item").forEach(function (f) { if (apply(f, q)) n++; });
      if (!q) setOpen(false);
      document.getElementById("sg-none").hidden = n > 0;
    });
  }
})();
