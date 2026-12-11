# System Info CLI

This is my first assignment about Node.js built-in modules. I created a simple command-line tool that shows information about my computer and the current Node.js process.

## What it does

- Shows operating system information.
- Displays CPU model and number of available CPU cores.
- Shows free and total RAM.
- Displays computer uptime.
- Shows Node.js version, V8 version and process ID.
- Displays memory usage of the current process.
- Can print the information in JSON format.
- Can save the report as a JSON file.

## How to run

First, make sure you are inside the project folder.

```bash
node sysinfo.js
```

To see the information in JSON format:

```bash
node sysinfo.js --json
```

To save the report:

```bash
node sysinfo.js --save
```

To see all available options:

```bash
node sysinfo.js --help
```

## Available options

- `--json` or `-j` – prints the information as JSON.
- `--save` or `-s` – saves the report inside the reports folder.
- `--help` or `-h` – shows the usage instructions.

## What was the hardest?

The hardest part for me was understanding which information comes from which built-in module and how to organize everything in one report. I also had to understand how `parseArgs` works and how to save a JSON file using `fs/promises`. While doing this assignment, I got more familiar with Node.js built-in modules and how to use them in a real project.