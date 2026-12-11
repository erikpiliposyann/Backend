
import net from 'node:net';
import os from 'node:os';

import { ChatRoom } from './chat-room.js';
import { History } from './history.js';

const PORT = Number(process.env.PORT) || 4000;

const chatRoom = new ChatRoom();
const history = new History();

const users = chatRoom.users;
const startTime = Date.now();

let shuttingDown = false;

const IDLE_TIMEOUT = 5 * 60 * 1000;

const rateLimits = new Map();

function safeWrite(socket, message) {
    if (!socket.destroyed && socket.writable) {
        socket.write(message);
    }
}

function validateNickname(nickname, socket) {
    if (!/^[a-zA-Z0-9_]{2,16}$/.test(nickname)) {
        safeWrite(
            socket,
            'Invalid nickname: 2-16 characters, letters, digits or _. Try again:\n'
        );

        return false;
    }

    const exists = [...users.entries()].some(
        ([clientSocket, user]) =>
            clientSocket !== socket &&
            user.nickname.toLowerCase() === nickname.toLowerCase()
    );

    if (exists) {
        safeWrite(
            socket,
            `Invalid nickname: "${nickname}" is already taken. Try again:\n`
        );

        return false;
    }

    return true;
}

function checkRateLimit(socket) {
    const now = Date.now();

    const timestamps = rateLimits.get(socket) || [];

    const recentMessages = timestamps.filter(
        timestamp => now - timestamp < 5000
    );

    if (recentMessages.length >= 5) {
        safeWrite(socket, 'Slow down!\n');

        rateLimits.set(socket, recentMessages);

        return false;
    }

    recentMessages.push(now);

    rateLimits.set(socket, recentMessages);

    return true;
}

function showHelp(socket) {
    safeWrite(socket, `
Available commands:
/help                 Show available commands
/list                 List online users
/msg <name> <text>    Send private message
/nick <name>          Change nickname
/stats                Show server statistics
/join <room>          Join a room
/rooms                List available rooms
/history <N>          Show last N messages
/quit                 Leave the chat

`);
}

// ChatRoom events

chatRoom.on('join', ({ socket, nickname, online }) => {
    console.log(`[join] ${nickname} (${online} online)`);

    users.forEach((user, clientSocket) => {
        if (clientSocket !== socket && user.room === 'general') {
            safeWrite(
                clientSocket,
                `* ${nickname} joined the chat\n`
            );
        }
    });
});

chatRoom.on('leave', ({ nickname, online, room }) => {
    console.log(`[leave] ${nickname} (${online} online)`);

    users.forEach((user, clientSocket) => {
        if (user.room === room) {
            safeWrite(
                clientSocket,
                `* ${nickname} left the chat\n`
            );
        }
    });
});

chatRoom.on('rename', ({ socket, oldNickname, newNickname, room }) => {
    console.log(`[rename] ${oldNickname} -> ${newNickname}`);

    users.forEach((user, clientSocket) => {
        if (
            clientSocket !== socket &&
            user.room === room
        ) {
            safeWrite(
                clientSocket,
                `* ${oldNickname} is now known as ${newNickname}\n`
            );
        }
    });
});

chatRoom.on('message', message => {
    console.log(
        `[message] ${message.nickname}: ${message.message}`
    );

    history.append(message).catch(error => {
        console.error('History write error:', error.message);
    });
});

chatRoom.on('private', message => {
    console.log(
        `[private] ${message.sender} -> ${message.recipient}`
    );
});

chatRoom.on('roomChanged', ({ nickname, oldRoom, newRoom, socket }) => {
    console.log(
        `[room] ${nickname}: ${oldRoom} -> ${newRoom}`
    );

    users.forEach((user, clientSocket) => {
        if (user.room === oldRoom) {
            safeWrite(
                clientSocket,
                `* ${nickname} left room ${oldRoom}\n`
            );
        }

        if (
            clientSocket !== socket &&
            user.room === newRoom
        ) {
            safeWrite(
                clientSocket,
                `* ${nickname} joined room ${newRoom}\n`
            );
        }
    });

    safeWrite(socket, `You joined room ${newRoom}\n`);
});

// TCP server

