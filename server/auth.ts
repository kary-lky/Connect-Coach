import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User } from "@shared/schema";
import { getSessionConfig } from "./session-config";

// Extend Express.User to use our User type
declare global {
  namespace Express {
    interface User {
      id: number;
      username: string;
      role: string;
      password: string;
    }
  }
}

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  console.log('Starting authentication setup...');

  try {
    console.log('Configuring session middleware...');
    const sessionSettings = getSessionConfig();
    
    // Setup session middleware
    app.use(session(sessionSettings));
    console.log('Session middleware configured successfully');

    // Initialize Passport
    app.use(passport.initialize());
    app.use(passport.session());
    console.log('Passport middleware initialized');

    // Optimize login attempts tracking with proper typing
    const loginAttempts = new Map<string, { count: number; resetTime: number }>();
    const MAX_ATTEMPTS = 5;
    const LOCKOUT_TIME = 15 * 60 * 1000; // 15 minutes

    // Update login route with proper IP handling
    app.post("/api/login", (req, res, next) => {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const attempts = loginAttempts.get(ip) || { count: 0, resetTime: Date.now() };

      // Check if user is locked out
      if (attempts.count >= MAX_ATTEMPTS && Date.now() < attempts.resetTime) {
        return res.status(429).json({
          message: "Too many login attempts. Please try again later.",
          waitTime: Math.ceil((attempts.resetTime - Date.now()) / 1000)
        });
      }

      // Reset attempts if lockout period has passed
      if (Date.now() >= attempts.resetTime) {
        attempts.count = 0;
        attempts.resetTime = Date.now() + LOCKOUT_TIME;
      }

      passport.authenticate("local", (err: Error | null, user: Express.User | false) => {
        if (err) {
          console.error('Login error:', err);
          return next(err);
        }

        if (!user) {
          attempts.count++;
          loginAttempts.set(ip, attempts);

          if (attempts.count >= MAX_ATTEMPTS) {
            return res.status(429).json({
              message: "Too many login attempts. Please try again later.",
              waitTime: LOCKOUT_TIME / 1000
            });
          }

          return res.status(401).json({
            message: "Invalid credentials",
            attemptsLeft: MAX_ATTEMPTS - attempts.count
          });
        }

        loginAttempts.delete(ip);

        req.login(user, (err) => {
          if (err) {
            console.error('Session setup error:', err);
            return next(err);
          }
          const { password: _, ...userWithoutPassword } = user;
          return res.json(userWithoutPassword);
        });
      })(req, res, next);
    });

    // Configure Passport Local Strategy with proper error handling
    passport.use(
      new LocalStrategy(async (username, password, done) => {
        try {
          console.log('Login attempt for username:', username);
          const user = await storage.getUserByUsername(username);

          if (!user) {
            console.log('Login failed: User not found');
            return done(null, false, { message: "Invalid credentials" });
          }

          const isValid = await comparePasswords(password, user.password);
          if (!isValid) {
            console.log('Login failed: Invalid password');
            return done(null, false, { message: "Invalid credentials" });
          }

          console.log('Login successful for user:', user.username);
          return done(null, user);
        } catch (error) {
          console.error('Login error:', error);
          return done(error);
        }
      })
    );

    // Serialize only essential user data
    passport.serializeUser((user, done) => {
      const { password, ...safeUser } = user as User;
      console.log('Serializing user:', safeUser.username, 'ID:', user.id);
      done(null, user.id);
    });

    // Optimize deserialization with caching
    const userCache = new Map<number, { user: User; timestamp: number }>();
    const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

    passport.deserializeUser(async (id: number, done) => {
      try {
        console.log('Deserializing user with ID:', id);
        
        // Check cache first and validate timestamp
        const cached = userCache.get(id);
        if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
          console.log('User found in cache:', cached.user.username);
          return done(null, cached.user);
        }

        const user = await storage.getUser(id);
        if (!user) {
          console.log('User not found during deserialization for ID:', id);
          return done(null, false);
        }

        console.log('User deserialized successfully:', user.username, 'role:', user.role);
        
        // Cache the user with timestamp
        userCache.set(id, { user, timestamp: Date.now() });
        
        // Clean up expired cache entries periodically
        if (userCache.size > 100) {
          const now = Date.now();
          for (const [userId, cached] of userCache.entries()) {
            if (now - cached.timestamp > CACHE_TTL) {
              userCache.delete(userId);
            }
          }
        }

        done(null, user);
      } catch (error) {
        console.error('Deserialize error:', error);
        done(error);
      }
    });

    // Authentication routes with rate limiting

    app.post("/api/register", async (req, res, next) => {
      try {
        const { username, password, role } = req.body;
        console.log('Registration attempt:', { username, role });

        if (!username || !password || !role) {
          return res.status(400).json({ message: "Username, password, and role are required" });
        }

        if (role !== 'coach' && role !== 'student' && role !== 'admin') {
          return res.status(400).json({ message: "Role must be either 'coach', 'student', or 'admin'" });
        }

        // Check for existing username
        const existingUser = await storage.getUserByUsername(username);
        if (existingUser) {
          return res.status(409).json({ 
            message: "Username already exists",
            field: "username"
          });
        }

        // Check if creating an admin user - only existing admins can create new admins
        if (role === 'admin') {
          if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({ message: "Only existing administrators can create new admin accounts" });
          }
        }

        // We already checked for existing username above, no need to check again

        const hashedPassword = await hashPassword(password);
        const user = await storage.createUser({
          username,
          password: hashedPassword,
          role
        });

        if (role === 'coach') {
          // Extract verification data if provided
          const verificationData = req.body.verificationData || {};
          
          // Process qualification documents if available
          const qualificationDocs = 
            verificationData.qualifications?.map(qual => ({
              title: qual.title,
              document: qual.document
            })) || [];
          
          // Create coach profile as unverified by default
          const coachProfile = await storage.createCoachProfile({
            userId: user.id,
            name: verificationData.name || username,
            bio: verificationData.bio || "",
            skills: [],
            studentsPerSlot: 1,
            isVerified: false,
            verificationStatus: "pending",
            verifiedBy: null,
            verificationDate: null,
            verificationNotes: `Years of Experience: ${verificationData.yearsOfExperience || 'Not specified'}\nExperience Level: ${verificationData.experienceLevel || 'Not specified'}\nAchievements: ${verificationData.achievement || 'Not specified'}`,
            qualificationDocs: qualificationDocs,
            paymentMethods: [],
            paymentMethodDocs: []
          });
          
          // Notify admins about the new coach registration
          try {
            // Get all admin users to notify them
            const adminUsers = await storage.getUsersByRole('admin');
            
            if (adminUsers.length > 0) {
              console.log(`Notifying ${adminUsers.length} admins about new coach registration: ${username}`);
              
              // Here we would send notifications to admins (email, in-app, etc.)
              // For now, we'll just log it
              
              // In a production environment, you would use a notification service or email
              // For example, with SendGrid (if set up):
              // if (process.env.SENDGRID_API_KEY) {
              //   await sendAdminNotification(adminUsers, username, coachProfile.id);
              // }
            }
          } catch (error) {
            // Log but don't fail registration if notification fails
            console.error('Failed to send admin notifications:', error);
          }
        }

        req.login(user, (err) => {
          if (err) {
            console.error('Login after registration failed:', err);
            return next(err);
          }
          const { password: _, ...userWithoutPassword } = user;
          res.status(201).json(userWithoutPassword);
        });
      } catch (error) {
        console.error('Registration error:', error);
        next(error);
      }
    });


    app.post("/api/logout", (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const username = req.user.username;
      console.log('Logout request for user:', username);

      // Clear user from cache
      if (req.user.id) {
        userCache.delete(req.user.id);
      }

      req.logout((err) => {
        if (err) {
          console.error('Logout error:', err);
          return next(err);
        }

        req.session.destroy((err) => {
          if (err) {
            console.error('Session destruction error:', err);
            return next(err);
          }
          res.clearCookie('coaching.sid');
          res.sendStatus(200);
        });
      });
    });

    app.get("/api/user", (req, res) => {
      if (!req.isAuthenticated()) {
        console.log('Unauthenticated user info request');
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { password: _, ...userWithoutPassword } = req.user as User;
      res.json(userWithoutPassword);
    });

    // Password reset routes
    app.post("/api/request-password-reset", async (req, res, next) => {
      try {
        const { username } = req.body;
        
        if (!username) {
          return res.status(400).json({ message: "Username is required" });
        }

        const user = await storage.getUserByUsername(username);
        if (!user) {
          return res.status(400).json({ message: "Incorrect username" });
        }

        if (user.isFrozen) {
          return res.status(400).json({ message: "Account is frozen. Please contact support." });
        }

        // Generate a secure reset token
        const resetToken = randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

        // Save reset token to database
        await storage.createPasswordResetToken({
          userId: user.id,
          token: resetToken,
          expiresAt
        });

        // In a real application, you would send an email here
        // For now, we'll return the token in the response (development only)
        if (process.env.NODE_ENV !== 'production') {
          return res.json({ 
            message: "Password reset token generated",
            resetToken // Only include in development
          });
        }

        res.json({ message: "If this username exists, a password reset link will be sent" });
      } catch (error) {
        console.error('Password reset request error:', error);
        next(error);
      }
    });

    app.post("/api/reset-password", async (req, res, next) => {
      try {
        const { token, newPassword } = req.body;
        
        if (!token || !newPassword) {
          return res.status(400).json({ message: "Token and new password are required" });
        }

        // Validate password strength
        if (newPassword.length < 8) {
          return res.status(400).json({ message: "Password must be at least 8 characters long" });
        }

        // Find and validate reset token
        const resetToken = await storage.getPasswordResetToken(token);
        if (!resetToken) {
          return res.status(400).json({ message: "Invalid or expired reset token" });
        }

        // Get user
        const user = await storage.getUser(resetToken.userId);
        if (!user) {
          return res.status(400).json({ message: "User not found" });
        }

        if (user.isFrozen) {
          return res.status(400).json({ message: "Account is frozen. Please contact support." });
        }

        // Hash new password
        const hashedPassword = await hashPassword(newPassword);

        // Update user password
        await storage.updateUserPassword(user.id, hashedPassword);

        // Mark reset token as used
        await storage.markPasswordResetTokenAsUsed(token);

        // Reset failed login attempts
        await storage.resetFailedLoginAttempts(user.id);

        res.json({ message: "Password reset successful. You can now login with your new password." });
      } catch (error) {
        console.error('Password reset error:', error);
        next(error);
      }
    });

    // Expose authentication check middleware
    app.use((req, res, next) => {
      res.locals.isAuthenticated = req.isAuthenticated.bind(req);
      next();
    });

    console.log('Authentication setup completed successfully');
  } catch (error) {
    console.error('Error during authentication setup:', error);
    throw error;
  }
}