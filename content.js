(() => {
  const CONTEXT = 32;

  // The #hash only counts on sites that use it for routing.
  const pageUrl = () => {
    const { origin, pathname, search, hash } = location;
    return origin + pathname + search + (/^#[!/]/.test(hash) ? hash : "");
  };

  const db = (op, data) => api.runtime.sendMessage({ op, ...data });

  let url = pageUrl();
  let items = []; // in-memory copy of this page's highlights
  let missing = new Set();
  let enabled = true;
  let revealed = null; // highlight the user asked to see, shown even while turned off
  let pending = null; // highlight still waiting to be scrolled to

  async function load() {
    const target = pageUrl();
    const list = (await db("list", { page: target })) ?? [];
    if (target !== pageUrl()) return;
    items = list;
    render();
  }

  async function save(item) {
    await db("put", { item });
    await load();
  }

  const update = (id, data) => {
    const item = items.find((i) => i.id === id);
    return item && save({ ...item, ...data });
  };

  async function remove(id) {
    await db("remove", { id });
    await load();
  }

  // ---------- Page text and anchoring ----------

  function textIndex() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let text = "";
    for (let node; (node = walker.nextNode()); ) {
      if (node.parentElement?.closest("script,style,noscript,textarea,mt-ui")) continue;
      nodes.push({ node, start: text.length });
      text += node.data;
    }
    return { nodes, text };
  }

  function anchorFrom(range) {
    const { nodes, text } = textIndex();
    let start = -1;
    let end = -1;
    for (const { node, start: base } of nodes) {
      if (!range.intersectsNode(node)) continue;
      const from = node === range.startContainer ? range.startOffset : 0;
      const to = node === range.endContainer ? range.endOffset : node.length;
      if (to <= from) continue;
      if (start < 0) start = base + from;
      end = base + to;
    }
    if (start < 0 || !text.slice(start, end).trim()) return null;
    return {
      quote: text.slice(start, end),
      prefix: text.slice(Math.max(0, start - CONTEXT), start),
      suffix: text.slice(end, end + CONTEXT),
      start,
    };
  }

  // Among repeated passages the closest context wins; ties go to the nearest position.
  function locate(text, { quote, prefix, suffix, start }) {
    let best = -1;
    let bestScore = -Infinity;
    for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + 1)) {
      let score = 0;
      for (let n = 1; n <= prefix.length && text[i - n] === prefix[prefix.length - n]; n++) score++;
      for (let n = 0; n < suffix.length && text[i + quote.length + n] === suffix[n]; n++) score++;
      score -= Math.abs(i - start) / (text.length + 1);
      if (score > bestScore) [best, bestScore] = [i, score];
    }
    return best;
  }

  // ---------- Marks on the page ----------

  const marksOf = (id) => document.querySelectorAll(`mt-mark[data-id="${CSS.escape(id)}"]`);

  // `index` is shared by every highlight of a render: splits are recorded in it,
  // so the page text is walked only once.
  function paint(item, { nodes, text }) {
    const start = locate(text, item);
    if (start < 0) return false;
    const end = start + item.quote.length;
    for (let i = 0; i < nodes.length; i++) {
      let { node, start: base } = nodes[i];
      const from = Math.max(start - base, 0);
      const to = Math.min(end - base, node.length);
      if (to <= from || !node.data.slice(from, to).trim()) continue;
      if (from) {
        node = node.splitText(from);
        nodes.splice(++i, 0, { node, start: base + from });
      }
      if (to - from < node.length) {
        nodes.splice(i + 1, 0, { node: node.splitText(to - from), start: base + to });
      }
      const mark = document.createElement("mt-mark");
      mark.dataset.id = item.id;
      node.replaceWith(mark);
      mark.append(node);
    }
    return true;
  }

  const unwrap = (mark) => mark.replaceWith(...mark.childNodes);

  function render() {
    // Turned off: hide marks, keep the data.
    const shown = enabled ? items : items.filter((i) => i.id === revealed);
    const ids = new Set(shown.map((i) => i.id));
    const painted = new Set();
    for (const mark of document.querySelectorAll("mt-mark")) {
      if (ids.has(mark.dataset.id)) painted.add(mark.dataset.id);
      else unwrap(mark);
    }
    missing = new Set();
    let index;
    for (const item of shown) {
      if (!painted.has(item.id) && !paint(item, (index ??= textIndex()))) missing.add(item.id);
      for (const mark of marksOf(item.id)) {
        mark.dataset.color = item.color;
        if (item.note) {
          mark.dataset.note = "";
          mark.title = item.note;
        } else {
          delete mark.dataset.note;
          mark.removeAttribute("title");
        }
      }
    }
    if (pending && marksOf(pending).length) jump();
  }

  // ---------- Jumping to a highlight ----------

  function reveal(id) {
    revealed = pending = id;
    render();
    // The text may be gone or not loaded yet: after a while, show the note anyway.
    setTimeout(() => pending === id && ((pending = null), edit(id)), 5000);
  }

  function jump() {
    const id = pending;
    pending = null;
    const scroll = () => marksOf(id)[0]?.scrollIntoView({ block: "center", behavior: "instant" });
    scroll();
    for (const mark of marksOf(id)) {
      mark.dataset.flash = "";
      setTimeout(() => delete mark.dataset.flash, 2500);
    }
    // Images and late content can shift the page, so scroll once more before opening the note.
    setTimeout(() => {
      scroll();
      if (items.find((i) => i.id === id)?.note) edit(id);
    }, 800);
  }

  // ---------- Floating UI (isolated from the site's CSS) ----------

  const host = document.createElement("mt-ui");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    .box { position: fixed; z-index: 2147483647; display: flex; gap: 6px; align-items: center;
      padding: 8px; background: #222; color: #fff; border-radius: 10px;
      box-shadow: 0 4px 16px #0006; font: 13px system-ui, sans-serif; }
    .box.editor { flex-direction: column; align-items: stretch; width: 260px; }
    .row { display: flex; gap: 6px; align-items: center; }
    button { cursor: pointer; border: 0; border-radius: 6px; padding: 5px 9px; font: inherit; background: #444; color: #fff; }
    button.color { width: 22px; height: 22px; padding: 0; border-radius: 50%; }
    button.on { outline: 2px solid #fff; }
    textarea { font: inherit; min-height: 80px; resize: vertical; border: 0; border-radius: 6px;
      padding: 6px; background: #fff; color: #111; }
    .end { margin-left: auto; }
  </style>`;
  // Keep the site's keyboard shortcuts from capturing what is typed in a comment.
  for (const type of ["keydown", "keyup", "keypress"]) host.addEventListener(type, (e) => e.stopPropagation());

  let box = null;

  function close() {
    box?.remove();
    box = null;
  }

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  const colorButtons = (pick, current) =>
    Object.entries(COLORS).map(([name, hex]) => {
      const b = el("button", { className: "color" + (name === current ? " on" : ""), title: t(name), onclick: () => pick(name, b) });
      b.style.background = hex;
      return b;
    });

  function show(className, rect, ...children) {
    close();
    box = el("div", { className: "box " + className }, ...children);
    root.append(box);
    if (!host.isConnected) document.documentElement.append(host);
    const { offsetWidth: w, offsetHeight: h } = box;
    const below = rect.bottom + 8;
    box.style.left = Math.max(8, Math.min(rect.left, innerWidth - w - 8)) + "px";
    box.style.top = Math.max(8, below + h > innerHeight ? rect.top - h - 8 : below) + "px";
  }

  function toolbar(range) {
    const create = async (color, withNote) => {
      const anchor = anchorFrom(range);
      if (!anchor) return close();
      const id = crypto.randomUUID?.() ?? String(Date.now() + Math.random());
      const item = { id, page: pageUrl(), title: document.title, created: Date.now(), color, note: "", ...anchor };
      getSelection().removeAllRanges();
      close();
      await save(item);
      if (withNote) edit(item.id);
    };
    show("", range.getBoundingClientRect(),
      ...colorButtons((color) => create(color)),
      el("button", { textContent: "💬 " + t("comment"), onclick: () => create("yellow", true) }));
    box.onmousedown = (e) => e.preventDefault(); // keep the selection
  }

  function edit(id) {
    const item = items.find((i) => i.id === id);
    const mark = marksOf(id)[0];
    if (!item) return;
    let color = item.color;
    const text = el("textarea", { value: item.note, placeholder: t("placeholder") });
    const submit = () => (close(), update(id, { color, note: text.value.trim() }));
    const colors = colorButtons((name, button) => {
      color = name;
      colors.forEach((c) => c.classList.toggle("on", c === button));
    }, color);
    text.onkeydown = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
    };
    // Without a mark (text not found), the editor opens in the screen corner.
    const rect = mark?.getBoundingClientRect() ?? { left: innerWidth, top: 0, bottom: 0 };
    show("editor", rect,
      ...(mark ? [] : [el("div", { textContent: "⚠ " + t("notFound") + ": " + item.quote.slice(0, 120) })]),
      el("div", { className: "row" }, ...colors, el("button", { className: "end", textContent: "✕", title: t("close"), onclick: close })),
      text,
      el("div", { className: "row" },
        el("button", { textContent: t("delete"), onclick: () => (close(), remove(id)) }),
        el("button", { className: "end", textContent: t("save"), onclick: submit })));
    text.focus();
  }

  // ---------- Events ----------

  document.addEventListener("mouseup", (e) => {
    if (!enabled || e.composedPath().includes(host)) return;
    const target = e.target;
    setTimeout(() => {
      const selection = getSelection();
      const editable = target.closest?.("input,textarea") || target.isContentEditable;
      if (!editable && selection.rangeCount && selection.toString().trim()) {
        if (!box?.classList.contains("editor")) toolbar(selection.getRangeAt(0).cloneRange());
        return;
      }
      const mark = target.closest?.("mt-mark");
      // Inside links the click follows the link; edit from the extension icon.
      if (mark && !mark.closest("a")) edit(mark.dataset.id);
      else if (!box?.classList.contains("editor")) close();
    });
  }, true);

  document.addEventListener("scroll", () => box && !box.classList.contains("editor") && close(), { passive: true });

  api.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type === "info") reply({ url: pageUrl(), title: document.title, items, missing: [...missing] });
    if (msg.type === "open") {
      reveal(msg.id);
      reply(true);
    }
    if (msg.type === "reload") {
      load().then(() => reply(true));
      return true;
    }
  });

  api.storage.onChanged.addListener((changes) => {
    if (!changes.enabled) return;
    enabled = changes.enabled.newValue !== false;
    if (!enabled) close();
    render();
  });

  // Picks up changes made to the same page in another tab.
  document.addEventListener("visibilitychange", () => document.hidden || load());

  // Dynamic sites: retry when content changes or the URL changes without a reload.
  let timer;
  new MutationObserver(() => {
    timer ??= setTimeout(() => {
      timer = null;
      if (url !== pageUrl()) {
        url = pageUrl();
        close();
        items = [];
        render();
        load();
      } else if (missing.size) render();
    }, 1000);
  }).observe(document.body, { childList: true, subtree: true });

  api.storage.local.get(["enabled", "goto"]).then(async ({ enabled: stored, goto }) => {
    enabled = stored !== false;
    await load();
    if (goto?.page === pageUrl() && Date.now() - goto.at < 60000) {
      await api.storage.local.remove("goto");
      reveal(goto.id);
    }
  });
})();
