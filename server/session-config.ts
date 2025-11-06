import session from "express-session";
import { storage } from "./storage";

export function getSessionConfig(): session.SessionOptions {
  const isProduction = process.env.NODE_ENV === "production";
  const sessionSecret = process.env.SESSION_SECRET || 'coaching-platform-dev-secret';
  
  console.log('Configuring session for environment:', process.env.NODE_ENV);
  console.log('Session secret length:', sessionSecret.length);
  
  return {
    secret: sessionSecret,
    resave: true, // Changed to true to ensure session is saved
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      secure: false, // Keep false for Replit compatibility
      sameSite: "lax",
      httpOnly: true,
      path: "/",
      // Remove domain restriction for better compatibility
      domain: undefined
    },
    name: 'coaching.sid',
    // Enable rolling session to refresh expiration
    rolling: true,
    // Force session to save even if not modified
    saveUninitialized: false,
    // Enable proxy trust for deployment environments
    proxy: true, // Always true for deployment environments
    // Add session unset handling
    unset: 'destroy'
  };
}

// Helper function to validate session data
export function validateSessionData(req: any): boolean {
  if (!req.session || !req.sessionID) {
    console.log('No session or session ID found');
    return false;
  }
  
  if (!req.isAuthenticated()) {
    console.log('Session not authenticated');
    return false;
  }
  
  if (!req.user || !req.user.id) {
    console.log('No user data in session');
    return false;
  }
  
  return true;
}