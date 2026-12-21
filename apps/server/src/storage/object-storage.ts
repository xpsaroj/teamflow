import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

@Injectable()
export class ObjectStorage {
  private readonly logger = new Logger(ObjectStorage.name);
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const endpoint = URL.parse(process.env.OBJECT_STORAGE_ENDPOINT ?? '');
    const bucket = process.env.OBJECT_STORAGE_BUCKET;
    const accessKeyId = process.env.OBJECT_STORAGE_ACCESS_KEY;
    const secretAccessKey = process.env.OBJECT_STORAGE_SECRET_KEY;
    if (
      !endpoint ||
      !['http:', 'https:'].includes(endpoint.protocol) ||
      endpoint.href !== endpoint.origin + '/' ||
      !bucket ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
      !accessKeyId ||
      !secretAccessKey ||
      (process.env.NODE_ENV === 'production' && secretAccessKey.length < 32)
    ) {
      throw new Error('Invalid OBJECT_STORAGE configuration');
    }
    this.bucket = bucket;
    this.client = new S3Client({
      endpoint: endpoint.origin,
      region: process.env.OBJECT_STORAGE_REGION || 'us-east-1',
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      maxAttempts: 2,
    });
  }

  async check() {
    await this.perform('head_bucket', () =>
      this.client.send(new HeadBucketCommand({ Bucket: this.bucket }), {
        abortSignal: AbortSignal.timeout(4000),
      }),
    );
  }

  async put(key: string, content: Buffer, contentType: string) {
    await this.perform('put', () =>
      this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: content,
          ContentLength: content.length,
          ContentType: contentType,
        }),
        // Allow time for a cold volume allocation within the web proxy's 15s deadline.
        { abortSignal: AbortSignal.timeout(10_000) },
      ),
    );
  }

  async get(key: string, maxBytes: number): Promise<Buffer> {
    return this.perform('get', async () => {
      const signal = AbortSignal.timeout(5000);
      const { Body, ContentLength } = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
        { abortSignal: signal },
      );
      if (!Body) throw new Error('Object body is missing');
      const chunks: Buffer[] = [];
      let size = 0;
      const stream = Body.transformToWebStream();
      const reader = stream.getReader();
      const cancel = () => {
        void reader.cancel().catch(() => undefined);
      };
      signal.addEventListener('abort', cancel, { once: true });
      try {
        for (;;) {
          signal.throwIfAborted();
          const result = await reader.read();
          if (result.done) break;
          const value: unknown = result.value;
          if (!(value instanceof Uint8Array))
            throw new Error('Unexpected object content');
          size += value.byteLength;
          if (size > maxBytes) throw new Error('Object is too large');
          chunks.push(Buffer.from(value));
        }
        signal.throwIfAborted();
        if (!size || (ContentLength !== undefined && size !== ContentLength))
          throw new Error('Object content is incomplete');
        return Buffer.concat(chunks, size);
      } finally {
        signal.removeEventListener('abort', cancel);
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    });
  }

  async delete(key: string) {
    await this.perform('delete', () =>
      this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(5000) },
      ),
    );
  }

  private async perform<T>(operation: string, action: () => Promise<T>) {
    try {
      return await action();
    } catch (error) {
      this.logger.warn({
        event: 'object_storage_failed',
        operation,
        type: error instanceof Error ? error.name : 'Unknown',
      });
      throw new ServiceUnavailableException(
        'File storage is temporarily unavailable',
      );
    }
  }
}
