import { fontArtSources } from './individualArt';

interface ArchiveEntry { name: string; bytes: number; sha256: string; file?: string; painted?: string; inlineBase64?: string }

/** Verify each original image and keep a bounded number of downloads in memory. */
export async function buildRooFontArchive(fonts: URL, version: number, fetcher: typeof fetch = fetch): Promise<Blob> {
  const response = await fetcher(new URL(`roo-image-font-v${version}.manifest.json`, fonts));
  if (!response.ok) throw Error('Font archive manifest unavailable');
  const manifest = await response.json() as { v: number; version: number; entries: ArchiveEntry[]; sourcePages?: boolean };
  if (manifest.v !== 1 || manifest.version !== version || !Array.isArray(manifest.entries) ||
      !manifest.entries.length || manifest.entries.length > 4096) throw Error('Invalid font archive manifest');
  const { Zip, ZipPassThrough } = await import('three/examples/jsm/libs/fflate.module.js');
  const names = new Set<string>();
  let sources: ReturnType<typeof fontArtSources> | undefined;
  async function readEntry(entry: ArchiveEntry): Promise<Uint8Array<ArrayBuffer>> {
    if (!/^(?:roo-locales\/)?[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(entry.name) || names.has(entry.name) ||
        !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || entry.bytes > 64*1048576 || !/^[0-9a-f]{64}$/.test(entry.sha256))
      throw Error('Invalid font archive member');
    names.add(entry.name);
    let url: URL | undefined, bytes: Uint8Array<ArrayBuffer>;
    if (entry.painted && entry.file === undefined && entry.inlineBase64 === undefined &&
        entry.name === 'roo-locales/' + entry.painted && /^painted-(?:(?:common|sc|jp)-u[0-9a-f]{4,6}|loading-(?:de|ja|zh-hans|fr|es|pt-br))-[0-9a-f]{12}\.webp$/.test(entry.painted)) {
      sources ??= fontArtSources(fonts, fetcher);
      url = new URL(entry.painted, (await sources).paintings);
    } else if (entry.file === entry.name && entry.painted === undefined && entry.inlineBase64 === undefined) {
      const page = manifest.sourcePages && /^roo-locales\/((?:glyphs-\d+\.avif|lights-\d+\.webp))$/.exec(entry.file);
      if (page) {
        sources ??= fontArtSources(fonts, fetcher);
        url = new URL(page[1], (await sources).pages);
      } else url = new URL(entry.file, fonts);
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
    return bytes;
  }
  // Stream one archive into the browser's backing store. Thousands of separate
  // Blob objects can make a full-size font unreadable at download time.
  const concurrentDownloads = 4;
  let nextEntry = 0;
  let writer: InstanceType<typeof Zip>;
  const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      writer = new Zip((error, chunk) => {
        if (error) throw error;
        const bytes = chunk.buffer instanceof ArrayBuffer
          ? new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
          : new Uint8Array(chunk);
        controller.enqueue(bytes);
      });
    },
    async pull(controller) {
      const entries = manifest.entries.slice(nextEntry, nextEntry + concurrentDownloads);
      if (entries.length === 0) {
        writer.end();
        controller.close();
        return;
      }
      const contents = await Promise.all(entries.map(readEntry));
      for (const [index, entry] of entries.entries()) {
        const member = new ZipPassThrough(entry.name);
        writer.add(member);
        member.push(contents[index], true);
      }
      nextEntry += entries.length;
    },
  });
  return new Response(stream, {headers: {'Content-Type': 'application/zip'}}).blob();
}
