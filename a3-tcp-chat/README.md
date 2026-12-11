# TCP Chat Application

A simple chat application built with Node.js using TCP connections. Multiple users can connect to the server, choose a nickname and communicate with each other.

## Features

- Connect multiple clients to one server
- Send public and private messages
- Choose and change nicknames
- See who is online
- Check server statistics
- Save chat messages to a history file
- Join different chat rooms
- Limit the number of messages sent in a short time
- Disconnect inactive users
- Handle server shutdown safely

## How to Run

First, install the project dependencies and create your `.env` file:

```bash
npm install
cp .env.example .env
```

Start the server:

```bash
node --env-file=.env chat-server.js
```

You can also use:

```bash
npm start
```

Open another terminal and start a client:

```bash
node chat-client.js
```

To connect using a custom host or port:

```bash
node chat-client.js --host localhost --port 4000
```

You can open multiple terminals to connect more users to the same server.

## Available Commands

| Command | Description |
|---|---|
| `/help` | Shows all available commands |
| `/list` | Shows online users |
| `/msg <name> <text>` | Sends a private message |
| `/nick <name>` | Changes your nickname |
| `/stats` | Shows server information |
| `/quit` | Leaves the chat |
| `/join <room>` | Joins a chat room |
| `/rooms` | Shows available rooms |
| `/history <N>` | Shows the last N messages |

## Requirements

- Node.js
- npm