import * as THREE from 'three';

// GLTFLoader decodes each of a model's pictures to four bytes a pixel and
// keeps that copy for as long as the texture lives, although the graphics chip
// has its own from the first frame the texture is drawn. On the world map and
// the larger levels that is hundreds of megabytes of page memory: the kind a
// phone browser closes the tab over.
//
// Once a texture has been uploaded, this swaps its decoded picture for an
// <img> of the same file and closes the decoded copy. An <img> that is never
// drawn holds only the file's bytes, yet Three can still upload from it: the
// browser decodes it again if the texture has to be sent a second time (after
// a graphics reset, or for a clone with its own sampling). `texture.image`
// therefore always has the picture's size and is always something Three can
// upload, and nothing else in the game has to know.
//
// Only pictures decoded the way GLTFLoader decodes them are touched: straight
// alpha, no colour conversion, not flipped or resized. For those an <img>
// uploads the same pixels, as long as the texture leaves `flipY` and
// `premultiplyAlpha` off (a decoded picture ignores both; an <img> obeys them).
// A decoded picture that two texture sources hold is shared, and stays decoded.
// tools/test-decoded-image-release-browser.mjs compares the two uploads.

/** What the page provides. Tests supply their own. */
export interface DecodedImageHost {
  createImageBitmap: (...source: any[]) => Promise<ImageBitmap>;
  Image: new () => HTMLImageElement;
  Blob: typeof Blob;
  URL: { createObjectURL(file: Blob): string; revokeObjectURL(address: string): void };
}

export interface DecodedImageDiagnostics {
  /** Decoded pictures whose file is held until they are uploaded. */
  tracked: number;
  /** Decoded copies closed after their upload, and the memory they held. */
  released: number;
  releasedBytes: number;
  /** Left decoded: flipped or premultiplied textures, shared pictures, failed loads. */
  kept: number;
  /** Uploaded, with the replacement still loading. */
  pending: number;
  /** Uploads that had to decode a replacement again. */
  redecoded: number;
}

/** A model's decoded picture, from its decode until it is released or kept. */
interface Picture {
  /** The file it was decoded from. */
  file: Blob;
  /** The first texture source seen holding it. */
  holder: THREE.Source | null;
  /** Something needs the decoded copy itself, so it is never closed. */
  keep: boolean;
  /** Its replacement is already on the way. */
  claimed: boolean;
}

const stats: DecodedImageDiagnostics = { tracked: 0, released: 0, releasedBytes: 0, kept: 0, pending: 0, redecoded: 0 };
/** Decoded pictures that may still be released. */
const pictures = new WeakMap<object, Picture>();
/** The <img> elements standing in for released pictures. */
const replacements = new WeakSet<object>();
/** An upload callback some other code set on a texture. */
const listeners = new WeakMap<THREE.Texture, (texture: THREE.Texture) => void>();
let installed = false;

/** Whether an <img> of the same file uploads what this decode produced. */
function decodesLikeAnImageElement(rest: unknown[]): boolean {
  if (rest.length !== 1) return false; // a crop, or the browser's own conversions
  const options = rest[0] as ImageBitmapOptions | null;
  return !!options && options.premultiplyAlpha === 'none' && options.colorSpaceConversion === 'none' &&
    (options.imageOrientation === undefined || options.imageOrientation === 'from-image') &&
    options.resizeWidth === undefined && options.resizeHeight === undefined;
}

/** Note that a texture source holds this picture. One decoded picture under
 * two sources is shared: closing it for one would leave the other nothing to
 * upload, so it stays decoded. */
function held(source: THREE.Source | undefined, picture: unknown): Picture | undefined {
  const known = typeof picture === 'object' && picture !== null ? pictures.get(picture) : undefined;
  if (!known || !source) return undefined;
  if (!known.holder) known.holder = source;
  else if (known.holder !== source) known.keep = true;
  return known;
}

