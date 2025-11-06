#!/usr/bin/env node
// Main deployment entry point for Replit
// This script ensures the application starts correctly in production

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Set production environment
process.env.NODE_ENV = 'production';

console.log('🚀 Starting deployment process...');

// Ensure dist directory exists
const distPath = join(__dirname, 'dist');
if (!existsSync(distPath)) {
  mkdirSync(distPath, { recursive: true });
  console.log('📁 Created dist directory');
}

// Build backend (fast and reliable)
console.log('📦 Building backend...');
const buildBackend = spawn('npx', [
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

buildBackend.on('close', (code) => {
  if (code === 0) {
    console.log('✅ Backend build successful');
    
    // Start the server immediately
    console.log('🌟 Starting production server...');
    
    const serverProcess = spawn('node', ['dist/index.js'], {
      stdio: 'inherit',
      cwd: __dirname,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: process.env.PORT || 5000
      }
    });

    serverProcess.on('error', (err) => {
      console.error('❌ Server failed to start:', err);
      process.exit(1);
    });

    // Handle graceful shutdown
    process.on('SIGTERM', () => {
      console.log('🛑 Received SIGTERM, shutting down gracefully...');
      serverProcess.kill('SIGTERM');
    });

    process.on('SIGINT', () => {
      console.log('🛑 Received SIGINT, shutting down gracefully...');
      serverProcess.kill('SIGINT');
    });
  } else {
    console.error('❌ Backend build failed with code:', code);
    process.exit(1);
  }
});

buildBackend.on('error', (err) => {
  console.error('❌ Backend build process failed:', err);
  process.exit(1);
});