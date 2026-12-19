import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import zlib from 'node:zlib';

function makePng(size: number, r: number, g: number, b: number): Buffer {
  const rowSize = size * 4 + 1;
  const raw = Buffer.alloc(rowSize * size);
  for (let y = 0; y < size; y++) {
    raw[y * rowSize] = 0;
    for (let x = 0; x < size; x++) {
      const idx = y * rowSize + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.concat([typeBuf, data]);
    let crc = 0xffffffff;
    for (let i = 0; i < crcBuf.length; i++) {
      crc ^= crcBuf[i];
      for (let k = 0; k < 8; k++) {
        crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
      }
    }
    const crcOut = Buffer.alloc(4);
    crcOut.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
    return Buffer.concat([len, typeBuf, data, crcOut]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'generate-pwa-manifest',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'icon-192.png',
          source: makePng(192, 236, 72, 153),
        });
        this.emitFile({
          type: 'asset',
          fileName: 'icon-512.png',
          source: makePng(512, 147, 51, 234),
        });
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.json',
          source: JSON.stringify(
            {
              name: 'КС',
              short_name: 'КС',
              start_url: '/',
              scope: '/',
              display: 'standalone',
              background_color: '#000000',
              theme_color: '#000000',
              icons: [
                { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
              ],
            },
            null,
            2
          ),
        });
      },
    },
  ],
});
