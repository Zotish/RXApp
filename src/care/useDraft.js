import { useCallback, useState } from 'react';
import { useCare } from './CareContext';
import { draftOf, saveDraft } from './careStore.js';

/**
 * Keeps what is typed on a form until it is saved, so that Back, another screen or a call coming in does not lose it.
 * `form` names it ('note|new'). Returns { draft, keep, drop }: `draft` is what was found when the screen opened, or null;
 * keep(boxes) is called with every change and drop() once the form is saved or cleared.
 */
export default function useDraft(form) {
  const { care, change } = useCare();
  const [draft] = useState(() => draftOf(care, form));
  const keep = useCallback((boxes) => change(saveDraft, form, boxes), [change, form]);
  const drop = useCallback(() => change(saveDraft, form, null), [change, form]);
  return { draft, keep, drop };
}
