const api = globalThis.browser ?? globalThis.chrome;
const COLORS = { yellow: "#ffe66d", green: "#b5f2a1", blue: "#a9dcff", pink: "#ffbdd8" };
const MAX_RESULTS = 100;
const $ = (id) => document.getElementById(id);
const t = (name) => api.i18n.getMessage(name);

let tab;
let info = null; // current page, or null when it can't be highlighted
let all = null; // every highlight, loaded on the first search

// Search ignores case and accents.
const fold = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const short = (text) => (text.length > 120 ? text.slice(0, 120) + "…" : text);

async function readPage() {
  try {
    info = await api.tabs.sendMessage(tab.id, { type: "info" });
  } catch {
    info = null;
  }
}

function row(item, searching) {
  const here = item.page === info?.url;
  const li = document.createElement("li");
  li.style.borderColor = COLORS[item.color];

  const go = document.createElement("button");
  go.className = "go";
  go.textContent = short(item.quote);
  const details = [here && info.missing.includes(item.id) && "⚠ " + t("notFound"), item.note, searching && (item.title || item.page)];
  for (const detail of details.filter(Boolean)) {
    const small = document.createElement("small");
    small.textContent = detail;
    go.append(small);
  }
  go.onclick = async () => {
    if (here) await api.tabs.sendMessage(tab.id, { type: "open", id: item.id });
    else await api.tabs.create({ url: item.page });
    window.close();
  };

  const del = document.createElement("button");
  del.textContent = "🗑";
  del.title = t("delete");
  del.onclick = async () => {
    await api.runtime.sendMessage({ op: "remove", id: item.id });
    if (all) all = all.filter((i) => i.id !== item.id);
    if (info) {
      await api.tabs.sendMessage(tab.id, { type: "reload" });
      await readPage();
    }
    render();
  };

  li.append(go, del);
  return li;
}

async function render() {
  const query = fold($("search").value.trim());
  if (query) all ??= (await api.runtime.sendMessage({ op: "all" })) ?? [];
  // The field may have changed while the database was being read.
  if (query !== fold($("search").value.trim())) return;

  const items = query
    ? all.filter((i) => fold(`${i.quote}\n${i.note}\n${i.title ?? ""}`).includes(query)).slice(0, MAX_RESULTS)
    : [...(info?.items ?? [])].sort((a, b) => a.start - b.start);

  $("list").replaceChildren(...items.map((item) => row(item, !!query)));
  $("copy").hidden = !!query || !items.length;
  $("empty").hidden = !!items.length;
  $("empty").textContent = t(query ? "noResults" : info ? "selectHint" : "cannotMark");
}

$("copy").onclick = async () => {
  const body = [...info.items]
    .sort((a, b) => a.start - b.start)
    .map((i) => "> " + i.quote.replace(/\n+/g, "\n> ") + (i.note ? "\n\n" + i.note : ""))
    .join("\n\n---\n\n");
  await navigator.clipboard.writeText(`# ${info.title}\n${info.url}\n\n${body}\n`);
  $("copy").textContent = t("copied");
};

$("enabled").onchange = (e) => api.storage.local.set({ enabled: e.target.checked });
$("search").oninput = render;

async function init() {
  document.documentElement.lang = api.i18n.getUILanguage();
  $("copy").textContent = t("copy");
  $("enabledLabel").textContent = t("enabled");
  $("search").placeholder = t("search");
  $("enabled").checked = (await api.storage.local.get("enabled")).enabled !== false;
  [tab] = await api.tabs.query({ active: true, currentWindow: true });
  await readPage();
  render();
}

init();
