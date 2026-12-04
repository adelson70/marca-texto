// Shared by the content script, the popup and the library page.
const api = globalThis.browser ?? globalThis.chrome;
const t = (name, ...args) => api.i18n.getMessage(name, args.map(String));
const COLORS = { yellow: "#ffe66d", green: "#b5f2a1", blue: "#a9dcff", pink: "#ffbdd8" };

// Search ignores case and accents.
const fold = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const searchText = (item) => fold(`${item.quote}\n${item.note}\n${item.title ?? ""}\n${item.page}`);
const toMarkdown = (item) => "> " + item.quote.replace(/\n+/g, "\n> ") + (item.note ? "\n\n" + item.note : "");

// Opens the page in a new tab; its content script reads `goto` and scrolls to the highlight.
async function openAt(item) {
  await api.storage.local.set({ goto: { page: item.page, id: item.id, at: Date.now() } });
  await api.tabs.create({ url: item.page });
}
