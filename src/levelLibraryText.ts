import { deflateSync, inflateSync, strFromU8, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';

/** Edited levels are kept as JSON text, and a browser has room for about 5.2 million characters in all.
 * A library that does not fit is stored packed, 15 bits to a character. A library that fits stays plain JSON. */
const PACKED = '\u0001packed\u0001';
/** Where the 32,768 characters that carry the bits begin: they end well below the surrogates, so every one of them is a character of its own. */
const FIRST = 0x100;

export function packLibrary(json: string): string {
  const bytes = deflateSync(strToU8(json)), codes = new Uint16Array(Math.ceil(bytes.length * 8 / 15));
  let bits = 0, held = 0, n = 0;
  for (const byte of bytes) {
    held = held << 8 | byte; bits += 8;
    if (bits >= 15) { bits -= 15; codes[n++] = FIRST + (held >> bits); held &= (1 << bits) - 1; }
  }
  if (bits) codes[n++] = FIRST + (held << 15 - bits);
  let text = PACKED;
  for (let i = 0; i < n; i += 8192) text += String.fromCharCode(...codes.subarray(i, Math.min(n, i + 8192)));
  return text;
}

export const isPackedLibrary = (stored: string): boolean => stored.startsWith(PACKED);

/** The JSON text of a stored library, however it was stored. */
export function libraryText(stored: string): string {
  if (!isPackedLibrary(stored)) return stored;
  const bytes = new Uint8Array(Math.ceil((stored.length - PACKED.length) * 15 / 8));
  let bits = 0, held = 0, n = 0;
  for (let i = PACKED.length; i < stored.length; i++) {
    held = held << 15 | stored.charCodeAt(i) - FIRST; bits += 15;
    while (bits >= 8) { bits -= 8; bytes[n++] = held >> bits; held &= (1 << bits) - 1; }
  }
  return strFromU8(inflateSync(bytes));
}
