# Marca-Texto

[English](README.md) · **Português**

Extensão simples para Firefox e Chrome: destaque trechos com cores e comente em qualquer site.

## Uso
- Selecione um texto e escolha uma cor ou **💬 Comentar**.
- Clique num destaque para editar o comentário, trocar a cor ou excluir.
- O ícone da extensão lista os destaques da página e copia tudo em Markdown.
- O popup pesquisa marcações e comentários de todas as páginas (sem diferenciar maiúsculas e acentos).
- **Abrir tela cheia** (no popup) mostra todas as marcações numa aba: busca global, filtro por cor, agrupadas por página.
  Clique no trecho ou no comentário para abrir a página, rolar até ele e mostrar a nota.
- A chave **Ativo** do popup desliga a extensão em todos os sites: as marcas somem, nada é apagado.
- Trechos com comentário ganham um sublinhado tracejado. Em links, edite pelo ícone.

## Instalar (modo desenvolvedor)
- **Chrome:** `chrome://extensions` → ative "Modo do desenvolvedor" → "Carregar sem compactação" → escolha esta pasta.
- **Firefox (142+):** `about:debugging#/runtime/this-firefox` → "Carregar extensão temporária" → escolha `manifest.json`.
  Extensão temporária some ao fechar o Firefox; para instalar de vez, é preciso assiná-la em addons.mozilla.org.

Depois de instalar, recarregue as abas já abertas.

## Privacidade e limites
Os dados ficam no IndexedDB, o banco nativo do navegador, na origem da própria extensão (indexado por página; sem sincronização nem acesso à rede).
Desinstalar a extensão apaga tudo.
Não funciona em PDFs, páginas internas do navegador, lojas de extensões, iframes nem Shadow DOM.

## Traduções
Idiomas: inglês, português (Brasil) e espanhol. Para adicionar outro, copie `_locales/en/messages.json`
para `_locales/<código>/` e traduza cada `message`.

## Empacotar
    zip -r marca-texto.zip manifest.json background.js common.js library.html library.js content.js marks.css popup.html popup.js icons _locales