function replace(host: DecodedImageHost, source: THREE.Source, decoded: ImageBitmap, picture: Picture): void {
  const width = decoded.width, height = decoded.height;
  const address = host.URL.createObjectURL(picture.file), image = new host.Image();
  stats.pending++;
  const settle = (): void => {
    stats.pending--; pictures.delete(decoded); // one attempt a picture, and its file is done with
    host.URL.revokeObjectURL(address); image.onload = image.onerror = null;
  };
  image.onerror = () => { settle(); stats.kept++; };
  image.onload = () => {
    settle();
    // The level may have gone meanwhile, and closed or replaced its picture
    // (a closed one reads as zero wide).
    if (source.data !== decoded || decoded.width !== width) return;
    if (picture.keep || image.naturalWidth !== width || image.naturalHeight !== height) { stats.kept++; return; }
    source.data = image;
    replacements.add(image);
    decoded.close();
    // Three skips an upload from an incomplete image, with a warning. Should
    // anything unforeseen still hold the closed picture, that is a missing
    // texture and a line in the console rather than an exception every frame.
    Reflect.defineProperty(decoded, 'complete', { value: false });
    stats.released++; stats.releasedBytes += width * height * 4;
  };
  image.src = address;
}

/**
 * Start releasing decoded pictures after their upload. Call it before the
 * first texture is created: a texture made earlier keeps its own, unwatched
 * upload callback and is simply left as it was.
 */
export function installDecodedImageRelease(host: DecodedImageHost = globalThis as unknown as DecodedImageHost): () => DecodedImageDiagnostics {
  const diagnostics = (): DecodedImageDiagnostics => ({ ...stats });
  if (installed || typeof host.createImageBitmap !== 'function' || typeof host.Image !== 'function') return diagnostics;
  installed = true;

  // Remember which file each eligible decode came from.
  const decode = host.createImageBitmap;
  host.createImageBitmap = function (...source: unknown[]): Promise<ImageBitmap> {
    const decoding = Reflect.apply(decode, host, source) as Promise<ImageBitmap>;
    const file = source[0];
    if (file instanceof host.Blob && decodesLikeAnImageElement(source.slice(1)))
      decoding.then(decoded => { pictures.set(decoded, { file, holder: null, keep: false, claimed: false }); stats.tracked++; },
        () => { /* the caller hears of it */ });
    return decoding;
  };

  const uploaded = (texture: THREE.Texture): void => {
    listeners.get(texture)?.(texture);
    const source = texture.source, decoded = source.data as ImageBitmap;
    if (replacements.has(decoded)) { stats.redecoded++; return; }
    const picture = held(source, decoded);
    if (!picture) return; // not a model's decoded picture, or already dealt with
    // A decoded picture ignores both flags; an <img> would obey them.
    if (texture.flipY || texture.premultiplyAlpha) picture.keep = true;
    if (picture.claimed) return;
    picture.claimed = true;
    replace(host, source, decoded, picture);
  };

  // Three calls `texture.onUpdate` straight after it uploads a texture's
  // picture, and its Texture constructor assigns that property once the
  // texture has its picture. An accessor on the prototype receives the
  // assignment, so every texture reports its uploads here, and which picture
  // it was built around, without each loader having to ask. A callback set by
  // other code is kept and still called.
  Object.defineProperty(THREE.Texture.prototype, 'onUpdate', {
    configurable: true,
    get(): (texture: THREE.Texture) => void { return uploaded; },
    set(this: THREE.Texture, listener: unknown) {
      if (typeof listener === 'function') listeners.set(this, listener as (texture: THREE.Texture) => void);
      else listeners.delete(this);
      held(this.source, this.source?.data);
    },
  });
  // A picture handed to a texture later counts as held by it too.
  const image = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'image');
  if (image?.get && image.set) {
    const assign = image.set;
    Object.defineProperty(THREE.Texture.prototype, 'image', {
      ...image,
      set(this: THREE.Texture, value: unknown) { assign.call(this, value); held(this.source, this.source?.data); },
    });
  }
  return diagnostics;
}

/** Whether this is the <img> standing in for a released picture. Other loaders
 * also make blob-addressed images, so tests ask here instead of guessing. */
export function standsInForDecodedImage(image: unknown): boolean {
  return typeof image === 'object' && image !== null && replacements.has(image);
}

/** The game's own: on from this module's first import, before any other module
 * can create a texture. `?keepimages` in the address leaves every decoded
 * picture in place, for comparing memory with and without the release. */
export const decodedImageDiagnostics: () => DecodedImageDiagnostics =
  typeof window !== 'undefined' && !new URLSearchParams(window.location.search).has('keepimages')
    ? installDecodedImageRelease()
    : () => ({ ...stats });
