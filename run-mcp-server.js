#!/usr/bin/env node

/**
 * CLI wrapper for Ask-Me MCP Server
 * This script is used when the package is installed globally
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Path to the actual server file
const serverPath = join(__dirname, 'dist', 'askme-server', 'main.js');

// Pass all arguments to the server
const args = process.argv.slice(2);

// Spawn the server process
const server = spawn('node', [serverPath, ...args], {
  stdio: 'inherit',
  shell: false
});

// Forward signals
process.on('SIGINT', () => server.kill('SIGINT'));
process.on('SIGTERM', () => server.kill('SIGTERM'));

// Exit with the same code as the server
server.on('exit', (code) => {
  process.exit(code || 0);
});