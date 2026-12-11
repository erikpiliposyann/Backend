
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { readdir, stat } from 'node:fs/promises';

export class DirScanner extends EventEmitter {
    async scan(root) {
        const absolutePath = path.resolve(root);

        this.emit('start', absolutePath);

        let filesCount = 0;
        let foldersCount = 0;
        let totalBytes = 0;

        const byExtension = {};
        const largest = [];

        try {
            const entries = await readdir(absolutePath, {
                recursive: true,
                withFileTypes: true
            });

            for (const entry of entries) {
                const fullPath = path.join(entry.parentPath, entry.name);

                const relativePath = path.relative(
                    absolutePath,
                    fullPath
                );

                if (entry.isDirectory()) {
                    foldersCount++;

                    this.emit('folder', relativePath);
                } else if (entry.isFile()) {
                    const info = await stat(fullPath);

                    const ext = path.extname(fullPath).toLowerCase();
                    const key = ext || '(none)';

                    if (!byExtension[key]) {
                        byExtension[key] = {
                            count: 0,
                            bytes: 0
                        };
                    }

                    byExtension[key].count++;
                    byExtension[key].bytes += info.size;

                    filesCount++;
                    totalBytes += info.size;

                    const fileInfo = {
                        path: relativePath,
                        size: info.size,
                        ext
                    };

                    this.emit('file', fileInfo);

                    largest.push({
                        path: relativePath,
                        size: info.size
                    });
                }
            }

            largest.sort((a, b) => b.size - a.size);

            const summary = {
                root: absolutePath,
                files: filesCount,
                folders: foldersCount,
                totalBytes,
                byExtension,
                largest
            };

            this.emit('done', summary);

            return summary;

        } catch (error) {
            this.emit('error', error);

            return null;
        }
    }
}
