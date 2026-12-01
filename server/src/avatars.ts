import { mkdirSync, unlinkSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
export const AVATAR_DIR = join(root, '..', 'data', 'avatars');

mkdirSync(AVATAR_DIR, { recursive: true });

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 2_500_000;

export function avatarPublicPath(userId: string, ext: string, version?: number): string {
  const base = `/uploads/avatars/${userId}.${ext}`;
  return version ? `${base}?v=${version}` : base;
}

export function avatarFilePath(userId: string, ext: string): string {
  return join(AVATAR_DIR, `${userId}.${ext}`);
}

export function extensionForMime(mime: string): string | null {
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return null;
}

/** Detect image MIME from magic bytes when multipart Content-Type is missing/wrong. */
export function sniffImageMime(bytes: Buffer): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function resolveAvatarMime(declared: string | undefined, bytes: Buffer): string {
  const sniffed = sniffImageMime(bytes);
  if (sniffed) return sniffed;
  if (declared && ALLOWED.has(declared)) return declared;
  throw new Error('Avatar must be a JPEG, PNG, or WebP image');
}

export function assertAvatarUpload(mime: string, size: number): string {
  if (!ALLOWED.has(mime)) {
    throw new Error('Avatar must be a JPEG, PNG, or WebP image');
  }
  if (size <= 0 || size > MAX_BYTES) {
    throw new Error('Avatar must be under 2.5MB');
  }
  const ext = extensionForMime(mime);
  if (!ext) throw new Error('Unsupported image type');
  return ext;
}

export function saveAvatarFile(userId: string, ext: string, bytes: Buffer): string {
  // Remove previous formats so only one file remains.
  for (const old of ['jpg', 'png', 'webp']) {
    const path = avatarFilePath(userId, old);
    if (existsSync(path)) {
      try {
        unlinkSync(path);
      } catch {
        // ignore
      }
    }
  }
  writeFileSync(avatarFilePath(userId, ext), bytes);
  return avatarPublicPath(userId, ext, Date.now());
}

export function removeAvatarFiles(userId: string): void {
  for (const ext of ['jpg', 'png', 'webp']) {
    const path = avatarFilePath(userId, ext);
    if (existsSync(path)) {
      try {
        unlinkSync(path);
      } catch {
        // ignore
      }
    }
  }
}
