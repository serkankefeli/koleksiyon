const detectImageExtension = require('./detectImageExtension');

function detectMediaFile(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  const imageExtension = detectImageExtension(buffer);
  if (imageExtension) return { extension: imageExtension, mediaType: 'image' };

  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { extension: '.mp4', mediaType: 'video' };
  }

  if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
    return { extension: '.webm', mediaType: 'video' };
  }

  return null;
}

module.exports = detectMediaFile;
