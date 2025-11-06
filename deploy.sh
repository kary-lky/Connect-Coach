#!/bin/bash
# Deployment script for Replit

echo "Starting deployment process..."

# Set production environment
export NODE_ENV=production

# Build backend (fast)
echo "Building backend..."
npx esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist --minify

if [ $? -eq 0 ]; then
    echo "Backend build successful"
else
    echo "Backend build failed"
    exit 1
fi

# Try to build frontend with timeout
echo "Building frontend..."
timeout 300 npx vite build

if [ $? -eq 0 ]; then
    echo "Frontend build successful"
    echo "Starting production server..."
    exec node dist/index.js
else
    echo "Frontend build failed or timed out"
    echo "Starting with development frontend..."
    exec node dist/index.js
fi