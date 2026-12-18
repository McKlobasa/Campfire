import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, textureCompress, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
const [,, input, output, size, dropPbr] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
for (const a of doc.getRoot().listAnimations()) a.dispose();
if (dropPbr === '1') for (const m of doc.getRoot().listMaterials()) {
  const n = m.getNormalTexture(), mr = m.getMetallicRoughnessTexture();
  m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null);
}
await doc.transform(prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+size, +size], quality: 80 }),
  quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
await io.write(output, doc);
