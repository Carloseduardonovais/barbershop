/**
 * Object storage backed by Supabase Storage (REST API).
 *
 * Keeps the same interface the routes used with Replit Object Storage:
 *  - getObjectEntityUploadURL()  → signed PUT URL the browser uploads to
 *  - normalizeObjectEntityPath() → "/objects/uploads/<id>"
 *  - getObjectEntityFile() + downloadObject() → stream served by /api/storage/objects/*
 *
 * Env:
 *  SUPABASE_URL               e.g. https://xxxx.supabase.co
 *  SUPABASE_SERVICE_ROLE_KEY  service role key (server only!)
 *  SUPABASE_STORAGE_BUCKET    bucket name (default "uploads", private)
 */
import { randomUUID } from 'crypto';

export class ObjectNotFoundError extends Error {
  constructor() {
    super('Object not found');
    this.name = 'ObjectNotFoundError';
    Object.setPrototypeOf(this, ObjectNotFoundError.prototype);
  }
}

/** Handle to a stored object (replaces GCS `File`). */
export interface StoredObject {
  key: string; // path inside the bucket, e.g. "uploads/<uuid>"
}

function cfg() {
  const url = (process.env.SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'uploads';
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set for file uploads.');
  }
  return { url, key, bucket };
}

function authHeaders(key: string): Record<string, string> {
  // New-style keys (sb_secret_...) are not JWTs: send only `apikey`.
  // Legacy service_role keys are JWTs: send both headers.
  if (key.startsWith('sb_')) return { apikey: key };
  return { Authorization: `Bearer ${key}`, apikey: key };
}

const SIGNED_PATH_RE = /\/object\/upload\/sign\/[^/]+\/(.+?)(\?|$)/;

export class ObjectStorageService {
  /** Returns a signed URL the client can PUT the file to (valid ~2h). */
  async getObjectEntityUploadURL(): Promise<string> {
    const { url, key, bucket } = cfg();
    const objectKey = `uploads/${randomUUID()}`;
    const res = await fetch(`${url}/storage/v1/object/upload/sign/${bucket}/${objectKey}`, {
      method: 'POST',
      headers: { ...authHeaders(key), 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`Supabase sign upload failed: ${res.status} ${await res.text()}`);
    }
    const data = (await res.json()) as { url: string };
    return `${url}/storage/v1${data.url}`;
  }

  /** Signed upload URL → "/objects/uploads/<id>". Other strings pass through. */
  normalizeObjectEntityPath(rawPath: string): string {
    const m = rawPath.match(SIGNED_PATH_RE);
    if (!m) return rawPath;
    return `/objects/${decodeURIComponent(m[1])}`;
  }

  async getObjectEntityFile(objectPath: string): Promise<StoredObject> {
    if (!objectPath.startsWith('/objects/')) throw new ObjectNotFoundError();
    const objectKey = objectPath.slice('/objects/'.length);
    if (!objectKey || objectKey.includes('..')) throw new ObjectNotFoundError();
    return { key: objectKey };
  }

  /** Fetches the object; throws ObjectNotFoundError on 400/404. */
  async downloadObject(file: StoredObject, cacheTtlSec = 3600): Promise<Response> {
    const { url, key, bucket } = cfg();
    const res = await fetch(`${url}/storage/v1/object/authenticated/${bucket}/${file.key}`, {
      headers: authHeaders(key),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 404 || res.status === 400) throw new ObjectNotFoundError();
    if (!res.ok) throw new Error(`Supabase download failed: ${res.status}`);

    const headers: Record<string, string> = {
      'Content-Type': res.headers.get('content-type') || 'application/octet-stream',
      'Cache-Control': `public, max-age=${cacheTtlSec}`,
    };
    const len = res.headers.get('content-length');
    if (len) headers['Content-Length'] = len;
    return new Response(res.body, { headers });
  }

  /** Server-side upload (used by POST /api/upload). Returns "/objects/uploads/<id>". */
  async uploadBuffer(buffer: Buffer, contentType: string): Promise<string> {
    const { url, key, bucket } = cfg();
    const objectKey = `uploads/${randomUUID()}`;
    const res = await fetch(`${url}/storage/v1/object/${bucket}/${objectKey}`, {
      method: 'POST',
      headers: { ...authHeaders(key), 'Content-Type': contentType },
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Supabase upload failed: ${res.status} ${await res.text()}`);
    return `/objects/${objectKey}`;
  }
}
