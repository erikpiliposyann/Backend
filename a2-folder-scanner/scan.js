
import { parseArgs } from 'node:util';
import { DirScanner } from './dir-scanner.js';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const scanner = new DirScanner();

// 1. Parse command-line arguments
const { values, positionals } = parseArgs({
    options: {
        top: {
            type: 'string',
            default: '3'
        },
        out: {
            type: 'string'
        },
        verbose: {
            type: 'boolean',
            short: 'v'
        }
    },
    allowPositionals: true
});

// 2. Get arguments
const root = positionals[0] || '.';
const absoluteRoot = path.resolve(root);
const verbose = values.verbose;

const top = Number(values.top);

// 3. Validate --top
if (!Number.isInteger(top) || top <= 0) {
    console.error('Error: --top must be a positive integer.');
    process.exitCode = 1;
} else {
    // 4. Start event
    scanner.on('start', (root) => {
        console.log(`Scanning ${root} ...`);
    });

    // 5. Folder event
    if (verbose) {
        scanner.on('folder', (folderPath) => {
            console.log(`Folder: ${folderPath}`);
        });

        // 6. File event
        scanner.on('file', (fileInfo) => {
            console.log(
                `File: ${fileInfo.path} | Size: ${fileInfo.size} bytes`
            );
        });
    }

    // 7. Error event
    let hasError = false;

    scanner.on('error', (error) => {
        hasError = true;

        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
            console.error(`Folder not found: ${absoluteRoot}`);
        } else {
            console.error(error.message);
        }

        process.exitCode = 1;
    });

    // 8. Done event
    scanner.on('done', (summary) => {
        console.log('\nScanning completed!');

        console.log(
            `Files: ${summary.files}, folders: ${summary.folders}, total: ${(summary.totalBytes / 1024).toFixed(1)} KB`
        );

        console.log('\nBy extension:');

        const extensions = Object.entries(summary.byExtension);

        extensions.sort((a, b) => b[1].bytes - a[1].bytes);

        for (const [ext, info] of extensions) {
            console.log(`${ext} ${info.count} file(s) ${info.bytes} B`);
        }

        console.log(`\nLargest ${top}:`);

        const largestFiles = summary.largest.slice(0, top);

        largestFiles.forEach((file, index) => {
            console.log(`${index + 1}. ${file.path} (${file.size} B)`);
        });
    });

    // 9. Start scanning
    const summary = await scanner.scan(absoluteRoot);

    // 10. Save report
    if (summary && !hasError && values.out) {
        const report = {
            ...summary,
            largest: summary.largest.slice(0, top)
        };

        await writeFile(
            values.out,
            JSON.stringify(report, null, 2)
        );

        console.log(`Report saved to ${values.out}`);
    }
}