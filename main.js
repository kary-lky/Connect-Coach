#!/usr/bin/env node
// Main entry point for Replit deployment
// This script handles the deployment process properly

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Set production environment
process.env.NODE_ENV = 'production';

console.log('Starting deployment for Replit...');

// Ensure dist directory exists
const distPath = join(__dirname, 'dist');
if (!existsSync(distPath)) {
  mkdirSync(distPath, { recursive: true });
}

// Check if backend is already built
const backendBuilt = existsSync(join(__dirname, 'dist', 'index.js'));

if (!backendBuilt) {
  console.log('Building backend...');
  
  const build = spawn('npx', [
    'esbuild',
    'server/index.ts',
    '--platform=node',
    '--packages=external',
    '--bundle',
    '--format=esm',
    '--outdir=dist',
    '--minify'
  ], {
    stdio: 'inherit',
    cwd: __dirname
  });

  build.on('close', (code) => {
    if (code === 0) {
      console.log('Backend build successful, starting server...');
      startServer();
    } else {
      console.error('Backend build failed');
      process.exit(1);
    }
  });
} else {
  console.log('Backend already built, starting server...');
  startServer();
}

function startServer() {
  console.log('Starting production server...');
  
  // For deployment, Replit will provide the PORT, for local testing use a different port
  const port = process.env.PORT || (process.env.NODE_ENV === 'production' ? 5000 : 5001);
  
  const server = spawn('node', ['dist/index.js'], {
    stdio: 'inherit',
    cwd: __dirname,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: port
    }
  });

  server.on('error', (err) => {
    console.error('Server failed to start:', err);
    console.error('This may indicate a port conflict or missing dependencies');
    process.exit(1);
  });

  server.on('close', (code) => {
    if (code !== 0) {
      console.error(`Server process exited with code ${code}`);
      process.exit(code);
    }
  });

  // Handle graceful shutdown
  process.on('SIGTERM', () => {
    console.log('Received SIGTERM, shutting down gracefully...');
    server.kill('SIGTERM');
  });

  process.on('SIGINT', () => {
    console.log('Received SIGINT, shutting down gracefully...');
    server.kill('SIGINT');
  });
}