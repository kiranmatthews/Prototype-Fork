import { individualArtDirectory } from './individualArt';

interface ArchiveEntry { name: string; bytes: number; sha256: string; file?: string; painted?: string; inlineBase64?: string }

/** Load and verify one member at a time so the full desktop/console bitmap library can be exported. */
export async function buildRooFontArchive(fonts: URL, version: number, fetcher: typeof fetch = fetch): Promise<Blob> {
  const response = await fetcher(new URL(`roo-image-font-v${version}.manifest.json`, fonts));
  if (!response.ok) throw Error('Font archive manifest unavailable');
  const manifest = await response.json() as { v: number; version: number; entries: ArchiveEntry[] };
  if (manifest.v !== 1 || manifest.version !== version || !Array.isArray(manifest.entries) ||
      !manifest.entries.length || manifest.entries.length > 4096) throw Error('Invalid font archive manifest');
  const { Zip, ZipPassThrough } = await import('three/examples/jsm/libs/fflate.module.js');
  const parts: Blob[] = [], names = new Set<string>();
  const writer = new Zip((error, chunk) => {
    if (error) throw error;
    const data = chunk.buffer instanceof ArrayBuffer ? new Uint8Array(chunk.buffer,chunk.byteOffset,chunk.byteLength) : new Uint8Array(chunk);
    parts.push(new Blob([data]));
  });
  let individual: URL | undefined;
  for (const entry of manifest.entries) {
    if (!/^(?:roo-locales\/)?[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(entry.name) || names.has(entry.name) ||
        !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || entry.bytes > 64*1048576 || !/^[0-9a-f]{64}$/.test(entry.sha256))
      throw Error('Invalid font archive member');
    names.add(entry.name);
    let url: URL | undefined, bytes: Uint8Array<ArrayBuffer>;
    if (entry.painted && entry.file === undefined && entry.inlineBase64 === undefined &&
        entry.name === 'roo-locales/' + entry.painted && /^painted-(?:common|sc|jp)-u[0-9a-f]{4,6}-[0-9a-f]{12}\.webp$/.test(entry.painted)) {
      individual ??= await individualArtDirectory(fonts, fetcher);
      url = new URL(entry.painted, individual);
    } else if (entry.file === entry.name && entry.painted === undefined && entry.inlineBase64 === undefined) {
      url = new URL(entry.file, fonts);
    }
    if (url) {
      const asset = await fetcher(url);
      if (!asset.ok) throw Error('Font archive member unavailable');
      bytes = new Uint8Array(await asset.arrayBuffer());
    } else if (entry.file === undefined && entry.painted === undefined && typeof entry.inlineBase64 === 'string') {
      bytes = Uint8Array.from(atob(entry.inlineBase64), c => c.charCodeAt(0));
    } else throw Error('Invalid font archive source');
    if (bytes.length !== entry.bytes) throw Error('Incomplete font archive member');
    if (globalThis.crypto?.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hash = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
      if (hash !== entry.sha256) throw Error('Font archive member changed');
    }
    const member = new ZipPassThrough(entry.name);
    writer.add(member);
    member.push(bytes, true);
  }
  writer.end();
  return new Blob(parts, {type: 'application/zip'});
}
