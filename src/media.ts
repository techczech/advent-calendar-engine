// The asset binding may return a full response to a Range request. Slice the stream in that case.
function byteRange(header: string, size: number) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return undefined;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start < size && start <= end ? { start, end } : null;
}

function slice(body: ReadableStream<Uint8Array<ArrayBuffer>>, start: number, end: number) {
  const reader = body.getReader();
  let offset = 0;
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      while (offset <= end) {
        const { done, value } = await reader.read();
        if (done) throw new Error("Media ended before the requested range");
        const first = Math.max(start - offset, 0);
        const last = Math.min(end + 1 - offset, value.length);
        offset += value.length;
        if (first < last) {
          controller.enqueue(value.subarray(first, last));
          break;
        }
      }
      if (offset > end) {
        controller.close();
        await reader.cancel();
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

const mediaHeaders = ["accept-ranges", "content-length", "content-range", "content-type", "etag", "last-modified"];

export async function mediaResponse(request: Request, asset: Response, size: number) {
  const headers = new Headers();
  for (const key of mediaHeaders) {
    const value = asset.headers.get(key);
    if (value !== null) headers.set(key, value);
  }
  headers.set("accept-ranges", "bytes");
  let { body, status } = asset;
  if (status !== 200) return { body, status, headers };

  headers.set("content-length", String(size));
  const range = request.headers.get("range");
  const ifRange = request.headers.get("if-range");
  const validatorMatches = !ifRange || (!ifRange.startsWith("W/") &&
    (ifRange === headers.get("etag") || ifRange === headers.get("last-modified")));
  if (body && range && validatorMatches) {
    const bounds = byteRange(range, size);
    if (bounds === null) {
      await body.cancel();
      body = null;
      status = 416;
      headers.set("content-range", `bytes */${size}`);
      headers.set("content-length", "0");
    } else if (bounds) {
      const { start, end } = bounds;
      body = slice(body, start, end);
      status = 206;
      headers.set("content-range", `bytes ${start}-${end}/${size}`);
      headers.set("content-length", String(end - start + 1));
    }
  }
  return { body, status, headers };
}
