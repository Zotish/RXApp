/* Splits a first-aid step into a short headline and the rest, so one step can be
   shown large on its own screen. No word is added, dropped or reordered. */

const SENTENCE_END = /[.!?।]["”’)]*\s+/u;
/** A short lead-in such as "Not breathing:" becomes the headline. */
const LEAD_IN = /^([^:.!?।]{3,60}):\s+/u;

export function splitStep(text) {
  const step = String(text || '').trim();
  const lead = step.match(LEAD_IN);
  if (lead) return { headline: lead[1], detail: capitalise(step.slice(lead[0].length)) };
  const end = step.match(SENTENCE_END);
  if (!end) return { headline: step, detail: '' };
  const cut = end.index + end[0].trimEnd().length;
  return { headline: step.slice(0, cut), detail: step.slice(cut).trim() };
}

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);
