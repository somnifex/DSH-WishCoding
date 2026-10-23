/**
 * Minimal asar extractor: read the JSON header, resolve a path, write out file bytes.
 * Usage: node asar_extract.mjs <asarPath> <innerPath> <outFile>
 */
import fs from 'node:fs';
import path from 'node:path';

const [, , asarPath, innerPath, outFile] = process.argv;
if (!asarPath || !innerPath || !outFile) {
  console.error('usage: node asar_extract.mjs <asar> <innerPath> <outFile>');
  process.exit(2);
}

const fd = fs.openSync(asarPath, 'r');
const sizeBuf = Buffer.alloc(16);
fs.readSync(fd, sizeBuf, 0, 16, 0);
const headerSize = sizeBuf.readUInt32LE(12);
const headerBuf = Buffer.alloc(headerSize);
fs.readSync(fd, headerBuf, 0, headerSize, 16);
const headerJson = headerBuf.toString('utf8');
const header = JSON.parse(headerJson.slice(headerJson.indexOf('{')));

// node.files walk
const parts = innerPath.replace(/\\/g, '/').split('/').filter(Boolean);
let node = header;
for (const part of parts) {
  if (!node.files) throw new Error(`not a directory at ${part}: ${innerPath}`);
  if (!(part in node.files)) throw new Error(`missing ${part} in ${innerPath}`);
  node = node.files[part];
}
if (node.files) throw new Error(`is a directory: ${innerPath}`);

const offset = 16 + headerSize + Number(node.offset);
const length = Number(node.size);
const buf = Buffer.alloc(length);
fs.readSync(fd, buf, 0, length, offset);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, buf);
fs.closeSync(fd);
console.log(`wrote ${outFile} (${length} bytes)`);
