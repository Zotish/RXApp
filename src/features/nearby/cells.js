/* The squares that tell which division's file of places a point needs (src/data/hospitals/index.js).
   The script that writes the files and the app both use these, so the two never disagree. No React, no data. */

/** A square is a quarter of a degree wide: about 28 km by 25 km in Bangladesh. */
export const CELL = 0.25;
/** A place marks every square within this many degrees of it, a little more than the 5 km Nearby reaches. */
export const MARGIN = 0.06;
/** The square a point is in, as one number. */
export const cellOf = (lat, lon) => Math.floor(lat / CELL) * 10000 + Math.floor(lon / CELL);
