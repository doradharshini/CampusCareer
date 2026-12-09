/** A piece of an answer: plain text, or a citation like [2]. */
export type AnswerPart = { kind: 'text'; text: string } | { kind: 'cite'; index: number };

/**
 * Splits "Apply early [1] and practice [2]." into text and citation parts so the template
 * can render citations as clickable superscripts WITHOUT using innerHTML (safer: no HTML injection).
 */
export function splitCitations(answer: string): AnswerPart[] {
  const parts: AnswerPart[] = [];
  const pattern = /\[(\d+)\]/g;
  let last = 0;
  for (const match of answer.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > last) parts.push({ kind: 'text', text: answer.slice(last, at) });
    parts.push({ kind: 'cite', index: Number(match[1]) });
    last = at + match[0].length;
  }
  if (last < answer.length) parts.push({ kind: 'text', text: answer.slice(last) });
  return parts;
}
