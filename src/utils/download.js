/** Saves text as a file on the person's device. */
export function downloadText(filename, content, type = 'text/plain') {
  // The byte-order mark makes Excel read Bangla text correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff', content], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
