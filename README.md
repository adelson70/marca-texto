# Marca-Texto

**English** · [Português](README.pt-BR.md)

A small Firefox and Chrome extension for readers: highlight text in colors and comment on any website.

## Usage
- Select some text, then pick a color or **💬 Comment**.
- Click a highlight to edit its comment, change its color or delete it.
- The toolbar icon lists the page's highlights and copies them as Markdown.
- The popup searches highlights and notes across all pages (ignoring case and accents).
- **Open full view** (in the popup) is a full-tab library: search every highlight, filter by color, grouped by page.
  Click a passage or its note to open the page, scroll to it and show the comment.
- The popup's **On** switch disables the extension everywhere: marks are hidden, nothing is deleted.
- Commented passages get a dashed underline. Inside links, edit them from the toolbar icon.

## Install (developer mode)
- **Chrome:** `chrome://extensions` → enable "Developer mode" → "Load unpacked" → pick this folder.
- **Firefox (142+):** `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on" → pick `manifest.json`.
  Temporary add-ons are removed when Firefox closes; a permanent install requires signing on addons.mozilla.org.

Reload already-open tabs after installing.

## Privacy and limitations
Data stays in IndexedDB, the browser's built-in database, inside the extension's own origin (indexed by page; no sync, no network requests).
Uninstalling the extension deletes it.
It does not work on PDFs, internal browser pages, extension stores, iframes or Shadow DOM.

## Translations
Languages: English, Português (Brasil), Español. To add one, copy `_locales/en/messages.json`
to `_locales/<code>/` and translate each `message`.

## Packaging
    zip -r marca-texto.zip manifest.json background.js common.js library.html library.js content.js marks.css popup.html popup.js icons _locales
