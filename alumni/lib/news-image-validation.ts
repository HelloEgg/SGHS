import type { PhotoMime } from "@/lib/news-photos";

// Inspect the encoded container before accepting the browser's MIME declaration.
// The binary is never interpreted as HTML or served with a client-provided type.
export function newsImageMime(buffer: ArrayBuffer): PhotoMime | null {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const tag = (offset: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + 4));

  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    let frame = false;
    let scan = false;
    while (offset + 1 < bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xd9)
        return frame && scan && offset === bytes.length ? "image/jpeg" : null;
      if (offset + 2 > bytes.length) return null;
      const size = view.getUint16(offset);
      if (size < 2 || offset + size > bytes.length) return null;
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      ) {
        if (
          size < 11 ||
          !view.getUint16(offset + 3) ||
          !view.getUint16(offset + 5)
        )
          return null;
        frame = true;
      }
      offset += size;
      if (marker === 0xda) {
        if (!frame || size < 8) return null;
        scan = true;
        // Skip entropy data and escaped 0xff / restart markers to the next segment.
        const start = offset;
        do {
          offset = bytes.indexOf(0xff, offset);
          if (offset < 0 || offset + 1 >= bytes.length) return null;
          const next = bytes[offset + 1];
          if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
          offset += 2;
        } while (offset < bytes.length);
        if (offset === start) return null;
      }
    }
    return null;
  }

  if (
    bytes.length >= 45 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)
  ) {
    if (
      view.getUint32(8) !== 13 ||
      tag(12) !== "IHDR" ||
      !view.getUint32(16) ||
      !view.getUint32(20)
    )
      return null;
    let hasData = false;
    for (let offset = 33; offset + 12 <= bytes.length; ) {
      const size = view.getUint32(offset);
      const kind = tag(offset + 4);
      offset += 12 + size;
      if (offset > bytes.length) return null;
      if (kind === "IDAT" && size > 0) hasData = true;
      if (kind === "IEND")
        return hasData && size === 0 && offset === bytes.length
          ? "image/png"
          : null;
    }
    return null;
  }

  if (
    bytes.length >= 24 &&
    tag(0) === "RIFF" &&
    tag(8) === "WEBP" &&
    view.getUint32(4, true) === bytes.length - 8
  ) {
    function containsWebpImage(
      start: number,
      end: number,
      insideFrame: boolean,
    ): boolean {
      let offset = start;
      let image = false;
      while (offset + 8 <= end) {
        const type = tag(offset);
        const size = view.getUint32(offset + 4, true);
        const data = offset + 8;
        offset = data + size + (size % 2);
        if (offset > end) return false;
        if (
          type === "VP8 " &&
          size > 10 &&
          bytes[data + 3] === 0x9d &&
          bytes[data + 4] === 1 &&
          bytes[data + 5] === 0x2a
        )
          image = true;
        if (type === "VP8L" && size > 5 && bytes[data] === 0x2f) image = true;
        if (
          type === "ANMF" &&
          !insideFrame &&
          size > 16 &&
          containsWebpImage(data + 16, data + size, true)
        )
          image = true;
      }
      return image && offset === end;
    }
    if (containsWebpImage(12, bytes.length, false)) return "image/webp";
  }
  return null;
}
