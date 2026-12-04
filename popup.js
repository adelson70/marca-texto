const api = globalThis.browser ?? globalThis.chrome;
const COLORS = { yellow: "#ffe66d", green: "#b5f2a1", blue: "#a9dcff", pink: "#ffbdd8" };
const $ = (id) => document.getElementById(id);
const t = (name) => api.i18n.getMessage(name);

document.documentElement.lang = api.i18n.getUILanguage();
$("copy").textContent = t("copy");

function empty(message) {
  $("empty").textContent = message;
  $("empty").hidden = false;
}

async function render() {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  let info;
  try {
    info = await api.tabs.sendMessage(tab.id, { type: "info" });
  } catch {
    return empty(t("cannotMark"));
  }
  const items = [...info.items].sort((a, b) => a.start - b.start);
  $("list").replaceChildren();
  $("empty").hidden = true;
  $("copy").hidden = !items.length;
  if (!items.length) return empty(t("selectHint"));

  for (const item of items) {
    const li = document.createElement("li");
    li.style.borderColor = COLORS[item.color];

    const go = document.createElement("button");
    go.className = "go";
    go.textContent = item.quote.length > 120 ? item.quote.slice(0, 120) + "…" : item.quote;
    const note = document.createElement("small");
    note.textContent = [info.missing.includes(item.id) && "⚠ " + t("notFound"), item.note].filter(Boolean).join(" · ");
    go.append(note);
    go.onclick = async () => {
      await api.tabs.sendMessage(tab.id, { type: "open", id: item.id });
      window.close();
    };

    const del = document.createElement("button");
    del.textContent = "🗑";
    del.title = t("delete");
    del.onclick = async () => {
      await api.tabs.sendMessage(tab.id, { type: "remove", id: item.id });
      render();
    };

    li.append(go, del);
    $("list").append(li);
  }

  $("copy").onclick = async () => {
    const body = items.map((i) => "> " + i.quote.replace(/\n+/g, "\n> ") + (i.note ? "\n\n" + i.note : "")).join("\n\n---\n\n");
    await navigator.clipboard.writeText(`# ${info.title}\n${info.url}\n\n${body}\n`);
    $("copy").textContent = t("copied");
  };
}

render();
