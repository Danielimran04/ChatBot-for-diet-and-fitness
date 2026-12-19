import type { ReactNode } from 'react';

// Gym Bro answers in a small Markdown subset: # headings, - and 1. lists, **bold**, *italic*, `code`.
// We turn it into React elements. Nothing is ever put in with innerHTML, so text the AI (or a user)
// writes, even "<img onerror=...>", is shown as plain text and can never run.

type Item = { text: string; notes: string[] };
type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; lines: string[] }
  | { kind: 'list'; ordered: boolean; start?: number; items: Item[] };

const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|`[^`\n]+`)/g;

/** Inline formatting inside one line of text. */
export function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let list: Extract<Block, { kind: 'list' }> | null = null;
  let paragraph: Extract<Block, { kind: 'paragraph' }> | null = null;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    if (!line.trim()) { list = null; paragraph = null; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { list = null; paragraph = null; continue; }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    const item = line.match(/^(\s*)(?:([-*])|(\d+)[.)])\s+(.+)$/);
    if (heading) {
      blocks.push({ kind: 'heading', text: heading[1] });
      list = null; paragraph = null;
    } else if (item) {
      const ordered = !item[2];
      paragraph = null;
      // An indented bullet is a note on the item above, so the numbering around it continues.
      if (item[1].length > 1 && list) { list.items[list.items.length - 1].notes.push(item[4]); continue; }
      if (!list || list.ordered !== ordered) {
        list = { kind: 'list', ordered, start: item[3] ? Number(item[3]) : undefined, items: [] };
        blocks.push(list);
      }
      list.items.push({ text: item[4], notes: [] });
    } else {
      list = null;
      if (!paragraph) { paragraph = { kind: 'paragraph', lines: [] }; blocks.push(paragraph); }
      paragraph.lines.push(line);
    }
  }
  return blocks;
}

export function Reply({ text }: { text: string }) {
  return (
    <>
      {parse(text).map((block, i) => {
        if (block.kind === 'heading') return <h3 key={i}>{inline(block.text)}</h3>;
        if (block.kind === 'paragraph') {
          return <p key={i}>{block.lines.map((line, j) => <span key={j}>{j > 0 && <br />}{inline(line)}</span>)}</p>;
        }
        const items = block.items.map((item, j) => (
          <li key={j}>
            {inline(item.text)}
            {item.notes.length > 0 && <ul>{item.notes.map((note, k) => <li key={k}>{inline(note)}</li>)}</ul>}
          </li>
        ));
        return block.ordered ? <ol key={i} start={block.start}>{items}</ol> : <ul key={i}>{items}</ul>;
      })}
    </>
  );
}
