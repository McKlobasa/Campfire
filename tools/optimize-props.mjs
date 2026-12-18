import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const [,, input, output, size, keep] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
for (const a of doc.getRoot().listAnimations()) a.dispose();
const keepRe = keep ? new RegExp(keep) : null;
if (keepRe) for (const n of doc.getRoot().listNodes()) { if (n.getMesh() && !keepRe.test(n.getName())) n.setMesh(null); }
for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null); m.setMetallicFactor(0); m.setRoughnessFactor(1);
  for (const e of m.listExtensions()) m.setExtension(e.extensionName, null); }
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [+size, +size], quality: 80 }));
await io.write(output, doc);
