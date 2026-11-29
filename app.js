/* CalcFQMaster — flashcard behaviour */

(function () {
  "use strict";

  var KEY = "calcfq-master-v1";
  var DECKS = window.DECKS;

  var store = loadStore();
  var state = {
    deckId: "master",
    order: [],
    index: 0,
    flipped: false
  };

  var el = function (id) { return document.getElementById(id); };

  /* ---------- storage ---------- */

  function loadStore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { exempt: {}, known: {}, custom: [] };
      var p = JSON.parse(raw) || {};
      return {
        exempt: p.exempt || {},
        known: p.known || {},
        custom: Array.isArray(p.custom) ? p.custom : []
      };
    } catch (e) {
      return { exempt: {}, known: {}, custom: [] };
    }
  }

  function saveStore() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode */ }
  }

  /* ---------- deck helpers ---------- */

  var MASTER = {
    id: "master",
    name: "Master Set",
    emoji: "\u2726",
    accent: "#e6c4f2",
    master: true,
    blurb: "the whole year in one deck \u2014 tuck away what your class hasn\u2019t reached, add it back when you get there"
  };

  function allCards() {
    var out = [];
    DECKS.forEach(function (d) { out = out.concat(d.cards); });
    return out.concat(store.custom);
  }

  function deckList() {
    return [MASTER].concat(DECKS);
  }

  function cardsOf(deck) {
    if (deck.master) return allCards();
    return deck.cards.concat(store.custom.filter(function (c) { return c.set === deck.id; }));
  }

  function deckById(id) {
    if (id === MASTER.id) return MASTER;
    for (var i = 0; i < DECKS.length; i++) if (DECKS[i].id === id) return DECKS[i];
    return MASTER;
  }

  function sourceDeckName(cardId) {
    for (var i = 0; i < DECKS.length; i++) {
      for (var j = 0; j < DECKS[i].cards.length; j++) {
        if (DECKS[i].cards[j].id === cardId) return DECKS[i].name;
      }
    }
    return "my own card";
  }

  function activeCards(deck) {
    return cardsOf(deck).filter(function (c) { return !store.exempt[c.id]; });
  }

  function findCard(id) {
    var deck = deckById(state.deckId);
    var all = cardsOf(deck);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  /* ---------- order ---------- */

  function refreshOrder() {
    var active = activeCards(deckById(state.deckId));
    var present = {};
    active.forEach(function (c) { present[c.id] = true; });

    var kept = state.order.filter(function (id) { return present[id]; });
    var seen = {};
    kept.forEach(function (id) { seen[id] = true; });

    var added = active.filter(function (c) { return !seen[c.id]; }).map(function (c) { return c.id; });
    state.order = kept.concat(added);

    if (state.index >= state.order.length) state.index = Math.max(0, state.order.length - 1);
  }

  function shuffleOrder() {
    var a = state.order.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    state.order = a;
    state.index = 0;
    state.flipped = false;
  }

  function currentCard() {
    var id = state.order[state.index];
    return id ? findCard(id) : null;
  }

  /* ---------- rendering ---------- */

  function renderUnits() {
    var wrap = el("units");
    wrap.innerHTML = "";
    deckList().forEach(function (deck) {
      var all = cardsOf(deck);
      var active = activeCards(deck).length;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "unit";
      btn.setAttribute("aria-current", deck.id === state.deckId ? "true" : "false");
      btn.style.setProperty("--dot", deck.accent);
      if (deck.master) btn.classList.add("master");

      var dot = document.createElement("span");
      dot.className = "dot";

      var text = document.createElement("span");
      text.className = "unit-text";

      var name = document.createElement("span");
      name.className = "unit-name";
      name.textContent = deck.name;

      var meta = document.createElement("span");
      meta.className = "unit-meta";
      meta.textContent = active + " of " + all.length + " in play";

      text.appendChild(name);
      text.appendChild(meta);
      btn.appendChild(dot);
      btn.appendChild(text);

      btn.addEventListener("click", function () {
        state.deckId = deck.id;
        state.index = 0;
        state.flipped = false;
        state.order = [];
        refreshOrder();
        renderAll();
      });

      wrap.appendChild(btn);
    });
  }

  function renderStage() {
    var deck = deckById(state.deckId);
    var all = cardsOf(deck).length;
    var active = activeCards(deck).length;

    el("setTitle").textContent = deck.name;
    el("setBlurb").textContent = deck.blurb;
    el("countPill").textContent = active + " in the quiz" + (all - active ? " \u00b7 " + (all - active) + " tucked away" : "");

    var known = activeCards(deck).filter(function (c) { return store.known[c.id]; }).length;
    el("progressFill").style.width = active ? (known / active) * 100 + "%" : "0%";
    el("progressLabel").textContent = active
      ? (known ? known + " of " + active + " feel solid" : "nothing marked solid yet")
      : "nothing to study here";
  }

  function renderCard() {
    var card = currentCard();
    var flash = el("flashcard");
    var empty = el("emptyState");

    if (!card) {
      flash.hidden = true;
      empty.hidden = false;
      el("cardPos").textContent = "";
      el("exemptBtn").hidden = true;
      return;
    }

    flash.hidden = false;
    empty.hidden = true;
    el("exemptBtn").hidden = false;

    el("cardQ").innerHTML = card.q;
    el("cardA").innerHTML = card.a;
    flash.classList.toggle("is-flipped", state.flipped);
    el("cardPos").textContent = (state.index + 1) + " of " + state.order.length;

    var known = !!store.known[card.id];
    el("knownBtn").textContent = known ? "yep, still solid \u2713" : "i\u2019ve got this one";
    el("knownBtn").classList.toggle("is-known", known);
  }

  function renderAll() {
    renderUnits();
    renderStage();
    renderCard();
  }

  /* ---------- drawing the manage sheet ---------- */

  function renderManage() {
    var deck = deckById(state.deckId);
    var all = cardsOf(deck);
    var list = el("manageList");
    list.innerHTML = "";

    all.forEach(function (card) {
      var li = document.createElement("li");
      li.className = "row";

      var box = document.createElement("input");
      box.type = "checkbox";
      box.checked = !store.exempt[card.id];
      box.setAttribute("aria-label", "Include this card in the quiz");
      box.addEventListener("change", function () {
        if (box.checked) delete store.exempt[card.id];
        else store.exempt[card.id] = true;
        saveStore();
        refreshOrder();
        renderAll();
        renderManage();
        toast(box.checked ? "back in the quiz" : "tucked away for later");
      });

      var body = document.createElement("div");
      body.className = "row-body";

      var q = document.createElement("p");
      q.className = "row-q";
      q.innerHTML = card.q;

      body.appendChild(q);

      var tagText = card.custom ? "my own card" : (deck.master ? sourceDeckName(card.id) : "");
      if (tagText) {
        var tag = document.createElement("span");
        tag.className = "row-tag";
        tag.textContent = tagText;
        body.appendChild(tag);
      }

      if (card.custom) {
        var del = document.createElement("button");
        del.type = "button";
        del.className = "mini-link danger";
        del.textContent = "remove";
        del.addEventListener("click", function () {
          store.custom = store.custom.filter(function (c) { return c.id !== card.id; });
          delete store.exempt[card.id];
          delete store.known[card.id];
          saveStore();
          refreshOrder();
          renderAll();
          renderManage();
          toast("card removed");
        });
        body.appendChild(del);
      }

      li.appendChild(box);
      li.appendChild(body);
      list.appendChild(li);
    });

    el("sheetCount").textContent = all.length - activeCards(deck).length + " of " + all.length + " tucked away";

    var sel = el("newSet");
    sel.innerHTML = "";
    DECKS.forEach(function (d) {
      var o = document.createElement("option");
      o.value = d.id;
      o.textContent = d.name;
      if (d.id === state.deckId) o.selected = true;
      sel.appendChild(o);
    });
  }

  /* ---------- actions ---------- */

  function flip() {
    if (!currentCard()) return;
    state.flipped = !state.flipped;
    el("flashcard").classList.toggle("is-flipped", state.flipped);
  }

  function step(delta) {
    if (!state.order.length) return;
    state.index = (state.index + delta + state.order.length) % state.order.length;
    state.flipped = false;
    el("flashcard").classList.remove("is-flipped");
    renderCard();
  }

  function markKnown(value) {
    var card = currentCard();
    if (!card) return;
    if (value) store.known[card.id] = true;
    else delete store.known[card.id];
    saveStore();
    renderStage();
    renderCard();
    step(1);
  }

  function exemptCurrent() {
    var card = currentCard();
    if (!card) return;
    store.exempt[card.id] = true;
    saveStore();
    refreshOrder();
    state.flipped = false;
    el("flashcard").classList.remove("is-flipped");
    renderAll();
    renderManage();
    toast("tucked away \u2014 not in this quiz anymore");
  }

  /* ---------- sheet open / close ---------- */

  function openSheet() {
    el("sheetBackdrop").hidden = false;
    renderManage();
    document.body.classList.add("no-scroll");
  }

  function closeSheet() {
    el("sheetBackdrop").hidden = true;
    document.body.classList.remove("no-scroll");
  }

  var toastTimer;
  function toast(msg) {
    var t = el("toast");
    t.textContent = msg;
    t.hidden = false;
    requestAnimationFrame(function () { t.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { t.hidden = true; }, 260);
    }, 2000);
  }

  /* ---------- add card ---------- */

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function addCard() {
    var q = el("newQ").value.trim();
    var a = el("newA").value.trim();
    var set = el("newSet").value;

    if (!q || !a) {
      toast("both halves, please \u2014 prompt and answer");
      return;
    }

    store.custom.push({
      id: "custom-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      set: set,
      q: escapeHtml(q),
      a: escapeHtml(a).replace(/\n/g, "<br />"),
      custom: true
    });
    saveStore();

    el("newQ").value = "";
    el("newA").value = "";

    if (set !== state.deckId && state.deckId !== MASTER.id) {
      state.deckId = set;
      state.order = [];
      state.index = 0;
    }
    refreshOrder();
    renderAll();
    renderManage();
    toast("added to " + deckById(set).name.toLowerCase());
  }

  /* ---------- wiring ---------- */

  el("flipBtn").addEventListener("click", flip);
  el("flashcard").addEventListener("click", flip);
  el("flashcard").addEventListener("keydown", function (e) {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
  });
  el("nextBtn").addEventListener("click", function () { step(1); });
  el("prevBtn").addEventListener("click", function () { step(-1); });
  el("knownBtn").addEventListener("click", function () { markKnown(true); });
  el("againBtn").addEventListener("click", function () { markKnown(false); });
  el("exemptBtn").addEventListener("click", function (e) { e.stopPropagation(); exemptCurrent(); });

  el("shuffleBtn").addEventListener("click", function () {
    shuffleOrder();
    renderCard();
    toast("shuffled \u2014 good luck");
  });

  el("manageBtn").addEventListener("click", openSheet);
  el("closeSheet").addEventListener("click", closeSheet);
  el("sheetBackdrop").addEventListener("click", function (e) {
    if (e.target === el("sheetBackdrop")) closeSheet();
  });

  el("addBtn").addEventListener("click", addCard);
  el("newA").addEventListener("keydown", function (e) { if (e.key === "Enter") addCard(); });

  el("includeAllBtn").addEventListener("click", function () {
    var deck = deckById(state.deckId);
    cardsOf(deck).forEach(function (c) { delete store.exempt[c.id]; });
    saveStore();
    refreshOrder();
    renderAll();
    renderManage();
    toast("everything\u2019s back in the quiz");
  });

  el("exemptAllBtn").addEventListener("click", function () {
    var deck = deckById(state.deckId);
    cardsOf(deck).forEach(function (c) { store.exempt[c.id] = true; });
    saveStore();
    refreshOrder();
    state.index = 0;
    state.flipped = false;
    renderAll();
    renderManage();
    toast("whole set tucked away");
  });

  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (!el("sheetBackdrop").hidden) {
      if (e.key === "Escape") closeSheet();
      return;
    }
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
  });

  refreshOrder();
  renderAll();
})();
