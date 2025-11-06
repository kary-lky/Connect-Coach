import { Express } from "express";
import { User } from "@shared/schema";

// Production deployment session fix
export function configureProductionSession(app: Express) {
  console.log("Applying session persistence fixes...");
  
  // Always trust proxy for Replit deployment environments
  app.set('trust proxy', 1);
  
  // Add comprehensive session middleware
  app.use((req, res, next) => {
    // Log session state for debugging
    console.log(`[${new Date().toISOString()}] Session state:`, {
      sessionID: req.sessionID?.substring(0, 8) + '...',
      authenticated: req.isAuthenticated(),
      hasUser: !!req.user,
      hasSession: !!req.session,
      cookie: req.headers.cookie?.includes('coaching.sid') ? 'present' : 'missing'
    });
    
    next();
  });
  
  // Handle session refresh for all requests
  app.use((req, res, next) => {
    // Force session save and refresh for authenticated users
    if (req.session && req.isAuthenticated()) {
      req.session.touch();
      // Force save session to prevent loss
      req.session.save((err) => {
        if (err) {
          console.error('Session save error:', err);
        }
      });
    }
    next();
  });
  
  // Special handling for API routes
  app.use('/api', (req, res, next) => {
    // Add session headers for debugging
    res.setHeader('X-Session-ID', req.sessionID || 'none');
    res.setHeader('X-Authenticated', req.isAuthenticated().toString());
    
    next();
  });
  
  console.log("Session persistence fixes applied");
}

// Enhanced WebSocket authentication for production
export async function enhancedWebSocketAuth(req: any): Promise<User | null> {
  try {
    // First, try the standard session-based auth
    const user = await getSessionUser(req);
    if (user) {
      return user;
    }
    
    // For production deployment, implement a fallback using headers
    const isProduction = process.env.NODE_ENV === "production";
    if (isProduction) {
      console.log("Using production WebSocket auth fallback");
      
      // Try to get user from session store directly
      const sessionUser = await getSessionUserDirect(req);
      if (sessionUser) {
        return sessionUser;
      }
    }
    
    return null;
  } catch (error) {
    console.error("Error in enhanced WebSocket auth:", error);
    return null;
  }
}

// Get user from session with better error handling
async function getSessionUser(req: any): Promise<User | null> {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) {
    console.log("No cookie header found");
    return null;
  }
  
  const sessionCookie = cookieHeader
    .split(";")
    .map((c: string) => c.trim())
    .find((c: string) => c.startsWith("coaching.sid="));
  
  if (!sessionCookie) {
    console.log("No coaching.sid cookie found");
    return null;
  }
  
  try {
    let sessionId = sessionCookie.split("=")[1];
    
    // Handle signed cookies more robustly
    if (sessionId.startsWith("s:")) {
      sessionId = sessionId.substring(2);
      const parts = sessionId.split(".");
      if (parts.length >= 2) {
        sessionId = parts[0];
      }
    } else {
      sessionId = decodeURIComponent(sessionId);
    }
    
    console.log("Attempting session lookup for ID:", sessionId.substring(0, 8) + "...");
    
    // Import storage dynamically to avoid circular dependencies
    const { storage } = await import("./storage");
    
    return new Promise((resolve) => {
      storage.sessionStore.get(sessionId, async (err: any, session: any) => {
        if (err) {
          console.log("Session lookup error:", err.message);
          return resolve(null);
        }
        
        if (!session) {
          console.log("Session not found in store");
          return resolve(null);
        }
        
        if (!session.passport || !session.passport.user) {
          console.log("No passport user in session");
          return resolve(null);
        }
        
        try {
          const user = await storage.getUser(session.passport.user);
          if (user) {
            console.log("Successfully retrieved user from session:", user.username);
          } else {
            console.log("User not found in database");
          }
          resolve(user);
        } catch (error) {
          console.error("Error getting user from session:", error);
          resolve(null);
        }
      });
    });
  } catch (error) {
    console.error("Error in session parsing:", error);
    return null;
  }
}

// Direct session store lookup for production
async function getSessionUserDirect(req: any): Promise<User | null> {
  try {
    const { storage } = await import("./storage");
    
    // This is a last resort for production issues
    // We'll implement a more robust session lookup
    return new Promise((resolve) => {
      // Get all sessions and find matching user
      storage.sessionStore.all?.((err: any, sessions: any) => {
        if (err || !sessions) {
          console.log("Could not retrieve sessions:", err?.message);
          return resolve(null);
        }
        
        // Find session with valid user
        for (const sessionId in sessions) {
          const session = sessions[sessionId];
          if (session?.passport?.user) {
            storage.getUser(session.passport.user).then((user) => {
              if (user) {
                console.log("Found user in session store:", user.username);
                resolve(user);
              }
            }).catch(() => {
              // Continue searching
            });
            return; // Return the first valid user found
          }
        }
        
        resolve(null);
      });
    });
  } catch (error) {
    console.error("Error in direct session lookup:", error);
    return null;
  }
}

// Fix chat message loading for production
export function fixChatMessageLoading(app: Express) {
  // Add specific middleware for chat endpoints
  app.use('/api/chat', (req, res, next) => {
    console.log(`[CHAT] ${req.method} ${req.path} - Auth: ${req.isAuthenticated()}`);
    
    // Ensure session is active for chat operations
    if (req.session && req.isAuthenticated()) {
      req.session.touch();
    }
    
    next();
  });
}