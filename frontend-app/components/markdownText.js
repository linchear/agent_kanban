// Helpers for showing markdown text where it cannot be rendered (cards' short snippets, titles).

/** Strips markdown syntax so that a short snippet reads as plain text. */
export function plainText(markdown) {
  if (!markdown) return '';
  return markdown
    .replace(/```[^\n]*\n?/g, '') // code fence lines (the code itself stays)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1') // images -> alt text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // links -> link text
    .replace(/<((?:https?:\/\/|mailto:)[^>]+)>/g, '$1') // <autolinks>
    .replace(/<\/?[a-zA-Z][^>]*>/g, '') // stray HTML tags
    .replace(/^\s{0,3}#{1,6}\s+/gm, '') // headings
    .replace(/^\s*>+\s?/gm, '') // blockquotes
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, '') // list and task markers
    .replace(/^\s*(?:[-*_]\s*){3,}$/gm, '') // horizontal rules
    .replace(/^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/gm, '') // table separator rows
    .replace(/\|/g, ' ') // table pipes
    .replace(/(\*\*|__)(.+?)\1/g, '$2') // bold
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?=[^\w*]|$)/g, '$1$2') // *italic*
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?=[^\w]|$)/g, '$1$2') // _italic_ (leaves snake_case alone)
    .replace(/~~(.+?)~~/g, '$1') // strikethrough
    .replace(/`([^`]+)`/g, '$1') // inline code
    .replace(/\s+/g, ' ')
    .trim();
}

/** A short plain-text excerpt of markdown, cut at `max` characters with "...". */
export function excerpt(markdown, max = 200) {
  const text = plainText(markdown);
  return text.length > max ? `${text.slice(0, max).trimEnd()}...` : text;
}

/** The heading to show for a card: its title, or the start of its description when it has none. */
export function titleFor(card) {
  return card.title || excerpt(card.description, 80);
}