const server = net.createServer(socket => {
    if (shuttingDown) {
        socket.end('* Server is shutting down.\n');
        return;
    }

    console.log('New connection:', socket.remoteAddress);

    socket.setEncoding('utf-8');
    socket.setTimeout(IDLE_TIMEOUT);

    socket.write(
        'Welcome to the chat! Choose a nickname:\n'
    );

    let buffer = '';
    let authenticated = false;
    let nickname = '';

    let lineQueue = Promise.resolve();

    socket.on('data', data => {
        buffer += data;

        const lines = buffer.split('\n');

        buffer = lines.pop();

        for (const rawLine of lines) {
            const line = rawLine.replace(/\r$/, '').trim();

            if (!line) {
                continue;
            }

            lineQueue = lineQueue
                .then(() => handleLine(line))
                .catch(error => {
                    console.error('Client error:', error);
                    socket.destroy();
                });
        }
    });

    async function handleLine(line) {
        if (socket.destroyed) {
            return;
        }

        // Nickname selection

        if (!authenticated) {
            if (!validateNickname(line, socket)) {
                return;
            }

            nickname = line;
            authenticated = true;

            chatRoom.join(socket, nickname);

            const online = users.size;

            safeWrite(
                socket,
                `Welcome, ${nickname}! ${online} user(s) online. Type /help for commands.\n`
            );

            try {
                const messages = await history.getLastMessages(10);

                if (messages.length > 0 && !socket.destroyed) {
                    safeWrite(
                        socket,
                        `--- last ${messages.length} message(s) ---\n` +
                        messages.join('\n') +
                        '\n---\n'
                    );
                }
            } catch (error) {
                console.error('History read error:', error.message);
            }

            return;
        }

        // Commands

        if (line.startsWith('/')) {
            await handleCommand(line);
        }

        // Public message

        else {
            if (!checkRateLimit(socket)) {
                return;
            }

            chatRoom.say(socket, line);
        }
    }

    async function handleCommand(command) {
        const [action, ...args] = command.split(/\s+/);

        if (action === '/help') {
            showHelp(socket);
        }

        else if (action === '/list') {
            const names = chatRoom.names();

            safeWrite(
                socket,
                `Online (${names.length}): ${names.join(', ')}\n`
            );
        }

        else if (action === '/msg') {
            const text = command.slice(5).trim();
            const separator = text.indexOf(' ');

            if (separator === -1) {
                safeWrite(socket, 'Usage: /msg <name> <text>\n');
            } else {
                const recipient = text.slice(0, separator);
                const message = text.slice(separator + 1).trim();

                if (!message) {
                    safeWrite(socket, 'Usage: /msg <name> <text>\n');
                }

                else if (checkRateLimit(socket)) {
                    const result = chatRoom.whisper(
                        socket,
                        recipient,
                        message
                    );

                    if (!result) {
                        safeWrite(
                            socket,
                            `No user named ${recipient}\n`
                        );
                    }
                }
            }
        }

        else if (action === '/nick') {
            const newNickname = command.slice(5).trim();

            if (newNickname.toLowerCase() === nickname.toLowerCase()) {
                safeWrite(socket, 'You already have this nickname.\n');
            }

            else if (validateNickname(newNickname, socket)) {
                const oldNickname = nickname;

                chatRoom.rename(socket, newNickname);

                nickname = newNickname;

                safeWrite(socket, `You are now ${newNickname}\n`);
            }
        }

        else if (action === '/stats') {
            const uptime = Math.floor(
                (Date.now() - startTime) / 1000
            );

            const heap = (
                process.memoryUsage().heapUsed / 1024 / 1024
            ).toFixed(2);

            const freeMemory = (
                os.freemem() / 1024 / 1024
            ).toFixed(2);

            safeWrite(socket, `
Server statistics:
Uptime: ${uptime} seconds
Users online: ${users.size}
Messages sent: ${chatRoom.messagesSent}
Heap memory: ${heap} MB
Operating system: ${os.type()}
Free RAM: ${freeMemory} MB

`);
        }

        else if (action === '/quit') {
            safeWrite(socket, 'Bye!\n');
            socket.end();
        }

        else if (action === '/join') {
            const roomName = args[0];

            if (!roomName || !/^[a-zA-Z0-9_]{1,16}$/.test(roomName)) {
                safeWrite(
                    socket,
                    'Usage: /join <room> (1-16 letters, digits or _)\n'
                );
            }

            else if (users.get(socket).room === roomName) {
                safeWrite(
                    socket,
                    `You are already in room ${roomName}\n`
                );
            }

            else {
                chatRoom.joinRoom(socket, roomName);
            }
        }

        else if (action === '/rooms') {
            const rooms = chatRoom.rooms();

            safeWrite(
                socket,
                `Rooms: ${rooms.join(', ') || 'No rooms'}\n`
            );
        }

        else if (action === '/history') {
            const amount = Number(args[0]);

            if (
                !Number.isInteger(amount) ||
                amount < 1 ||
                amount > 50
            ) {
                safeWrite(
                    socket,
                    'Usage: /history <N> (1-50)\n'
                );
            }

            else {
                try {
                    const messages =
                        await history.getLastMessages(amount);

                    if (messages.length === 0) {
                        safeWrite(socket, 'No history available.\n');
                    }

                    else {
                        safeWrite(
                            socket,
                            `--- last ${messages.length} message(s) ---\n` +
                            messages.join('\n') +
                            '\n---\n'
                        );
                    }
                } catch (error) {
                    console.error('History read error:', error.message);
                    safeWrite(socket, 'Could not read history.\n');
                }
            }
        }

        else {
            safeWrite(
                socket,
                `Unknown command ${action}. Type /help\n`
            );
        }
    }

    // Idle timeout

    socket.on('timeout', () => {
        safeWrite(socket, '* Disconnected due to inactivity.\n');
        socket.end();
    });

    // Client disconnected

    socket.on('close', () => {
        if (authenticated) {
            chatRoom.leave(socket);
        }

        rateLimits.delete(socket);

        console.log(
            'Client disconnected:',
            nickname || 'unknown'
        );
    });

    socket.on('error', error => {
        console.error('Socket error:', error.message);
    });
});

// Server error handling

server.on('error', error => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use`);
        process.exitCode = 1;
    }

    else {
        console.error('Server error:', error);
        process.exitCode = 1;
    }
});

server.listen(PORT, () => {
    console.log(`Chat server listening on port ${PORT}`);
});

// Graceful shutdown

function shutdown() {
    if (shuttingDown) {
        return;
    }

    shuttingDown = true;

    console.log('\nServer shutting down...');

    chatRoom.broadcastAll(
        '* Server is shutting down. Bye!'
    );

    const forceExit = setTimeout(() => {
        console.error('Forced shutdown after timeout.');
        process.exit(0);
    }, 3000);

    forceExit.unref();

    users.forEach((user, socket) => {
        socket.end();
    });

    server.close(async () => {
        try {
            await history.flush();
        } catch (error) {
            console.error('History flush error:', error.message);
        }

        clearTimeout(forceExit);

        console.log('Server stopped.');

        process.exit(0);
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
