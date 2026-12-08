import { access, copyFile, readFile } from 'node:fs/promises';

const models = JSON.parse(await readFile('public/models_manifest.json', 'utf8'));
for (const { fileName } of models) {
  if (!/^FJ\d+M?\.obj$/.test(fileName)) throw new Error(`Unexpected mesh name: ${fileName}`);
  const destination = 'public/models/' + fileName;
  const exists = await access(destination).then(() => true, () => false);
  if (!exists) await copyFile('../models/' + fileName, destination);
}
