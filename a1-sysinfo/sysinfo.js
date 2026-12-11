
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { writeFile, mkdir } from 'node:fs/promises';

// 1. Parse command-line arguments
function parseArguments() {
    try {
        const { values } = parseArgs({
            options: {
                json: {
                    type: 'boolean',
                    short: 'j'
                },
                save: {
                    type: 'boolean',
                    short: 's'
                },
                help: {
                    type: 'boolean',
                    short: 'h'
                }
            }
        });

        return values;
    } catch (error) {
        console.error(error.message);
        console.error('Run "node sysinfo.js --help" for usage.');
        process.exitCode = 1;
        return null;
    }
}

// 2. Get system information
function getSystemInfo() {
    return {
        os: os.type(),
        release: os.release(),
        platform: os.platform(),
        architecture: os.arch(),
        cpu: os.cpus()[0]?.model,
        parallelism: os.availableParallelism(),
        freeMemory: Math.round(os.freemem() / 1024 / 1024),
        totalMemory: Math.round(os.totalmem() / 1024 / 1024),
        uptime: Number((os.uptime() / 3600).toFixed(1))
    };
}

// 3. Get process information
function getProcessInfo() {
    const memory = process.memoryUsage();

    return {
        nodeVersion: process.version,
        v8Version: process.versions.v8,
        pid: process.pid,
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        rss: Math.round(memory.rss / 1024 / 1024)
    };
}

// 4. Create report
function createReport() {
    return {
        createdAt: new Date().toISOString(),
        system: getSystemInfo(),
        process: getProcessInfo()
    };
}

// 5. Print report
function printReport(report, json) {
    if (json) {
        console.log(JSON.stringify(report, null, 2));
        return;
    }

    console.log('=== System ===');
    console.log(`OS: ${report.system.os} ${report.system.release} (${report.system.platform}, ${report.system.architecture})`);
    console.log(`CPU: ${report.system.cpu} x ${report.system.parallelism}`);
    console.log(`Memory: ${report.system.freeMemory} MB free of ${report.system.totalMemory} MB`);
    console.log(`Uptime: ${report.system.uptime} h`);

    console.log('=== Process ===');
    console.log(`Node: ${report.process.nodeVersion} (V8 ${report.process.v8Version})`);
    console.log(`PID: ${report.process.pid}`);
    console.log(`Memory: heap ${report.process.heapUsed} MB, rss ${report.process.rss} MB`);
}

// 6. Save report
async function saveReport(report) {
    const reportsDir = path.join(import.meta.dirname, 'reports');

    await mkdir(reportsDir, { recursive: true });

    const timestamp = Date.now();

    const fileName = `report-${timestamp}.json`;

    const filePath = path.join(reportsDir, fileName);

    const json = JSON.stringify(report, null, 2);

    await writeFile(filePath, json);

    console.log(`Saved: reports/${fileName}`);
}

// 7. Main function 
async function main() {
    const values = parseArguments();

    if (!values) {
        return;
    }

    if (values.help) {
        console.log('Usage: node sysinfo.js [--json] [--save] [--help]');
        return;
    }

    const report = createReport();

    if (values.save) {
        await saveReport(report);
    }

    if (!values.save || values.json) {
        printReport(report, values.json);
    }
}

main().catch(error => {
    console.error('Error:', error.message);
    process.exitCode = 1;
});
