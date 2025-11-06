#!/usr/bin/env node
// Optimized Replit deployment script
// This script is designed specifically for Replit's deployment environment

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🚀 Replit deployment started...');

// Set production environment
process.env.NODE_ENV = 'production';

// Build and start function
async function deployApplication() {
  try {
    // Ensure dist directory exists
    const distPath = join(__dirname, 'dist');
    if (!existsSync(distPath)) {
      mkdirSync(distPath, { recursive: true });
      console.log('📁 Created dist directory');
    }

    // Build backend (fast and reliable)
    console.log('📦 Building backend...');
    
    const buildResult = await new Promise((resolve, reject) => {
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
          resolve(true);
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

    // Start the server
    console.log('🌟 Starting server...');
    startProductionServer();

  } catch (error) {
    console.error('❌ Deployment failed:', error);
    process.exit(1);
  }
}

function startProductionServer() {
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
    console.error('❌ Server startup error:', err);
    process.exit(1);
  });

  server.on('close', (code) => {
    console.log(`Server process exited with code ${code}`);
    if (code !== 0) {
      process.exit(code);
    }
  });

  // Graceful shutdown handlers
  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.kill(signal);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  
  // Handle unhandled rejections
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    server.kill('SIGTERM');
    process.exit(1);
  });

  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    server.kill('SIGTERM');
    process.exit(1);
  });
}

// Start deployment
deployApplication();