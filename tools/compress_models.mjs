// Shrinks the shop's .glb files with meshopt compression. Run it after making or
// replacing a model:   node tools/compress_models.mjs
import { readdir, stat } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const root = 'public/models';
const mb = async (file) => `${((await stat(file)).size / 1e6).toFixed(2)} MB`;

for (const name of await readdir(root, { recursive: true })) {
  if (!name.endsWith('.glb')) continue;
  const file = `${root}/${name.replaceAll('\\', '/')}`;
  const doc = await io.read(file);
  if (doc.getRoot().listExtensionsUsed().some((e) => e instanceof EXTMeshoptCompression)) {
    console.log(`${file}: already compressed`);
    continue;
  }
  const before = await mb(file);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(file, doc);
  console.log(`${file}: ${before} -> ${await mb(file)}`);
}
