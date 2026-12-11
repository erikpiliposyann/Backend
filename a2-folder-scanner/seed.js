import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(import.meta.dirname, 'sample');

const files = {
    'README.md': 100,
    'notes.txt': 250,
    'src/app.js': 1200,
    'src/utils/math.js': 400,
    'src/utils/format.js': 300,
    'images/logo.png': 5000,
    'images/photo.jpg': 20000,
    'data/users.json': 800,
    'data/empty.json': 0,
    'LICENSE': 50,
};

await rm(root, { recursive: true, force: true });

for (const [name, size] of Object.entries(files)) {
    const file = path.join(root, name);

    await mkdir(path.dirname(file), { recursive: true });

    await writeFile(file, 'x'.repeat(size));
}

console.log(`Created ${Object.keys(files).length} files in sample/`);
