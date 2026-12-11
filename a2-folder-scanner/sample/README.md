# Folder Scanner with EventEmitter

A simple command-line tool built with Node.js 26. It scans a folder and its subfolders and shows useful information about the files inside.

## What it does

- Scans folders and all their subfolders.
- Counts the total number of files and folders.
- Calculates the total size of all files.
- Groups files by their extensions.
- Shows which file types take up the most space.
- Lists the largest files.
- Can show each file and folder while scanning.
- Can save the results to a JSON file.
- Handles errors when a folder cannot be found.

## Requirements

- Node.js 26 or later.

## Getting started

First, install the project dependencies and create the sample folder:

```bash
npm install
npm run seed
```

## How to use it

To scan a folder, run:

```bash
node scan.js <folder>
```

If you don't provide a folder name, the tool scans the current directory.

## Available options

| Option | What it does | Default |
|---|---|---|
| `--top N` | Shows the N largest files. | 3 |
| `--out FILE` | Saves the scan results to a JSON file. | None |
| `--verbose`, `-v` | Shows every folder and file during scanning. | Off |

## Examples

Scan the sample folder:

```bash
node scan.js sample
```

Show the 5 largest files:

```bash
node scan.js sample --top 5
```

Show all folders and files while scanning:

```bash
node scan.js sample --verbose
```

The short version works too:

```bash
node scan.js sample -v
```

Save the results to a JSON file:

```bash
node scan.js sample --out report.json
```

Combine multiple options:

```bash
node scan.js sample --top 5 --out report.json
```

## Built-in Node.js modules

This project uses Node.js built-in modules, so no external packages are needed for the scanner itself.

- `node:events` – Used to create and handle events with EventEmitter.
- `node:fs/promises` – Used to read folders and get file information asynchronously.
- `node:path` – Used to work with file and folder paths.
- `node:util` – Used to read command-line arguments.
- `node:process` – Used to handle the process exit code.

## Project structure

```text
a2-folder-scanner/
├── dir-scanner.js
├── scan.js
├── seed.js
├── package.json
├── README.md
└── sample/
```

## How it works

The project has two main parts.

`dir-scanner.js` contains the `DirScanner` class. It handles the actual scanning and emits events whenever it starts, finds a folder or file, finishes scanning, or encounters an error.

`scan.js` listens to these events and handles the command-line options. It prints the results in the terminal and saves them to a JSON file when requested.

The scanner class does not print anything directly. All terminal output is handled by `scan.js`.

## License

This project was created for educational purposes.