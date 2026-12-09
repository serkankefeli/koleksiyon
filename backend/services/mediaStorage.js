const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const DEFAULT_LOCAL_ROOT = path.resolve(__dirname, '../uploads');
const DEFAULT_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const VALID_CATEGORIES = new Set(['products', 'blog', 'marketplace', 'logo']);

let cachedS3Client = null;
let cachedS3Signature = '';

function cleanBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function storageDriver(env = process.env) {
  const value = String(env.MEDIA_STORAGE_DRIVER || 'local').trim().toLowerCase();
  return value === 'r2' ? 's3' : value;
}

function storageConfig(env = process.env) {
  return {
    driver: storageDriver(env),
    localRoot: path.resolve(env.MEDIA_LOCAL_ROOT || DEFAULT_LOCAL_ROOT),
    baseUrl: cleanBaseUrl(env.MEDIA_BASE_URL),
    endpoint: cleanBaseUrl(env.MEDIA_S3_ENDPOINT),
    region: String(env.MEDIA_S3_REGION || 'auto').trim(),
    bucket: String(env.MEDIA_S3_BUCKET || '').trim(),
    accessKeyId: String(env.MEDIA_S3_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: String(env.MEDIA_S3_SECRET_ACCESS_KEY || '').trim(),
    forcePathStyle: String(env.MEDIA_S3_FORCE_PATH_STYLE || '').toLowerCase() === 'true',
  };
}

function inspectStorageConfig(env = process.env) {
  const config = storageConfig(env);
  const errors = [];
  const warnings = [];

  if (!['local', 's3'].includes(config.driver)) {
    errors.push('MEDIA_STORAGE_DRIVER local, s3 veya r2 olmalıdır.');
  }
  if (config.driver === 's3') {
    if (!config.endpoint) errors.push('MEDIA_S3_ENDPOINT eksik.');
    if (!config.bucket) errors.push('MEDIA_S3_BUCKET eksik.');
    if (!config.accessKeyId) errors.push('MEDIA_S3_ACCESS_KEY_ID eksik.');
    if (!config.secretAccessKey) errors.push('MEDIA_S3_SECRET_ACCESS_KEY eksik.');
    if (!/^https:\/\//i.test(config.baseUrl)) errors.push('MEDIA_BASE_URL HTTPS olmalıdır.');
  } else if (env.NODE_ENV === 'production') {
    warnings.push('Medya yerel diskte tutuluyor; object storage production için önerilir.');
  }

  return { ok: errors.length === 0, errors, warnings, config };
}

function assertCategory(category) {
  if (!VALID_CATEGORIES.has(category)) throw new Error('Geçersiz medya kategorisi.');
}

function safeFilename(prefix, extension) {
  const safePrefix = String(prefix || 'media')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'media';
  const safeExtension = String(extension || '').toLowerCase();
  if (!/^\.(?:jpg|png|webp|svg|mp4|webm)$/.test(safeExtension)) {
    throw new Error('Desteklenmeyen medya uzantısı.');
  }
  return `${safePrefix}-${randomUUID()}${safeExtension}`;
}

function publicUrlForKey(key, env = process.env) {
  const config = storageConfig(env);
  return config.driver === 'local'
    ? `/uploads/${key}`
    : `${config.baseUrl}/${key}`;
}

function keyFromReference(reference, env = process.env) {
  const value = String(reference || '').trim();
  if (!value) return null;
  if (value.startsWith('/uploads/')) {
    const key = value.slice('/uploads/'.length);
    return /^[a-z0-9/_-]+\.(?:jpg|png|webp|svg|mp4|webm)$/i.test(key) ? key : null;
  }

  const baseUrl = storageConfig(env).baseUrl;
  if (!baseUrl || !value.startsWith(`${baseUrl}/`)) return null;
  const key = value.slice(baseUrl.length + 1);
  return /^[a-z0-9/_-]+\.(?:jpg|png|webp|svg|mp4|webm)$/i.test(key) ? key : null;
}

function localPathForKey(key, root) {
  const resolvedRoot = path.resolve(root);
  const target = path.resolve(resolvedRoot, key);
  if (!target.startsWith(`${resolvedRoot}${path.sep}`)) throw new Error('Geçersiz medya yolu.');
  return target;
}

function getS3Client(config) {
  const signature = JSON.stringify([
    config.endpoint, config.region, config.accessKeyId,
    config.secretAccessKey, config.forcePathStyle,
  ]);
  if (cachedS3Client && cachedS3Signature === signature) return cachedS3Client;

  const { S3Client } = require('@aws-sdk/client-s3');
  cachedS3Client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: config.forcePathStyle,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cachedS3Signature = signature;
  return cachedS3Client;
}

async function storeMedia({
  buffer,
  category,
  extension,
  contentType,
  filenamePrefix,
  cacheControl = DEFAULT_CACHE_CONTROL,
}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new Error('Medya içeriği boş.');
  assertCategory(category);

  const inspection = inspectStorageConfig();
  if (!inspection.ok) throw new Error(`Medya depolama ayarı geçersiz: ${inspection.errors.join(' ')}`);
  const { config } = inspection;
  const key = `${category}/${safeFilename(filenamePrefix, extension)}`;

  if (config.driver === 'local') {
    const target = localPathForKey(key, config.localRoot);
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(target, buffer, { flag: 'wx' });
  } else {
    const { PutObjectCommand } = require('@aws-sdk/client-s3');
    await getS3Client(config).send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: cacheControl,
      ContentDisposition: 'inline',
    }));
  }

  return { key, url: publicUrlForKey(key), driver: config.driver };
}

async function deleteMedia(reference) {
  const localReference = String(reference || '').trim().startsWith('/uploads/');
  const key = keyFromReference(reference);
  if (!key) return false;

  if (localReference) {
    const target = localPathForKey(key, storageConfig().localRoot);
    await fs.promises.unlink(target).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    return true;
  }

  const inspection = inspectStorageConfig();
  if (!inspection.ok) throw new Error(`Medya depolama ayarı geçersiz: ${inspection.errors.join(' ')}`);
  const { config } = inspection;

  if (config.driver === 'local') {
    const target = localPathForKey(key, config.localRoot);
    await fs.promises.unlink(target).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
  } else {
    const { DeleteObjectCommand } = require('@aws-sdk/client-s3');
    await getS3Client(config).send(new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }));
  }
  return true;
}

function isManagedMediaUrl(value, category) {
  const key = keyFromReference(value);
  if (!key) return false;
  return category ? key.startsWith(`${category}/`) : true;
}

module.exports = {
  storeMedia,
  deleteMedia,
  isManagedMediaUrl,
  inspectStorageConfig,
  publicUrlForKey,
  keyFromReference,
  DEFAULT_LOCAL_ROOT,
};
