import { deflateRawSync, inflateRawSync } from 'node:zlib';

type Part = BufferSource | string | MemoryBlob;

const toBytes = (part: Part): Uint8Array<ArrayBuffer> => {
  if (typeof part === 'string') {
    return new TextEncoder().encode(part);
  }

  if (part instanceof MemoryBlob) {
    return part.data;
  }

  return ArrayBuffer.isView(part)
    ? new Uint8Array(part.buffer, part.byteOffset, part.byteLength)
    : new Uint8Array(part);
};

// Node reads its own blobs and zips on other threads, in an order nobody can repeat: these answer at once.
export class MemoryBlob {
  readonly data: Uint8Array<ArrayBuffer>;
  readonly type: string;

  constructor(parts: Part[] = [], { type = '' }: { type?: string } = {}) {
    this.data = Buffer.concat(parts.map(toBytes));
    this.type = type;
  }

  get size() {
    return this.data.length;
  }

  slice(start = 0, end = this.size, type = '') {
    return new MemoryBlob([this.data.subarray(start, end)], { type });
  }

  async arrayBuffer() {
    return new Uint8Array(this.data).buffer;
  }

  async bytes() {
    return new Uint8Array(this.data);
  }

  async text() {
    return new TextDecoder().decode(this.data);
  }

  stream() {
    return new ReadableStream({
      start: (controller) => {
        if (this.size) {
          controller.enqueue(new Uint8Array(this.data));
        }

        controller.close();
      },
    });
  }
}

export class MemoryFile extends MemoryBlob {
  readonly name: string;
  readonly lastModified = 0;

  constructor(parts: Part[], name: string, options?: { type?: string }) {
    super(parts, options);
    this.name = name;
  }
}

const readAll = async (stream: ReadableStream<Uint8Array>) => {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const reader = stream.getReader();

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      return new MemoryBlob(parts);
    }

    parts.push(new Uint8Array(value));
  }
};

export class MemoryResponse {
  private readonly body: ReadableStream<Uint8Array>;

  constructor(body: ReadableStream<Uint8Array>) {
    this.body = body;
  }

  blob() {
    return readAll(this.body);
  }
}

const zipStream = (convert: (data: Uint8Array) => Uint8Array) => class extends TransformStream<Uint8Array, Uint8Array> {
  constructor() {
    const parts: Uint8Array[] = [];

    super({
      transform: (part) => {
        parts.push(new Uint8Array(part));
      },
      flush: controller => controller.enqueue(new Uint8Array(convert(Buffer.concat(parts)))),
    });
  }
};

export const MemoryCompression = zipStream(data => deflateRawSync(data));
export const MemoryDecompression = zipStream(data => inflateRawSync(data));
