import fs from 'node:fs';
import path from 'node:path';

const [, , asarPath, innerPath, outFile] = process.argv;
if (!asarPath || !innerPath || !outFile) {
  console.error('usage: node asar_extract.mjs <asar> <innerPath> <outFile>');
  process.exit(2);
}

const fd = fs.openSync(asarPath, 'r');
try {
  const size = fs.fstatSync(fd).size;
  const prefix = readExact(0, 16);
  const jsonSize = prefix.readUInt32LE(12);
  const payloadStart = 8 + prefix.readUInt32LE(4);
  if (16 + jsonSize > payloadStart || payloadStart > size) throw new Error('invalid ASAR header size');
  let entry = JSON.parse(readExact(16, jsonSize).toString('utf8'));
  for (const part of innerPath.replace(/\\/g, '/').split('/').filter(Boolean)) {
    if (!entry.files || !Object.hasOwn(entry.files, part)) throw new Error('missing ASAR entry: ' + innerPath);
    entry = entry.files[part];
  }
  const offset = Number(entry.offset);
  const length = entry.size;
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(length) || length < 0 ||
      payloadStart + offset + length > size) throw new Error('invalid or unpacked ASAR file: ' + innerPath);
  const content = readExact(payloadStart + offset, length);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, content);
  console.log('wrote ' + outFile + ' (' + length + ' bytes)');
} finally {
  fs.closeSync(fd);
}

function readExact(offset, length) {
  const buffer = Buffer.alloc(length);
  let bytes = 0;
  while (bytes < length) {
    const count = fs.readSync(fd, buffer, bytes, length - bytes, offset + bytes);
    if (count === 0) throw new Error('truncated ASAR file');
    bytes += count;
  }
  return buffer;
}
