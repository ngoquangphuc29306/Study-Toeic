export function parseSectionHeading(text: string): { title: string; id: string } {
  const match = /^(.*?)\s*\{#([a-z][a-z0-9-]{0,99})\}$/.exec(text.trim());
  if (!match || !match[1].trim()) throw new Error(`Heading requires stable {#section-id}: ${text}`);
  return { title: match[1].trim(), id: match[2] };
}
