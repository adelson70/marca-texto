// Shared by the content script, the popup and the library page.
const api = globalThis.browser ?? globalThis.chrome;
const t = (name, ...args) => api.i18n.getMessage(name, args.map(String));
const COLORS = { yellow: "#ffe66d", green: "#b5f2a1", blue: "#a9dcff", pink: "#ffbdd8" };

// Search ignores case and accents.
const fold = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const searchText = (item) => fold(`${item.quote}\n${item.note}\n${item.title ?? ""}\n${item.page}`);
const toMarkdown = (item) => "> " + item.quote.replace(/\n+/g, "\n> ") + (item.note ? "\n\n" + item.note : "");
