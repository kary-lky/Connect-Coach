#!/usr/bin/env node
// Production start script for Replit deployment
import express from 'express';
import { registerRoutes } from './server/routes';
import { setupAuth } from './server/auth';
import { serveStatic, setupVite } from './server/vite';
import { storage } from './server/storage';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const port = process.env.PORT || 5000;

// Set production environment
process.env.NODE_ENV = 'production';

// Initialize express app
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Setup authentication
setupAuth(app);

// Check if we have built frontend assets
const distPublicPath = join(__dirname, 'dist', 'public');
const hasBuildAssets = existsSync(distPublicPath);

console.log('Starting production server...');
console.log(`Built assets available: ${hasBuildAssets}`);

// Setup server
const server = app.listen(port, '0.0.0.0', async () => {
  console.log(`Server running on port ${port}`);
  
  // Register API routes
  await registerRoutes(app);
  
  // Serve frontend
  if (hasBuildAssets) {
    console.log('Serving built frontend assets from dist/public');
    serveStatic(app);
  } else {
    console.log('No built assets found, using development Vite server');
    await setupVite(app, server);
  }
  
  console.log(`Application ready at http://0.0.0.0:${port}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});