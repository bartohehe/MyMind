/**
 * Tagi notatek: trzymane bez „#", małymi literami, bez powtórzeń.
 * Wpisywane jako „#homelab, pomysły" albo „homelab pomysły".
 */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  for (const raw of input.split(/[\s,;]+/)) {
    const tag = raw.replace(/^#+/, '').trim().toLowerCase().slice(0, 40);
    if (tag) seen.add(tag);
  }
  return [...seen].slice(0, 20);
}

/** Hashtagi wpisane w treści: „Ingress na k3s #homelab" → ['homelab']. */
export function extractHashtags(text: string): string[] {
  return parseTags((text.match(/#[\p{L}\p{N}_-]+/gu) ?? []).join(' '));
}

/** Tytuł notatki, gdy pusty: pierwsza linia treści. */
export function noteTitle(note: { title: string; content: string }): string {
  if (note.title.trim()) return note.title.trim();
  const line = note.content.trim().split('\n')[0]?.trim() ?? '';
  return line ? (line.length > 70 ? `${line.slice(0, 68)}…` : line) : 'Bez tytułu';
}

/** Zajawka: treść bez pierwszej linii, gdy tytuł był z niej wzięty. */
export function noteExcerpt(note: { title: string; content: string }): string {
  const text = note.title.trim() ? note.content : note.content.trim().split('\n').slice(1).join(' ');
  return text.replace(/\s+/g, ' ').trim();
}
