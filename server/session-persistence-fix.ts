import { Express, Request, Response, NextFunction } from "express";
import { User } from "@shared/schema";

// Session persistence middleware for production deployment
export function setupSessionPersistence(app: Express) {
  console.log("Setting up session persistence middleware...");
  
  // Add session debugging middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    // Log session details for debugging
    if (req.path.startsWith('/api/') && req.path !== '/api/user') {
      console.log(`[SESSION] ${req.method} ${req.path}:`, {
        sessionID: req.sessionID?.substring(0, 8) + '...',
        authenticated: req.isAuthenticated(),
        hasUser: !!req.user,
        hasSession: !!req.session,
        cookiePresent: req.headers.cookie?.includes('coaching.sid') || false
      });
    }
    
    next();
  });
  
  // Session recovery middleware
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    // If session exists but user is not authenticated, try to recover
    if (req.session && !req.isAuthenticated() && req.sessionID) {
      console.log("Attempting session recovery for:", req.sessionID.substring(0, 8) + '...');
      
      try {
        // Force passport to re-check the session
        const { storage } = await import("./storage");
        
        // Check if session exists in store
        storage.sessionStore.get(req.sessionID, (err: any, session: any) => {
          if (!err && session && session.passport && session.passport.user) {
            console.log("Session found in store, re-authenticating user:", session.passport.user);
            
            // Manually set the session data
            req.session.passport = session.passport;
            req.session.save((saveErr) => {
              if (saveErr) {
                console.error("Error saving recovered session:", saveErr);
              } else {
                console.log("Session recovery successful");
              }
              next();
            });
          } else {
            console.log("No valid session found in store");
            next();
          }
        });
      } catch (error) {
        console.error("Error in session recovery:", error);
        next();
      }
    } else {
      next();
    }
  });
  
  // Force session save for authenticated users
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.isAuthenticated() && req.session) {
      // Touch session to prevent expiration
      req.session.touch();
      
      // Force save session periodically
      const now = Date.now();
      const lastSave = (req.session as any).lastSave || 0;
      
      if (now - lastSave > 60000) { // Save every minute
        (req.session as any).lastSave = now;
        req.session.save((err) => {
          if (err) {
            console.error("Error force-saving session:", err);
          }
        });
      }
    }
    
    next();
  });
  
  console.log("Session persistence middleware setup complete");
}

// Enhanced user authentication check with session recovery
export function enhancedUserCheck(req: Request, res: Response, next: NextFunction) {
  console.log("Enhanced user check - Session state:", {
    sessionID: req.sessionID?.substring(0, 8) + '...',
    authenticated: req.isAuthenticated(),
    hasUser: !!req.user,
    hasSession: !!req.session
  });
  
  if (!req.isAuthenticated()) {
    console.log("User not authenticated, returning 401");
    return res.status(401).json({ message: "Not authenticated" });
  }
  
  if (!req.user || !req.user.id) {
    console.log("Invalid user data in session");
    return res.status(401).json({ message: "Invalid session data" });
  }
  
  // Add user info to response headers for debugging
  res.setHeader('X-User-ID', req.user.id.toString());
  res.setHeader('X-User-Role', req.user.role);
  
  next();
}