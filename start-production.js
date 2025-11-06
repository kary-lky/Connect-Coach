#!/usr/bin/env node
// Production startup script for Replit deployment
import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('Starting production deployment...');

// Check if we have built files
const distExists = existsSync(join(__dirname, 'dist'));
const distIndexExists = existsSync(join(__dirname, 'dist', 'index.js'));

if (!distExists || !distIndexExists) {
  console.log('No built files found, building application...');
  
  // Run build process
  const build = spawn('npm', ['run', 'build'], {
    stdio: 'inherit',
    cwd: __dirname
  });
  
  build.on('close', (code) => {
    if (code === 0) {
      console.log('Build completed successfully, starting server...');
      startServer();
    } else {
      console.error('Build failed with code:', code);
      console.log('Falling back to development mode...');
      startDev();
    }
  });
  
  // Set a timeout for build process
  setTimeout(() => {
    console.log('Build taking too long, falling back to development mode...');
    build.kill();
    startDev();
  }, 300000); // 5 minutes timeout
} else {
  console.log('Built files found, starting production server...');
  startServer();
}

function startServer() {
  console.log('Starting production server...');
  const server = spawn('node', ['dist/index.js'], {
    stdio: 'inherit',
    cwd: __dirname,
    env: { ...process.env, NODE_ENV: 'production' }
  });
  
  server.on('error', (err) => {
    console.error('Production server failed to start:', err);
    console.log('Falling back to development mode...');
    startDev();
  });
}

function startDev() {
  console.log('Starting development server...');
  const dev = spawn('npm', ['run', 'dev'], {
    stdio: 'inherit',
    cwd: __dirname
  });
  
  dev.on('error', (err) => {
    console.error('Failed to start development server:', err);
    process.exit(1);
  });
}