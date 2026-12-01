import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { assertAvatarUpload, resolveAvatarMime, sniffImageMime } from './avatars.js';

describe('avatar mime sniffing', () => {
  test('detects JPEG magic bytes', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    assert.equal(sniffImageMime(jpeg), 'image/jpeg');
    assert.equal(resolveAvatarMime('application/octet-stream', jpeg), 'image/jpeg');
    assert.equal(assertAvatarUpload('image/jpeg', jpeg.byteLength), 'jpg');
  });

  test('detects PNG magic bytes', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    assert.equal(sniffImageMime(png), 'image/png');
    assert.equal(resolveAvatarMime(undefined, png), 'image/png');
  });

  test('detects WebP magic bytes', () => {
    const webp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    assert.equal(sniffImageMime(webp), 'image/webp');
  });

  test('rejects unknown buffers without a valid declared type', () => {
    const junk = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    assert.equal(sniffImageMime(junk), null);
    assert.throws(() => resolveAvatarMime('application/octet-stream', junk), /JPEG, PNG, or WebP/);
  });

  test('accepts declared type when sniff fails but type is allowed', () => {
    const junk = Buffer.from([0x00, 0x01, 0x02, 0x03]);
    assert.equal(resolveAvatarMime('image/jpeg', junk), 'image/jpeg');
  });
});
