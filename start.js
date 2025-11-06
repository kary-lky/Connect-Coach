#!/usr/bin/env node
// Final deployment entry point for Replit
// This is the main entry point that should be used for deployment

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Set production environment
process.env.NODE_ENV = 'production';

console.log('🚀 Starting Coaching Platform...');

// Main deployment function
async function startApplication() {
  try {
    // Step 1: Ensure dist directory exists
    const distPath = join(__dirname, 'dist');
    if (!existsSync(distPath)) {
      mkdirSync(distPath, { recursive: true });
      console.log('📁 Created dist directory');
    }

    // Step 2: Build backend if not already built
    const backendPath = join(__dirname, 'dist', 'index.js');
    if (!existsSync(backendPath)) {
      console.log('📦 Building backend...');
      await buildBackend();
    } else {
      console.log('📦 Backend already built');
    }

    // Step 3: Start the server
    console.log('🌟 Starting server...');
    startServer();

  } catch (error) {
    console.error('❌ Application startup failed:', error);
    process.exit(1);
  }
}

// Backend build function
function buildBackend() {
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
        reject(new Error(`Build failed with code ${code}`));
      }
    });

    build.on('error', (err) => {
      console.error('❌ Build error:', err);
      reject(err);
    });
  });
}

// Server start function
function startServer() {
  const port = process.env.PORT || 5000;
  
  console.log(`Starting server on port ${port}...`);
  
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
    console.error('❌ Server error:', err);
    process.exit(1);
  });

  server.on('close', (code) => {
    console.log(`Server process exited with code ${code}`);
    if (code !== 0) {
      process.exit(code);
    }
  });

  // Graceful shutdown
  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.kill(signal);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

// Start the application
startApplication();