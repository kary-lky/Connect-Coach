#!/usr/bin/env node
// Main deployment entry point for Replit production deployment
// This script ensures the application works correctly in Replit's deployment environment

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Set production environment variables
process.env.NODE_ENV = 'production';

console.log('🚀 Starting Replit deployment...');

// Function to build the backend
async function buildBackend() {
  console.log('📦 Building backend...');
  
  // Ensure dist directory exists
  const distPath = join(__dirname, 'dist');
  if (!existsSync(distPath)) {
    mkdirSync(distPath, { recursive: true });
  }
  
  return new Promise((resolve, reject) => {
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
        console.log('✅ Backend build successful');
        resolve();
      } else {
        console.error('❌ Backend build failed');
        reject(new Error(`Backend build failed with code ${code}`));
      }
    });

    build.on('error', (err) => {
      console.error('❌ Backend build error:', err);
      reject(err);
    });
  });
}

// Function to start the server
function startServer() {
  console.log('🌟 Starting production server...');
  
  const port = process.env.PORT || 5000;
  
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
    console.error('❌ Server failed to start:', err);
    process.exit(1);
  });

  server.on('close', (code) => {
    console.log(`Server process exited with code ${code}`);
    process.exit(code);
  });

  // Handle graceful shutdown
  process.on('SIGTERM', () => {
    console.log('🛑 Received SIGTERM, shutting down gracefully...');
    server.kill('SIGTERM');
  });

  process.on('SIGINT', () => {
    console.log('🛑 Received SIGINT, shutting down gracefully...');
    server.kill('SIGINT');
  });
}

// Main deployment process
async function main() {
  try {
    await buildBackend();
    startServer();
  } catch (error) {
    console.error('❌ Deployment failed:', error);
    process.exit(1);
  }
}

main();