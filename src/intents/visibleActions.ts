import type { HighLevelCommand } from './commandRouter';

export function matchVisibleAction(
  input: string,
  actions: ReadonlyArray<{ label: string; command: HighLevelCommand }>
): HighLevelCommand | undefined {
  const normalize = (text: string) => text.normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const query = normalize(input).replace(/^(?:please |tap |choose |select |open )+/, '').replace(/ please$/, '');
  if (!query) return undefined;
  const matches = actions.filter(({ label }) => normalize(label) === query);
  return matches.length === 1 ? matches[0].command : undefined;
}
