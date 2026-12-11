
import net from 'node:net';
import { parseArgs, styleText } from 'node:util';

const { values } = parseArgs({
    options: {
        host: {
            type: 'string',
            default: 'localhost'
        },
        port: {
            type: 'string',
            default: '4000'
        }
    }
});

const HOST = values.host;
const PORT = Number(values.port);

if (
    !Number.isInteger(PORT) ||
    PORT < 1 ||
    PORT > 65535
) {
    console.error('Invalid port number.');
    process.exit(1);
}

const socket = net.createConnection({
    host: HOST,
    port: PORT
});

let nickname = '';

socket.setEncoding('utf-8');

socket.on('connect', () => {
    console.log(
        `Connected to ${HOST}:${PORT}`
    );

    process.stdin.pipe(socket);
});

socket.on('data', data => {
    const lines = data.split('\n');

    for (const line of lines) {
        if (!line) continue;

        const welcomeMatch = line.match(
            /^Welcome, ([a-zA-Z0-9_]+)!/
        );

        if (welcomeMatch) {
            nickname = welcomeMatch[1];
        }

        if (line.startsWith('(private)')) {
            console.log(styleText('magenta', line));
        } else if (
            nickname &&
            line.startsWith(`${nickname}:`)
        ) {
            console.log(styleText('green', line));
        } else if (
            line.startsWith('*') ||
            line.startsWith('---') ||
            line.startsWith('Welcome') ||
            line.startsWith('Invalid') ||
            line.startsWith('Online') ||
            line.startsWith('Rooms:')
        ) {
            console.log(styleText('yellow', line));
        } else {
            console.log(line);
        }
    }
});

socket.on('error', error => {
    if (error.code === 'ECONNREFUSED') {
        console.error(
            `Cannot connect to ${HOST}:${PORT}. Is the server running?`
        );

        process.exitCode = 1;
        return;
    }

    console.error('Client error:', error.message);
    process.exitCode = 1;
});

socket.on('end', () => {
    console.log('Disconnected from server.');
});

socket.on('close', () => {
    process.stdin.unpipe(socket);
    process.exit(process.exitCode || 0);
});
