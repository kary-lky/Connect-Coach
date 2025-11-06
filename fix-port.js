// Temporary script to set PORT environment variable and restart the server
process.env.PORT = process.env.PORT || "5000";
console.log("PORT environment variable set to:", process.env.PORT);
console.log("REPLIT_DOMAINS:", process.env.REPLIT_DOMAINS);

// Import and run the main server
import('./server/index.ts');