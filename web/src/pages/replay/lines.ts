export const LINE = 20; // px per line in LlnEditor: the gutter and the textarea must agree (leading-5)

// Put the cursor at the start of `line` and scroll it into view (for "go to the error").
export function focusLine(textarea: HTMLTextAreaElement | null, text: string, line: number) {
  if (!textarea) return;
  const lines = text.split("\n");
  const at = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
  textarea.focus();
  textarea.setSelectionRange(at, at + (lines[line - 1]?.length ?? 0));
  textarea.scrollTop = Math.max(0, (line - 4) * LINE);
}
