import { EventEmitter } from 'node:events';

export class ChatRoom extends EventEmitter {
    constructor() {
        super();

        this.users = new Map();
        this.messagesSent = 0;
    }

    join(socket, nickname) {
        this.users.set(socket, {
            nickname,
            room: 'general'
        });

        this.emit('join', {
            socket,
            nickname,
            online: this.users.size
        });
    }

    leave(socket) {
        const user = this.users.get(socket);

        if (!user) return false;

        this.users.delete(socket);

        this.emit('leave', {
            socket,
            nickname: user.nickname,
            room: user.room,
            online: this.users.size
        });

        return true;
    }

    rename(socket, newNickname) {
        const user = this.users.get(socket);

        if (!user) return false;

        const oldNickname = user.nickname;
        user.nickname = newNickname;

        this.emit('rename', {
            socket,
            oldNickname,
            newNickname,
            room: user.room
        });

        return true;
    }

    say(socket, message) {
        const user = this.users.get(socket);

        if (!user) return false;

        this.messagesSent++;

        const chatMessage = {
            nickname: user.nickname,
            message,
            room: user.room,
            timestamp: new Date().toISOString()
        };

        this.emit('message', chatMessage);
        this.broadcast(socket, message);

        return chatMessage;
    }

    whisper(senderSocket, recipientName, message) {
        const sender = this.users.get(senderSocket);

        if (!sender) return false;

        const recipient = [...this.users.entries()].find(
            ([, user]) =>
                user.nickname.toLowerCase() === recipientName.toLowerCase()
        );

        if (!recipient) return false;

        const [recipientSocket, recipientUser] = recipient;

        this.messagesSent++;

        const privateMessage = {
            sender: sender.nickname,
            recipient: recipientUser.nickname,
            message
        };

        this.emit('private', privateMessage);

        senderSocket.write(
            `(private) to ${recipientUser.nickname}: ${message}\n`
        );

        recipientSocket.write(
            `(private) ${sender.nickname}: ${message}\n`
        );

        return true;
    }

    broadcast(senderSocket, message) {
        const sender = this.users.get(senderSocket);

        if (!sender) return;

        this.users.forEach((user, clientSocket) => {
            if (
                clientSocket !== senderSocket &&
                user.room === sender.room
            ) {
                clientSocket.write(
                    `${sender.nickname}: ${message}\n`
                );
            }
        });
    }

    names(room = null) {
        return [...this.users.values()]
            .filter(user => !room || user.room === room)
            .map(user => user.nickname);
    }

    joinRoom(socket, roomName) {
        const user = this.users.get(socket);

        if (!user) return false;

        const oldRoom = user.room;
        user.room = roomName;

        this.emit('roomChanged', {
            socket,
            nickname: user.nickname,
            oldRoom,
            newRoom: roomName
        });

        return true;
    }

    rooms() {
        const roomCounts = new Map();

        for (const user of this.users.values()) {
            roomCounts.set(
                user.room,
                (roomCounts.get(user.room) || 0) + 1
            );
        }

        return [...roomCounts.entries()].map(
            ([name, count]) => `${name} (${count})`
        );
    }

    getUser(socket) {
        return this.users.get(socket);
    }

    broadcastAll(message) {
        this.users.forEach((user, socket) => {
            socket.write(`${message}\n`);
        });
    }
}
