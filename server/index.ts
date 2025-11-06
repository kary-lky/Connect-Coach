import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { AdminSetting } from "@shared/schema";
import { configureProductionSession } from "./deployment-fixes";
import { setupSessionPersistence } from "./session-persistence-fix";

// Default admin settings to ensure exist
const DEFAULT_ADMIN_SETTINGS = [
  {
    key: 'platformFeePercentage',
    value: '10',
    description: 'Platform fee percentage charged on each booking'
  },
  {
    key: 'minBookingPrice',
    value: '25',
    description: 'Minimum price allowed for bookings'
  },
  {
    key: 'maxBookingPrice',
    value: '500',
    description: 'Maximum price allowed for bookings'
  },
  {
    key: 'allowedSkills',
    value: 'JavaScript,Python,React,Angular,Node.js,Vue.js,CSS,HTML,SQL,MongoDB',
    description: 'Comma-separated list of allowed skills for coaches'
  }
];

// Function to ensure default admin settings exist
async function ensureDefaultAdminSettings() {
  console.log('Checking for default admin settings...');
  
  try {
    // Get admin user ID to use as updatedBy
    const adminUser = await storage.getUserByUsername('admin');
    const adminId = adminUser?.id || 1;
    
    for (const setting of DEFAULT_ADMIN_SETTINGS) {
      const existingSetting = await storage.getAdminSetting(setting.key);
      
      if (!existingSetting) {
        console.log(`Creating default admin setting: ${setting.key}`);
        await storage.createAdminSetting({
          key: setting.key,
          value: setting.value,
          description: setting.description,
          updatedBy: adminId
        });
      }
    }
    
    console.log('Default admin settings check complete');
  } catch (error) {
    console.error('Error ensuring default admin settings:', error);
  }
}

// Default credit packages to create
const DEFAULT_CREDIT_PACKAGES = [
  {
    name: 'Basic',
    credits: 10,
    priceHKD: 50, // $50 HKD
    discount: 0,
    description: 'Perfect for trying out our platform',
    isActive: true
  },
  {
    name: 'Standard',
    credits: 25,
    priceHKD: 100, // $100 HKD
    discount: 0,
    description: 'Great value for regular users',
    isActive: true
  },
  {
    name: 'Premium',
    credits: 60,
    priceHKD: 200, // $200 HKD
    discount: 0,
    description: 'Best value for power users',
    isActive: true
  },
  {
    name: 'Deluxe',
    credits: 150,
    priceHKD: 450, // $450 HKD
    discount: 0,
    description: 'Maximum value for heavy users',
    isActive: true
  }
];

// Function to ensure default credit packages exist
async function ensureDefaultCreditPackages() {
  console.log('Checking for default credit packages...');
  
  try {
    const existingPackages = await storage.getCreditPackages();
    
    if (existingPackages.length === 0) {
      console.log('Creating default credit packages...');
      
      for (const packageData of DEFAULT_CREDIT_PACKAGES) {
        await storage.createCreditPackage(packageData);
        console.log(`Created credit package: ${packageData.name}`);
      }
      
      console.log('Default credit packages created');
    } else {
      console.log('Credit packages already exist');
    }
  } catch (error) {
    console.error('Error ensuring default credit packages:', error);
  }
}

// Create Express app
const app = express();

// Basic middleware setup with increased limits for file uploads (10MB)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Add request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

// Wrap the async initialization in a try-catch
(async () => {
  try {
    console.log('Starting server initialization...');

    // Setup authentication first
    console.log('Setting up authentication...');
    await setupAuth(app);
    console.log('Authentication setup complete');
    
    // Apply production session fixes
    configureProductionSession(app);
    
    // Setup session persistence middleware
    setupSessionPersistence(app);
    
    // Initialize default admin settings if needed
    await ensureDefaultAdminSettings();
    
    // Initialize default credit packages if needed
    await ensureDefaultCreditPackages();

    // Register routes and get the HTTP server instance
    console.log('Registering routes...');
    const server = await registerRoutes(app);
    console.log('Routes registered successfully');

    // Global error handler - must be after routes but before static files
    app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      console.error('Global error handler caught:', err);
      const status = err.status || err.statusCode || 500;
      const message = err.message || "Internal Server Error";
      res.status(status).json({ message });
    });

    // Setup Vite or serve static files based on environment
    if (app.get("env") === "development") {
      console.log('Setting up Vite development server...');
      await setupVite(app, server);
      console.log('Vite development server setup complete');
    } else {
      console.log('Setting up static file serving...');
      try {
        serveStatic(app);
        console.log('Static file serving setup complete');
      } catch (error) {
        console.warn('Static file serving failed, falling back to development mode:', error);
        await setupVite(app, server);
        console.log('Fallback to development mode complete');
      }
    }

    // Start the server on the configured port (5000 default, 80 for external access in Replit)
    const port = parseInt(process.env.PORT || "5000", 10);
    server.listen(port, "0.0.0.0", () => {
      log(`Server started successfully on port ${port}`);
      if (process.env.REPLIT_DEV_DOMAIN) {
        console.log(`External access: https://${process.env.REPLIT_DEV_DOMAIN}`);
      }
    });

    // Handle server errors
    server.on('error', (error: any) => {
      console.error('Server error:', error);
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use`);
        process.exit(1);
      }
    });

  } catch (error) {
    console.error('Fatal error during server initialization:', error);
    process.exit(1);
  }
})();

// Handle uncaught exceptions and rejections
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});