import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (m && /Snow/.test(n.getName() + m.getName())) n.setMesh(null); }
for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setAlphaMode('MASK'); m.setAlphaCutoff(0.45); m.setDoubleSided(true); }
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 78 }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
await io.write(process.argv[3], doc);
