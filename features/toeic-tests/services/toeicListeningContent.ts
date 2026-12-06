export interface ToeicListeningRow {
  label?: string;
  text: string;
  translation?: string;
}

interface ListeningContent {
  part: number;
  options?: Record<string, string | null>;
  prompt?: string | null;
  transcript?: string | null;
  translation?: string | null;
}

export function listeningRows(content: ListeningContent): ToeicListeningRow[] {
  if (content.part >= 3) {
    return (content.transcript ?? '').split(/\r?\n/).flatMap(line => {
      const text = line.trim();
      if (!text) return [];
      const speaker = text.match(/^([MW]\d*(?:-[A-Za-z]+)?):\s*(.+)$/);
      return speaker ? [{ label: speaker[1], text: speaker[2] }] : [{ text }];
    });
  }

  const translation = content.translation ?? '';
  const markers = [...translation.matchAll(/^[ \t]*(?:\(([A-D])\)|([A-D])[.)])[ \t]*/gm)];
  const translations = new Map(markers.map((match, index) => [
    match[1] ?? match[2],
    translation.slice(match.index + match[0].length, markers[index + 1]?.index).trim(),
  ]));
  const rows: ToeicListeningRow[] = [];
  if (content.part === 2 && content.prompt?.trim()) {
    const promptTranslation = markers.length ? translation.slice(0, markers[0].index).trim() : '';
    rows.push({ text: content.prompt.trim(), translation: promptTranslation || undefined });
  }
  for (const label of content.part === 1 ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C']) {
    const text = content.options?.[label]?.trim();
    if (text) rows.push({ label, text, translation: translations.get(label) || undefined });
  }
  return rows;
}
