
import {
    appendFile,
    mkdir,
    readFile
} from 'node:fs/promises';

import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class History {
    constructor() {
        const historyFile =
            process.env.HISTORY_FILE || 'data/history.log';

        this.filePath = path.resolve(__dirname, historyFile);

        this.writeQueue = Promise.resolve();
    }

    append(message) {
        const line =
            `${message.timestamp} ${message.nickname}: ${message.message}\n`;

        const write = this.writeQueue.then(async () => {
            await mkdir(path.dirname(this.filePath), {
                recursive: true
            });

            await appendFile(this.filePath, line, 'utf-8');
        });

        this.writeQueue = write.catch(() => {});

        return write;
    }

    async getLastMessages(limit = 10) {
        await this.writeQueue;

        try {
            const data = await readFile(this.filePath, 'utf-8');

            return data
                .split(/\r?\n/)
                .filter(Boolean)
                .slice(-limit);

        } catch (error) {
            if (error.code === 'ENOENT') {
                return [];
            }

            throw error;
        }
    }

    async flush() {
        await this.writeQueue;
    }
}
