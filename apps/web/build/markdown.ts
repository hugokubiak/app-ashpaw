// Markdown vers HTML, au build seulement.
import { Marked } from "marked";

const marked = new Marked({
  renderer: {
    // Le titre de l'écran est un h1 : ceux d'un article commencent un niveau plus bas.
    heading({ tokens, depth }) {
      const level = String(Math.min(depth + 1, 6));
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
    },
    link({ href, tokens }) {
      const outside = /^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a href="${href.replaceAll('"', "%22")}"${outside}>${this.parser.parseInline(tokens)}</a>`;
    },
  },
});

export const renderMarkdown = (text: string): string => marked.parse(text, { async: false });
