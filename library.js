const PAGE_SIZE = 200; // rows drawn at a time, so thousands of highlights stay fast
const $ = (id) => document.getElementById(id);

let all = [];
let color = null;
let limit = PAGE_SIZE;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function read() {
  const items = (await api.runtime.sendMessage({ op: "all" })) ?? [];
  all = items.map((item) => ({ item, text: searchText(item) }));
  render();
}

// Most recently highlighted pages first; inside a page, reading order.
function groups(items) {
  const pages = new Map();
  for (const item of items) {
    if (!pages.has(item.page)) pages.set(item.page, []);
    pages.get(item.page).push(item);
  }
  const latest = (list) => Math.max(...list.map((i) => i.created ?? 0));
  return [...pages.values()].sort((a, b) => latest(b) - latest(a)).map((list) => list.sort((a, b) => a.start - b.start));
}

function card(item) {
  const remove = el("button", {
    textContent: "🗑",
    title: t("delete"),
    onclick: async () => {
      await api.runtime.sendMessage({ op: "remove", id: item.id });
      await read();
    },
  });
  const article = el("article", {}, el("div", {}, el("p", { textContent: item.quote }), ...(item.note ? [el("p", { textContent: item.note })] : [])), remove);
  article.style.borderColor = COLORS[item.color];
  return article;
}

function render() {
  const words = fold($("search").value).split(/\s+/).filter(Boolean);
  const found = all
    .filter(({ item, text }) => (!color || item.color === color) && words.every((w) => text.includes(w)))
    .map(({ item }) => item);

  let left = limit;
  const sections = [];
  for (const list of groups(found)) {
    if (left <= 0) break;
    const { page, title } = list[0];
    const link = el("a", { href: page, target: "_blank", rel: "noopener", textContent: title || page });
    sections.push(el("section", {}, el("h2", {}, link), el("small", { textContent: page }), ...list.slice(0, left).map(card)));
    left -= list.length;
  }

  $("list").replaceChildren(...sections);
  $("count").textContent = t("count", found.length);
  $("empty").hidden = !!found.length;
  $("empty").textContent = t(all.length ? "noResults" : "selectHint");
  $("more").hidden = found.length <= limit;
}

function reset() {
  limit = PAGE_SIZE;
  render();
}

for (const [name, hex] of Object.entries(COLORS)) {
  const button = el("button", { className: "color", title: t(name), ariaLabel: t(name) });
  button.style.background = hex;
  button.setAttribute("aria-pressed", "false");
  button.onclick = () => {
    color = color === name ? null : name; // click again to clear the filter
    for (const other of $("colors").children) other.setAttribute("aria-pressed", String(other === button && !!color));
    reset();
  };
  $("colors").append(button);
}

document.documentElement.lang = api.i18n.getUILanguage();
$("search").placeholder = t("search");
$("search").oninput = reset;
$("more").textContent = t("more");
$("more").onclick = () => ((limit += PAGE_SIZE), render());
document.addEventListener("visibilitychange", () => document.hidden || read());
read();
