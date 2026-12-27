// Light formatting for text an admin types into a category description or FAQ
// answer. Never raw HTML: only these four things are understood.
//   a new line          starts a new paragraph
//   ## Heading          a sub-heading
//   - item (or * item)  a bullet list
//   **bold**            bold text
export function parseBlocks(text) {
  const blocks = [];
  let list = null;
  for (const raw of String(text || "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      list = null;
      continue;
    }
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    const bullet = line.match(/^[-*\u2022]\s+(.+)$/);
    if (heading) {
      list = null;
      blocks.push({ type: "heading", text: heading[1] });
    } else if (bullet) {
      if (!list) {
        list = { type: "list", items: [] };
        blocks.push(list);
      }
      list.items.push(bullet[1]);
    } else {
      list = null;
      blocks.push({ type: "paragraph", text: line });
    }
  }
  return blocks;
}

// Splits "a **b** c" into plain and bold pieces.
export function parseInline(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith("**") && part.endsWith("**") && part.length > 4 ? { bold: true, text: part.slice(2, -2) } : { bold: false, text: part }));
}

// The same text with the formatting marks removed, for search-engine
// descriptions and structured data.
export function stripFormatting(text) {
  return parseBlocks(text)
    .map((block) => (block.type === "list" ? block.items.join(" ") : block.text))
    .join(" ")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// A short snippet that ends on a whole word.
export function shortDescription(text, max = 160) {
  const plain = stripFormatting(text);
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length).replace(/[,;:.\s]+$/, "")}\u2026`;
}
