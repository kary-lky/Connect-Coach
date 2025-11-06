import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Set PORT to 80 for external access
process.env.PORT = '80';
process.env.NODE_ENV = 'development';

console.log('Starting server with PORT=80 for external access...');
console.log('REPLIT_DEV_DOMAIN:', process.env.REPLIT_DEV_DOMAIN);

// Start the server
const serverPath = join(__dirname, 'server', 'index.ts');
const server = spawn('tsx', [serverPath], {
  stdio: 'inherit',
  env: process.env
});

server.on('close', (code) => {
  console.log(`Server process exited with code ${code}`);
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
});