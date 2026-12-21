// The pocket watch: drop the metal-roughness maps and the glass's transmission (the page gives it its own glass),
// simplify the dense case (65k triangles) and compress like the other textured models.
// Run: node tools/optimize-watch.mjs <in.gltf> <out.glb> [texSize=512] [caseRatio=0.25]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, quantize, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [,, input, output, size = '512', ratio = '0.25'] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
for (const m of doc.getRoot().listMaterials()) {
  m.setMetallicRoughnessTexture(null); m.setNormalTexture(null); m.setOcclusionTexture(null);
  for (const e of m.listExtensions()) m.setExtension(e.extensionName, null);
}
// simplify only the case; the dial, glass and hands are already light and the hands are split at runtime
await MeshoptSimplifier.ready;
const caseMesh = doc.getRoot().listMeshes().find(m => m.getName() === 'Sphere_0');
const others = doc.getRoot().listNodes().filter(n => n.getMesh() && n.getMesh() !== caseMesh);
const stash = others.map(n => [n, n.getMesh()]); for (const [n] of stash) n.setMesh(null);
await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: 0.002 }));
for (const [n, m] of stash) n.setMesh(m);
await doc.transform(prune(), dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+size, +size], quality: 85 }),
  quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
await io.write(output, doc);
