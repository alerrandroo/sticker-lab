
const fs = require('fs');
const path = require('path');

const pairs = [
  [
    'node_modules/@ffmpeg/ffmpeg/dist/esm',
    'vendor/ffmpeg/ffmpeg'
  ],
  [
    'node_modules/@ffmpeg/util/dist/esm',
    'vendor/ffmpeg/util'
  ],
  [
    'node_modules/@ffmpeg/core/dist/esm',
    'vendor/ffmpeg/core'
  ]
];

for (const [from, to] of pairs) {
  const source = path.resolve(from);
  const destination = path.resolve(to);

  if (!fs.existsSync(source)) {
    throw new Error(`Pasta não encontrada: ${source}`);
  }

  fs.mkdirSync(destination, { recursive: true });
  fs.cpSync(source, destination, { recursive: true });

  console.log(`Copiado: ${from}`);
}

console.log('\nFFmpeg preparado com sucesso!');
