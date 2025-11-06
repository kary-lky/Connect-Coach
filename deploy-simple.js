#!/usr/bin/env node
// Simple deployment script for Replit - bypasses dev command restriction

import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

console.log('🚀 Starting simple deployment...');

// Set production environment
process.env.NODE_ENV = 'production';

// Quick backend build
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
  stdio: 'inherit'
});

buildBackend.on('close', (code) => {
  if (code === 0) {
    console.log('✅ Backend build successful');
    console.log('🌟 Starting server...');
    
    // Start server directly
    const serverProcess = spawn('node', ['dist/index.js'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: process.env.PORT || 5000
      }
    });

    serverProcess.on('error', (err) => {
      console.error('❌ Server error:', err);
      process.exit(1);
    });

    // Handle graceful shutdown
    process.on('SIGTERM', () => {
      console.log('🛑 Shutting down...');
      serverProcess.kill('SIGTERM');
    });

    process.on('SIGINT', () => {
      console.log('🛑 Shutting down...');
      serverProcess.kill('SIGINT');
    });
  } else {
    console.error('❌ Backend build failed');
    process.exit(1);
  }
});