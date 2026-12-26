import { markOf } from './kinds.js';

/** The small coloured picture of a kind of place, the same one its pin has on the map (veda.css .kindmark).
    `kind="all"` is the neutral one for every kind together. The kind is always written out next to it. */
export default function KindMark({ kind }) {
  return <i className={`kindmark kind-${kind === 'all' ? 'all' : markOf(kind)}`} aria-hidden="true" />;
}
