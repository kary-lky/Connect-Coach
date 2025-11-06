import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { z } from "zod";

// Middleware to check if user is admin
const isAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Not authorized. Admin role required." });
  }
  
  next();
};
import {
  insertCoachProfileSchema,
  insertTimeSlotSchema,
  insertAppointmentSchema,
  updateAttendanceSchema,
  appointmentFeedbackSchema,
  insertAdminSettingSchema,
  qualificationDocumentSchema,
  paymentMethodDocumentSchema,
  insertChatConversationSchema,
  insertChatMessageSchema,
  coachVerificationSchema,
  insertCreditPurchaseSchema,
  creditPurchaseReviewSchema,
} from "@shared/schema";
import { hashPassword } from "./auth";
import { validateSessionData } from "./session-config";
import { enhancedWebSocketAuth, fixChatMessageLoading } from "./deployment-fixes";
import { enhancedUserCheck } from "./session-persistence-fix";

interface ExtendedWebSocket extends WebSocket {
  isAlive: boolean;
  userId?: number;
  userRole?: string;
}

interface User {
  id: number;
  role: string;
  username?: string; // Added username to User interface
}

// WebSocket client management with optimized iteration
class WebSocketManager {
  private clients: Map<number, Set<ExtendedWebSocket>>;
  private pingInterval: NodeJS.Timeout | null;

  constructor() {
    this.clients = new Map();
    this.pingInterval = null;
  }

  addClient(userId: number, ws: ExtendedWebSocket) {
    let userClients = this.clients.get(userId);
    if (!userClients) {
      userClients = new Set();
      this.clients.set(userId, userClients);
    }
    userClients.add(ws);

    if (!this.pingInterval) {
      this.startPingInterval();
    }
  }

  removeClient(userId: number, ws: ExtendedWebSocket) {
    const userClients = this.clients.get(userId);
    if (userClients) {
      userClients.delete(ws);
      if (userClients.size === 0) {
        this.clients.delete(userId);
      }
    }

    if (this.clients.size === 0 && this.pingInterval) {
      this.stopPingInterval();
    }
  }

  private startPingInterval() {
    this.pingInterval = setInterval(() => {
      this.clients.forEach((userClients, userId) => {
        Array.from(userClients).forEach((client) => {
          if (!client.isAlive) {
            this.removeClient(userId, client);
            client.terminate();
            return;
          }
          client.isAlive = false;
          client.ping();
        });
      });
    }, 30000);
  }

  private stopPingInterval() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  async notifyBookingUpdate(timeSlotId: number, date: string) {
    try {
      const timeSlot = await storage.getTimeSlot(timeSlotId);
      if (!timeSlot) return;

      const appointments = await storage.getAppointmentsByCoachId(
        timeSlot.coachId,
      );
      const confirmedAppointments = appointments.filter(
        (app) =>
          app.timeSlotId === timeSlotId &&
          app.date === date &&
          app.status === "confirmed",
      );

      // Create an array of user IDs to notify
      const relevantUserIds = [
        timeSlot.coachId,
        ...confirmedAppointments.map((app) => app.studentId),
      ];

      const message = JSON.stringify({
        type: "booking_update",
        timeSlotId,
        date,
        bookingCount: confirmedAppointments.length,
      });

      // Use forEach for better TypeScript compatibility
      relevantUserIds.forEach((userId) => {
        const userClients = this.clients.get(userId);
        if (userClients) {
          Array.from(userClients).forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
              try {
                client.send(message);
              } catch (err) {
                console.error(`Error sending message to user ${userId}:`, err);
                this.removeClient(userId, client);
              }
            }
          });
        }
      });
    } catch (error) {
      console.error("Error in notifyBookingUpdate:", error);
    }
  }
  
  // Notify user of a new chat message
  async notifyChatMessage(conversationId: number, message: any) {
    try {
      const conversation = await storage.getChatConversation(conversationId);
      if (!conversation) return;
      
      // Get coach's user ID
      const coachProfile = await storage.getCoachProfile(conversation.coachId);
      if (!coachProfile) return;
      
      // Create an array of user IDs to notify (both coach and student)
      const relevantUserIds = [coachProfile.userId, conversation.studentId];
      
      // Don't send notification to the user who sent the message
      const recipientIds = relevantUserIds.filter(id => id !== message.senderId);
      
      const notificationMessage = JSON.stringify({
        type: "chat_message",
        conversationId,
        message
      });
      
      // Send notification to all relevant users
      recipientIds.forEach((userId) => {
        const userClients = this.clients.get(userId);
        if (userClients) {
          Array.from(userClients).forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
              try {
                client.send(notificationMessage);
              } catch (err) {
                console.error(`Error sending chat notification to user ${userId}:`, err);
                this.removeClient(userId, client);
              }
            }
          });
        }
      });
    } catch (error) {
      console.error("Error in notifyChatMessage:", error);
    }
  }

  cleanup() {
    this.stopPingInterval();
    this.clients.forEach((userClients, userId) => {
      Array.from(userClients).forEach((client) => {
        client.terminate();
      });
    });
    this.clients.clear();
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  console.log("Starting routes registration...");

  try {
    const httpServer = createServer(app);
    console.log("HTTP server created");

    const wsManager = new WebSocketManager();

    // Create WebSocket server
    const wss = new WebSocketServer({
      server: httpServer,
      path: "/ws",
      clientTracking: true,
    });

    // Handle WebSocket connections
    wss.on("connection", async (ws: WebSocket, req) => {
      const extWs = ws as ExtendedWebSocket;
      extWs.isAlive = true;

      try {
        // Extract and validate session with enhanced auth
        const user = await enhancedWebSocketAuth(req);
        
        // For debugging authentication
        if (!user) {
          console.log("WebSocket authentication failed. Using fallback for development.");
          // In development mode, use an HTTP request to get user information
          // This is a temporary workaround for session issues
          try {
            // Send a welcome message indicating authentication status
            ws.send(JSON.stringify({
              type: "connection_status",
              status: "authentication_required",
              message: "Please log in to use real-time features"
            }));
          } catch (err) {
            console.error("Error sending auth status message:", err);
          }
          
          // Keep the connection open but with limited functionality for UX purposes
          extWs.on("close", () => {
            console.log("Unauthenticated WebSocket connection closed");
          });
          
          extWs.on("error", (err) => {
            console.error("WebSocket error:", err);
          });
          
          extWs.on("message", (data) => {
            try {
              // Respond to the client that authentication is required
              ws.send(JSON.stringify({
                type: "error",
                error: "authentication_required",
                message: "Please log in to send messages"
              }));
            } catch (err) {
              console.error("Error sending auth required message:", err);
            }
          });
          
          // Don't terminate the connection - let client handle reconnect logic
          return;
        }
        
        // Successfully authenticated - setup WebSocket client
        console.log(`WebSocket authenticated for user: ${user.username} (${user.id})`);
        extWs.userId = user.id;
        extWs.userRole = user.role;
        wsManager.addClient(user.id, extWs);
        
        // Send confirmation of successful connection
        try {
          ws.send(JSON.stringify({
            type: "connection_status",
            status: "connected",
            userId: user.id,
            role: user.role
          }));
        } catch (err) {
          console.error("Error sending connection confirmation:", err);
        }

        // Handle WebSocket events
        extWs.on("pong", () => {
          extWs.isAlive = true;
        });

        extWs.on("close", () => {
          if (extWs.userId) {
            wsManager.removeClient(extWs.userId, extWs);
          }
          console.log(`WebSocket connection closed for user ${user.id}`);
        });

        extWs.on("error", (err) => {
          if (extWs.userId) {
            wsManager.removeClient(extWs.userId, extWs);
          }
          console.error(`WebSocket error for user ${user.id}:`, err);
        });
        
        // Handle chat messages and other WebSocket events
        extWs.on("message", async (data) => {
          try {
            const message = JSON.parse(data.toString());
            console.log("WebSocket message received:", message);
            
            if (message.type === "chat_message") {
              // Process chat message
              const { conversationId, content } = message;
              
              if (!conversationId || !content) {
                console.error("Invalid chat message format");
                try {
                  ws.send(JSON.stringify({
                    type: "error",
                    error: "invalid_format",
                    message: "Invalid message format"
                  }));
                } catch (err) {
                  console.error("Error sending format error message:", err);
                }
                return;
              }
              
              // Verify conversation exists and user has access
              const conversation = await storage.getChatConversation(conversationId);
              if (!conversation) {
                console.error("Conversation not found:", conversationId);
                try {
                  ws.send(JSON.stringify({
                    type: "error",
                    error: "conversation_not_found",
                    message: "Conversation not found"
                  }));
                } catch (err) {
                  console.error("Error sending not found message:", err);
                }
                return;
              }
              
              // Verify user has access to this conversation
              let hasPermission = false;
              
              if (extWs.userRole === "coach") {
                const coachProfile = await storage.getCoachProfileByUserId(extWs.userId!);
                if (coachProfile && coachProfile.id === conversation.coachId) {
                  hasPermission = true;
                }
              } else if (extWs.userRole === "student") {
                if (extWs.userId === conversation.studentId) {
                  hasPermission = true;
                }
              }
              
              if (!hasPermission) {
                console.error("User not authorized to send messages in this conversation");
                try {
                  ws.send(JSON.stringify({
                    type: "error",
                    error: "unauthorized",
                    message: "Not authorized to send messages in this conversation"
                  }));
                } catch (err) {
                  console.error("Error sending unauthorized message:", err);
                }
                return;
              }
              
              // Create message in database
              const chatMessage = await storage.createChatMessage({
                conversationId,
                senderId: extWs.userId!,
                content,
                isRead: false
              });
              
              // Confirm to sender
              try {
                ws.send(JSON.stringify({
                  type: "message_sent",
                  message: chatMessage
                }));
              } catch (err) {
                console.error("Error sending message confirmation:", err);
              }
              
              // Notify other users via WebSocket
              await wsManager.notifyChatMessage(conversationId, chatMessage);
            }
          } catch (error) {
            console.error("Error processing WebSocket message:", error);
          }
        });
      } catch (error) {
        console.error("Error handling WebSocket connection:", error);
        ws.close(1011, "Internal server error");
      }
    });

    // Cleanup on server close
    httpServer.on("close", () => {
      wsManager.cleanup();
    });

    // Setup authentication routes
    console.log("Setting up authentication...");
    setupAuth(app);
    console.log("Authentication setup complete");

    // Basic routes setup
    console.log("Setting up basic routes...");
    
    // Apply chat message loading fixes
    fixChatMessageLoading(app);

    // Check user authentication status with enhanced validation
    app.get("/api/user", enhancedUserCheck, (req, res) => {
      console.log("User info request - authenticated user:", req.user?.username);
      
      // Return user data with additional session info for debugging
      res.json({
        ...req.user,
        sessionValid: true,
        sessionID: req.sessionID
      });
    });

    // Coach profile routes
    app.get("/api/coaches", async (req, res) => {
      try {
        const coaches = await storage.getAllCoachProfiles();
        
        // Filter out unverified coaches for non-admin users
        const isAdmin = req.isAuthenticated() && (req.user as Express.User)?.role === 'admin';
        const filteredCoaches = isAdmin 
          ? coaches 
          : coaches.filter(coach => coach.isVerified === true);

        // Populate coach data with user data and time slots
        const populatedCoaches = await Promise.all(
          filteredCoaches.map(async (coach) => {
            const user = await storage.getUser(coach.userId);
            const slots = await storage.getTimeSlotsByCoachId(coach.id);

            return {
              ...coach,
              username: user?.username,
              timeSlots: slots,
            };
          }),
        );

        res.json(populatedCoaches);
      } catch (error) {
        console.error("Error getting coaches:", error);
        res.status(500).json({ message: "Failed to retrieve coaches" });
      }
    });

    app.get("/api/coaches/:id", async (req, res) => {
      try {
        const id = parseInt(req.params.id);
        const coach = await storage.getCoachProfile(id);

        if (!coach) {
          return res.status(404).json({ message: "Coach not found" });
        }

        const user = await storage.getUser(coach.userId);
        const slots = await storage.getTimeSlotsByCoachId(coach.id);

        res.json({
          ...coach,
          username: user?.username,
          timeSlots: slots,
        });
      } catch (error) {
        console.error("Error getting coach:", error);
        res.status(500).json({ message: "Failed to retrieve coach profile" });
      }
    });

    // Get coach profile by user ID
    app.get("/api/user/:userId/coach-profile", async (req, res) => {
      //if (!req.isAuthenticated()) {
        //return res.status(401).json({ message: "Not authenticated" });
      //}

      try {
        const userId = parseInt(req.params.userId);
        const coach = await storage.getCoachProfileByUserId(userId);
        console.log("User ID:", userId, "Coach profile found:", {
          userId: userId,
          coachId: coach?.id,
          profile: coach
        });

        if (!coach) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        // Get time slots using coach ID only
        const slots = await storage.getTimeSlotsByCoachId(coach.id);
        console.log("Retrieved time slots for coach:", {
          coachId: coach.id,
          slotsCount: slots.length,
          slots: slots
        });

        // Get user data to include username
        const user = await storage.getUser(coach.userId);

        const response = {
          ...coach,
          username: user?.username,
          timeSlots: slots.map(slot => ({
            ...slot,
            skill: slot.skill || 'General' // Ensure each slot has a skill
          })),
          skills: coach.skills || [], // Ensure skills are included
        };
        console.log("Sending response:", response);
        res.json(response);
      } catch (error) {
        console.error("Error getting coach by user ID:", error);
        res.status(500).json({ message: "Failed to retrieve coach profile" });
      }
    });

    // Update coach profile
    app.patch("/api/coach-profiles/:id", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const coach = await storage.getCoachProfile(id);

        if (!coach) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        // Validate that the logged-in user owns this coach profile
        if (coach.userId !== (req.user as Express.User).id) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this profile" });
        }

        const { qualificationDocs, paymentMethodDocs, ...otherData } = req.body;
        
        // Validate qualificationDocs if provided
        if (qualificationDocs) {
          try {
            // Validate each document in the array
            qualificationDocs.forEach((doc: any, index: number) => {
              const validatedDoc = qualificationDocumentSchema.parse(doc);
              
              // Check that skill exists in the coach's skills
              const skills = otherData.skills || coach.skills;
              if (!skills.includes(validatedDoc.skill)) {
                throw new Error(`Document at index ${index} has skill "${validatedDoc.skill}" that is not in coach's skills list`);
              }
            });
          } catch (docError) {
            return res.status(400).json({ 
              message: "Invalid qualification document data", 
              error: docError instanceof Error ? docError.message : "Unknown validation error" 
            });
          }
        }
        
        // Validate paymentMethodDocs if provided
        if (paymentMethodDocs) {
          try {
            // Validate each document in the array
            paymentMethodDocs.forEach((doc: any, index: number) => {
              const validatedDoc = paymentMethodDocumentSchema.parse(doc);
              
              // Check that payment method exists in the coach's payment methods
              const methods = otherData.paymentMethods || coach.paymentMethods || [];
              if (!methods.includes(validatedDoc.type)) {
                throw new Error(`Document at index ${index} has payment method "${validatedDoc.type}" that is not in coach's payment methods list`);
              }
            });
          } catch (docError) {
            return res.status(400).json({ 
              message: "Invalid payment method document data", 
              error: docError instanceof Error ? docError.message : "Unknown validation error" 
            });
          }
        }

        const updateSchema = insertCoachProfileSchema.partial();
        const validatedData = updateSchema.parse(otherData);

        // Combine validated data with qualification docs and payment method docs
        const dataToUpdate = {
          ...validatedData,
          ...(qualificationDocs && { qualificationDocs }),
          ...(paymentMethodDocs && { paymentMethodDocs }),
        };

        const updatedProfile = await storage.updateCoachProfile(
          id,
          dataToUpdate,
        );
        res.json(updatedProfile);
      } catch (error) {
        console.error("Error updating coach profile:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Invalid data", errors: error.errors });
        }
        res.status(500).json({ message: "Failed to update coach profile" });
      }
    });
    
    // Add qualification document endpoint
    app.post("/api/coach-profiles/:id/qualification-docs", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const coach = await storage.getCoachProfile(id);

        if (!coach) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        // Validate that the logged-in user owns this coach profile
        if (coach.userId !== (req.user as Express.User).id) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this profile" });
        }

        const { document } = req.body;
        
        if (!document) {
          return res.status(400).json({ message: "No document provided" });
        }
        
        try {
          // Validate document
          const validatedDoc = qualificationDocumentSchema.parse(document);
          
          // Check that skill exists in the coach's skills
          const coachSkills = coach.skills || [];
          if (!coachSkills.includes(validatedDoc.skill)) {
            throw new Error(`Document has skill "${validatedDoc.skill}" that is not in coach's skills list`);
          }
          
          // Add document to coach's qualification docs
          const qualificationDocs = coach.qualificationDocs || [];
          
          // Remove any existing document for this skill
          const filteredDocs = qualificationDocs.filter((doc: any) => doc.skill !== validatedDoc.skill);
          
          // Add the new document
          filteredDocs.push(validatedDoc);
          
          // Update coach profile
          const updatedProfile = await storage.updateCoachProfile(
            id,
            { qualificationDocs: filteredDocs }
          );
          
          res.json(updatedProfile);
        } catch (docError) {
          return res.status(400).json({ 
            message: "Invalid qualification document data", 
            error: docError instanceof Error ? docError.message : "Unknown validation error" 
          });
        }
      } catch (error) {
        console.error("Error adding qualification document:", error);
        res.status(500).json({ message: "Failed to add qualification document" });
      }
    });
    
    // Add skill endpoint
    app.post("/api/coach-profiles/:id/skills", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const coach = await storage.getCoachProfile(id);

        if (!coach) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        // Validate that the logged-in user owns this coach profile
        if (coach.userId !== (req.user as Express.User).id) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this profile" });
        }

        const { skill } = req.body;
        
        if (!skill) {
          return res.status(400).json({ message: "No skill provided" });
        }
        
        // Add skill to coach's skills if not already there
        const skills = coach.skills || [];
        if (!skills.includes(skill)) {
          skills.push(skill);
          
          // Update coach profile
          const updatedProfile = await storage.updateCoachProfile(
            id,
            { skills }
          );
          
          res.json(updatedProfile);
        } else {
          // Skill already exists
          res.json(coach);
        }
      } catch (error) {
        console.error("Error adding skill:", error);
        res.status(500).json({ message: "Failed to add skill" });
      }
    });
    
    // Add payment method endpoint
    app.post("/api/coach-profiles/:id/payment-methods", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const coach = await storage.getCoachProfile(id);

        if (!coach) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        // Validate that the logged-in user owns this coach profile
        if (coach.userId !== (req.user as Express.User).id) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this profile" });
        }

        const { method } = req.body;
        
        if (!method) {
          return res.status(400).json({ message: "No payment method provided" });
        }
        
        // Add method to coach's methods if not already there
        const methods = coach.paymentMethods || [];
        if (!methods.includes(method)) {
          methods.push(method);
          
          // Update coach profile
          const updatedProfile = await storage.updateCoachProfile(
            id,
            { paymentMethods: methods }
          );
          
          res.json(updatedProfile);
        } else {
          // Method already exists
          res.json(coach);
        }
      } catch (error) {
        console.error("Error adding payment method:", error);
        res.status(500).json({ message: "Failed to add payment method" });
      }
    });
    
    // Add payment method document endpoint
    app.post("/api/coach-profiles/:id/payment-method-docs", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const coach = await storage.getCoachProfile(id);

        if (!coach) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        // Validate that the logged-in user owns this coach profile
        if (coach.userId !== (req.user as Express.User).id) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this profile" });
        }

        const { document } = req.body;
        
        if (!document) {
          return res.status(400).json({ message: "No document provided" });
        }
        
        try {
          // Validate document
          const validatedDoc = paymentMethodDocumentSchema.parse(document);
          
          // Check that payment method exists in the coach's payment methods
          const methods = coach.paymentMethods || [];
          if (!methods.includes(validatedDoc.type)) {
            throw new Error(`Document has payment method "${validatedDoc.type}" that is not in coach's payment methods list`);
          }
          
          // Add document to coach's payment method docs
          const paymentMethodDocs = coach.paymentMethodDocs || [];
          
          // Remove any existing document for this payment method
          const filteredDocs = paymentMethodDocs.filter((doc: any) => doc.type !== validatedDoc.type);
          
          // Add the new document
          filteredDocs.push(validatedDoc);
          
          // Update coach profile
          const updatedProfile = await storage.updateCoachProfile(
            id,
            { paymentMethodDocs: filteredDocs }
          );
          
          res.json(updatedProfile);
        } catch (docError) {
          return res.status(400).json({ 
            message: "Invalid payment method document data", 
            error: docError instanceof Error ? docError.message : "Unknown validation error" 
          });
        }
      } catch (error) {
        console.error("Error adding payment method document:", error);
        res.status(500).json({ message: "Failed to add payment method document" });
      }
    });

    // Time slots routes
    app.get("/api/coach-profiles/:id/time-slots", async (req, res) => {
      console.log("Time slots request for coach:", req.params.id);
      console.log("Query params:", req.query);

      try {
        const coachId = parseInt(req.params.id);
        const { startDate, endDate } = req.query;

        let timeSlots = [];

        // Use date range query if both dates provided
        if (
          startDate &&
          endDate &&
          typeof startDate === "string" &&
          typeof endDate === "string"
        ) {
          console.log("Fetching time slots with date range:", {
            startDate,
            endDate,
          });

          // Get recurring slots first
          const recurringSlots = await storage.getTimeSlotsByCoachId(coachId);
          console.log("Recurring slots:", recurringSlots);

          // Get date-specific slots
          const dateSpecificSlots = await storage.getTimeSlotsByDateRange(
            coachId,
            startDate,
            endDate,
          );
          console.log("Date-specific slots:", dateSpecificSlots);

          // Create a map to store unique slots, with date-specific slots taking precedence
          const slotsMap = new Map();

          // Add recurring slots first
          recurringSlots
            .filter((slot) => slot.isRecurring)
            .forEach((slot) => {
              const key = `${slot.dayOfWeek}-${slot.startTime}-${slot.endTime}`;
              slotsMap.set(key, { ...slot, source: "recurring" });
            });

          // Override with date-specific slots
          dateSpecificSlots.forEach((slot) => {
            if (slot.date) {
              const key = `${new Date(slot.date).getDay()}-${slot.startTime}-${slot.endTime}`;
              slotsMap.set(key, { ...slot, source: "date-specific" });
            }
          });

          timeSlots = Array.from(slotsMap.values());
          console.log("Combined and deduplicated slots:", timeSlots);
        } else {
          // Default behavior - get all time slots
          timeSlots = await storage.getTimeSlotsByCoachId(coachId);
          console.log("Retrieved all time slots:", timeSlots);
        }

        res.json(timeSlots);
      } catch (error) {
        console.error("Error getting time slots:", error);
        res.status(500).json({ message: "Failed to retrieve time slots" });
      }
    });

    // Delete time slot
    app.delete("/api/time-slots/:id", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const timeSlot = await storage.getTimeSlot(id);

        if (!timeSlot) {
          return res.status(404).json({ message: "Time slot not found" });
        }

        // Check if the time slot belongs to the logged-in user's coach profile
        const coachProfile = await storage.getCoachProfile(timeSlot.coachId);
        if (
          !coachProfile ||
          coachProfile.userId !== (req.user as Express.User).id
        ) {
          return res
            .status(403)
            .json({ message: "Not authorized to delete this time slot" });
        }

        const success = await storage.deleteTimeSlot(id);
        if (success) {
          res.status(204).send();
        } else {
          res.status(500).json({ message: "Failed to delete time slot" });
        }
      } catch (error) {
        console.error("Error deleting time slot:", error);

        // Check if this is related to appointments referencing the time slot
        if (error instanceof Error && error.message.includes("active appointments")) {
          // Send a more specific error message to the client
          return res.status(400).json({ 
            message: "Cannot delete time slot with active appointments",
            detail: error.message
          });
        }

        res.status(500).json({ message: "Failed to delete time slot" });
      }
    });

    app.post("/api/time-slots", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const validatedData = insertTimeSlotSchema.parse(req.body);

        // Check if the coach profile belongs to the logged-in user
        const coachProfile = await storage.getCoachProfile(
          validatedData.coachId,
        );
        if (
          !coachProfile ||
          coachProfile.userId !== (req.user as Express.User).id
        ) {
          return res
            .status(403)
            .json({
              message: "Not authorized to manage this coach's time slots",
            });
        }
        
        // Check if the coach is verified
        console.log("Checking verification status:", {
          coachId: coachProfile.id,
          isVerified: coachProfile.isVerified,
          verificationStatus: coachProfile.verificationStatus,
          type: typeof coachProfile.isVerified
        });
        
        // Require both isVerified and verificationStatus to be approved
        if (coachProfile.isVerified !== true || coachProfile.verificationStatus !== "approved") {
          return res
            .status(403)
            .json({
              message: "Coach account must be verified before creating time slots",
              verificationStatus: coachProfile.verificationStatus
            });
        }

        const timeSlot = await storage.createTimeSlot(validatedData);
        res.status(201).json(timeSlot);
      } catch (error) {
        console.error("Error creating time slot:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Invalid data", errors: error.errors });
        }
        // Handle overlap errors specifically
        if (error instanceof Error && error.message.includes('overlap')) {
          return res.status(409).json({ 
            message: "Time slot overlap detected",
            detail: error.message
          });
        }
        res.status(500).json({ message: "Failed to create time slot" });
      }
    });

    app.patch("/api/time-slots/:id", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const timeSlot = await storage.getTimeSlot(id);

        if (!timeSlot) {
          return res.status(404).json({ message: "Time slot not found" });
        }

        // Check if the time slot belongs to the logged-in user's coach profile
        const coachProfile = await storage.getCoachProfile(timeSlot.coachId);
        if (
          !coachProfile ||
          coachProfile.userId !== (req.user as Express.User).id
        ) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this time slot" });
        }

        const updateSchema = insertTimeSlotSchema.partial();
        const validatedData = updateSchema.parse(req.body);

        const updatedTimeSlot = await storage.updateTimeSlot(id, validatedData);
        res.json(updatedTimeSlot);
      } catch (error) {
        console.error("Error updating time slot:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Invalid data", errors: error.errors });
        }
        res.status(500).json({ message: "Failed to update time slot" });
      }
    });

    // Appointment routes
    app.get("/api/appointments/coach", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const user = req.user as Express.User;

        if (user.role !== "coach") {
          return res
            .status(403)
            .json({ message: "Only coaches can access this endpoint" });
        }

        const coachProfile = await storage.getCoachProfileByUserId(user.id);
        if (!coachProfile) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        const appointments = await storage.getAppointmentsByCoachId(
          coachProfile.id,
        );

        // Populate appointment data with student and time slot info
        const populatedAppointments = await Promise.all(
          appointments.map(async (appointment) => {
            const student = await storage.getUser(appointment.studentId);
            const timeSlot = await storage.getTimeSlot(appointment.timeSlotId);

            return {
              ...appointment,
              student: student
                ? {
                    id: student.id,
                    username: student.username,
                  }
                : undefined,
              timeSlot,
            };
          }),
        );

        res.json(populatedAppointments);
      } catch (error) {
        console.error("Error getting coach appointments:", error);
        res.status(500).json({ message: "Failed to retrieve appointments" });
      }
    });

    app.get("/api/appointments/student", async (req, res) => {
      console.log("Session details:", {
        isAuthenticated: req.isAuthenticated(),
        sessionID: req.sessionID,
        user: req.user,
      });

      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const user = req.user as Express.User;

        if (user.role !== "student") {
          return res
            .status(403)
            .json({ message: "Only students can access this endpoint" });
        }

        // Log student ID for debugging
        console.log(`Fetching appointments for student ID: ${user.id}`);

        const appointments = await storage.getAppointmentsByStudentId(user.id);

        // Log raw appointments data
        console.log("Raw appointments from database:", appointments);

        // Populate appointment data with coach and time slot info
        const populatedAppointments = await Promise.all(
          appointments.map(async (appointment) => {
            const coachProfile = await storage.getCoachProfile(
              appointment.coachId,
            );
            const timeSlot = await storage.getTimeSlot(appointment.timeSlotId);

            // Log individual appointment population
            console.log("Populating appointment:", {
              appointmentId: appointment.id,
              studentId: appointment.studentId,
              status: appointment.status,
              date: appointment.date,
              coachName: coachProfile?.name,
              timeSlot: timeSlot?.startTime,
            });

            return {
              ...appointment,
              coach: coachProfile,
              timeSlot,
            };
          }),
        );

        console.log("Returning appointments for student:", {
          userId: user.id,
          appointmentCount: populatedAppointments.length,
          appointmentStatuses: populatedAppointments.map((app) => app.status),
        });

        res.json(populatedAppointments);
      } catch (error) {
        console.error("Error getting student appointments:", error);
        res.status(500).json({ message: "Failed to retrieve appointments" });
      }
    });

    app.post("/api/appointments", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const user = req.user as Express.User;

        if (user.role !== "student") {
          return res
            .status(403)
            .json({ message: "Only students can create appointments" });
        }

        const appointmentData = { ...req.body, studentId: user.id };
        const validatedData = insertAppointmentSchema.parse(appointmentData);

        // Verify the time slot exists and is available
        const timeSlot = await storage.getTimeSlot(validatedData.timeSlotId);
        if (!timeSlot) {
          return res.status(404).json({ message: "Time slot not found" });
        }

        if (!timeSlot.isAvailable) {
          return res
            .status(400)
            .json({ message: "Time slot is not available" });
        }

        // Verify the coach exists
        const coach = await storage.getCoachProfile(validatedData.coachId);
        if (!coach) {
          return res.status(404).json({ message: "Coach not found" });
        }
        
        // Verify payment receipt for paid sessions
        if (timeSlot.price && timeSlot.price > 0) {
          // Check if payment method is provided
          if (!validatedData.paymentMethod) {
            return res.status(400).json({ 
              message: "Payment method is required for paid sessions" 
            });
          }
          
          // Handle credit payment
          if (validatedData.paymentMethod === "Credit") {
            // Check if user has sufficient credits
            const userCredits = await storage.getUserCredits(user.id);
            if (!userCredits || userCredits.balance < timeSlot.price) {
              return res.status(400).json({ 
                message: "Insufficient credits for this session" 
              });
            }
            
            // Deduct credits immediately when booking
            const success = await storage.spendCredits(
              user.id,
              timeSlot.price,
              `Payment for coaching session with ${coach.name}`,
              undefined,
              'appointment'
            );
            
            if (!success) {
              return res.status(400).json({ 
                message: "Failed to deduct credits. Please try again." 
              });
            }
          } else {
            // Check if coach has the specified payment method
            if (!coach.paymentMethods || !coach.paymentMethods.includes(validatedData.paymentMethod)) {
              return res.status(400).json({ 
                message: "Invalid payment method. Coach does not accept this payment method." 
              });
            }
            
            // Check for payment receipt
            if (!validatedData.paymentReceipt) {
              return res.status(400).json({ 
                message: "Payment receipt is required for paid sessions" 
              });
            }
          }
        }

        // Check capacity using all appointments
        const allAppointments = await storage.getAppointmentsByCoachId(
          coach.id,
        );
        const existingAppointments = allAppointments.filter(
          (app) =>
            app.timeSlotId === validatedData.timeSlotId &&
            app.date === validatedData.date,
        );

        if (existingAppointments.length >= (coach.studentsPerSlot || 1)) {
          return res.status(400).json({ message: "Time slot is at capacity" });
        }

        const appointment = await storage.createAppointment(validatedData);

        // Broadcast booking update
        await wsManager.notifyBookingUpdate(
          validatedData.timeSlotId,
          validatedData.date,
        );

        res.status(201).json(appointment);
      } catch (error) {
        console.error("Error creating appointment:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Invalid data", errors: error.errors });
        }
        // Handle overlap errors specifically
        if (error instanceof Error && error.message.includes('conflict')) {
          return res.status(409).json({ 
            message: "Appointment conflict detected",
            detail: error.message
          });
        }
        res.status(500).json({ message: "Failed to create appointment" });
      }
    });

    // Get all appointments for the specified coach
    app.get("/api/appointments/timeslot-bookings", async (req, res) => {
      try {
        const { date, coachId } = req.query;
        if (
          !date ||
          typeof date !== "string" ||
          !coachId ||
          typeof coachId !== "string"
        ) {
          return res
            .status(400)
            .json({ message: "Date and coachId parameters are required" });
        }

        // Get all appointments for the specified coach
        const allAppointments = await storage.getAppointmentsByCoachId(
          parseInt(coachId),
        );

        // Filter confirmed appointments by time slot
        const bookingCounts = allAppointments
          .filter((app) => app.date === date && app.status === "confirmed")
          .reduce((acc: Record<number, number>, app) => {
            acc[app.timeSlotId] = (acc[app.timeSlotId] || 0) + 1;
            return acc;
          }, {});

        const result = Object.entries(bookingCounts).map(
          ([timeSlotId, count]) => ({
            timeSlotId: parseInt(timeSlotId),
            count,
          }),
        );

        res.json(result);
      } catch (error) {
        console.error("Error getting timeslot bookings:", error);
        res.status(500).json({ message: "Failed to retrieve bookings" });
      }
    });

    // Endpoint for rescheduling appointments
    app.patch("/api/appointments/:id/reschedule", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const user = req.user as Express.User;
        const id = parseInt(req.params.id);
        const { timeSlotId, date } = req.body;

        if (!timeSlotId || !date) {
          return res.status(400).json({ 
            message: "Both timeSlotId and date are required for rescheduling" 
          });
        }

        // Validate the appointment exists and belongs to the user
        const appointment = await storage.getAppointment(id);
        if (!appointment) {
          return res.status(404).json({ message: "Appointment not found" });
        }

        // Check if the user is authorized to reschedule
        const isStudent = user.id === appointment.studentId;
        const isCoach = user.role === "coach" && 
          (await storage.getCoachProfileByUserId(user.id))?.id === appointment.coachId;

        if (!isStudent && !isCoach) {
          return res.status(403).json({ 
            message: "You are not authorized to reschedule this appointment" 
          });
        }

        // Check if the appointment can be rescheduled
        if (!["confirmed", "pending", "cancelled"].includes(appointment.status)) {
          return res.status(400).json({ 
            message: "Only confirmed, pending, or cancelled appointments can be rescheduled" 
          });
        }

        // Verify the timeSlot exists and is available
        const timeSlot = await storage.getTimeSlot(timeSlotId);
        if (!timeSlot) {
          return res.status(404).json({ message: "Time slot not found" });
        }

        if (!timeSlot.isAvailable) {
          return res.status(400).json({ message: "Time slot is not available" });
        }

        // Verify that the timeslot belongs to the same coach
        if (timeSlot.coachId !== appointment.coachId) {
          return res.status(400).json({ 
            message: "The new time slot must belong to the same coach" 
          });
        }

        // Update the appointment
        const updatedAppointment = await storage.updateAppointment(id, {
          timeSlotId,
          date,
          status: isStudent ? "pending" : "confirmed" // Reset to pending if student reschedules
        });

        if (!updatedAppointment) {
          return res.status(500).json({ message: "Failed to reschedule appointment" });
        }

        // Notify relevant parties via WebSocket
        try {
          await wsManager.notifyBookingUpdate(timeSlotId, date);
        } catch (error) {
          console.error("Error notifying about rescheduled appointment:", error);
          // Continue even if notification fails
        }

        res.json(updatedAppointment);
      } catch (error) {
        console.error("Error rescheduling appointment:", error);
        if (error instanceof Error && error.message.includes('conflict')) {
          return res.status(409).json({ 
            message: "Appointment conflict detected",
            detail: error.message
          });
        }
        res.status(500).json({ message: "Failed to reschedule appointment" });
      }
    });

    app.patch("/api/appointments/:id/status", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const { status } = req.body;

        if (
          !status ||
          !["pending", "confirmed", "cancelled", "completed"].includes(status)
        ) {
          return res.status(400).json({ message: "Invalid status" });
        }

        const appointment = await storage.getAppointment(id);
        if (!appointment) {
          return res.status(404).json({ message: "Appointment not found" });
        }

        const user = req.user as Express.User;

        // For coaches: Verify they own the appointment
        if (user.role === "coach") {
          const coachProfile = await storage.getCoachProfileByUserId(user.id);
          if (!coachProfile || coachProfile.id !== appointment.coachId) {
            return res
              .status(403)
              .json({ message: "Not authorized to update this appointment" });
          }
        }
        // For students: Can only cancel their own appointments
        else if (user.role === "student") {
          if (user.id !== appointment.studentId) {
            return res
              .status(403)
              .json({ message: "Not authorized to update this appointment" });
          }

          // Students can only cancel appointments, not confirm or complete
          if (status !== "cancelled") {
            return res
              .status(403)
              .json({ message: "Students can only cancel appointments" });
          }
        }

        const updatedAppointment = await storage.updateAppointmentStatus(
          id,
          status,
        );

        // Broadcast update when status changes
        await wsManager.notifyBookingUpdate(
          appointment.timeSlotId,
          appointment.date,
        );

        res.json(updatedAppointment);
      } catch (error) {
        console.error("Error updating appointment status:", error);
        res
          .status(500)
          .json({ message: "Failed to update appointment status" });
      }
    });

    // Track attendance for appointments
    app.patch("/api/appointments/:id/attendance", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const validatedData = updateAttendanceSchema.parse({
          ...req.body,
          appointmentId: id,
        });

        const appointment = await storage.getAppointment(id);
        if (!appointment) {
          return res.status(404).json({ message: "Appointment not found" });
        }

        const user = req.user as Express.User;

        // Only coaches can mark attendance
        if (user.role !== "coach") {
          return res
            .status(403)
            .json({ message: "Only coaches can mark attendance" });
        }

        // Verify coach owns the appointment
        const coachProfile = await storage.getCoachProfileByUserId(user.id);
        if (!coachProfile || coachProfile.id !== appointment.coachId) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this appointment" });
        }

        // Can only mark attendance for confirmed appointments
        if (appointment.status !== "confirmed") {
          return res
            .status(400)
            .json({
              message: "Can only mark attendance for confirmed appointments",
            });
        }

        const updatedAppointment = await storage.updateAppointmentAttendance(
          id,
          validatedData.attendanceStatus,
          validatedData.attendanceNotes,
        );

        res.json(updatedAppointment);
      } catch (error) {
        console.error("Error updating appointment attendance:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Invalid data", errors: error.errors });
        }
        res          .status(500)
          .json({ message: "Failed to update appointment attendance" });
      }
    });

    // Add feedback for appointments
    app.patch("/api/appointments/:id/feedback", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const id = parseInt(req.params.id);
        const validatedData = appointmentFeedbackSchema.parse({
          ...req.body,
          appointmentId: id,
        });

        const appointment = await storage.getAppointment(id);
        if (!appointment) {
          return res.status(404).json({ message: "Appointment not found" });
        }

        const user = req.user as Express.User;

        // Only students can leave feedback
        if (user.role !== "student") {
          return res
            .status(403)
            .json({ message: "Only students can leave feedback" });
        }

        // Verify student owns the appointment
        if (user.id !== appointment.studentId) {
          return res
            .status(403)
            .json({ message: "Not authorized to update this appointment" });
        }

        // Can only leave feedback for completed appointments
        if (appointment.status !== "completed") {
          return res
            .status(400)
            .json({
              message: "Can only leave feedback for completed appointments",
            });
        }

        const updatedAppointment = await storage.updateAppointmentFeedback(
          id,
          validatedData.feedbackRating,
          validatedData.feedbackComments,
        );

        res.json(updatedAppointment);
      } catch (error) {
        console.error("Error updating appointment feedback:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Invalid data", errors: error.errors });
        }
        res
          .status(500)
          .json({ message: "Failed to update appointment feedback" });
      }
    });

    // Get analytics for a coach
    app.get("/api/analytics/coach", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });

      try {
        const user = req.user as Express.User;

        if (user.role !== "coach") {
          return res
            .status(403)
            .json({ message: "Only coaches can access analytics" });
        }

        const coachProfile = await storage.getCoachProfileByUserId(user.id);
        if (!coachProfile) {
          return res.status(404).json({ message: "Coach profile not found" });
        }

        const analytics = await storage.getCoachAnalytics(coachProfile.id);
        res.json(analytics);
      } catch (error) {
        console.error("Error getting coach analytics:", error);
        res.status(500).json({ message: "Failed to retrieve analytics" });
      }
    });

    // Chat routes
    // Get user conversations
    app.get("/api/chat/conversations", async (req, res) => {
      console.log("Chat conversations request received");
      console.log("User authenticated:", req.isAuthenticated());
      console.log("User:", req.user);
      
      if (!req.isAuthenticated()) {
        console.log("User not authenticated for conversations request");
        return res.status(401).json({ message: "Not authenticated" });
      }
        
      try {
        const user = req.user as User;
        console.log("Loading conversations for user:", user.id, "role:", user.role);
        
        const conversations = await storage.getConversationsByUserId(user.id, user.role);
        console.log("Retrieved conversations:", conversations.length);
        
        res.json(conversations);
      } catch (error) {
        console.error("Error retrieving conversations:", error);
        res.status(500).json({ message: "Failed to retrieve conversations" });
      }
    });
    
    // Get messages for a specific conversation
    app.get("/api/chat/conversations/:id/messages", async (req, res) => {
      console.log("Chat messages request received for conversation:", req.params.id);
      console.log("User authenticated:", req.isAuthenticated());
      console.log("User:", req.user);
      
      if (!req.isAuthenticated()) {
        console.log("User not authenticated for messages request");
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      try {
        const user = req.user as User;
        const conversationId = parseInt(req.params.id);
        
        if (isNaN(conversationId)) {
          console.log("Invalid conversation ID:", req.params.id);
          return res.status(400).json({ message: "Invalid conversation ID" });
        }
        
        // Verify this user has access to this conversation
        const conversation = await storage.getChatConversation(conversationId);
        
        if (!conversation) {
          console.log("Conversation not found:", conversationId);
          return res.status(404).json({ message: "Conversation not found" });
        }
        
        console.log("Found conversation:", conversation);
        
        // If user is a coach, verify they are the coach for this conversation
        if (user.role === "coach") {
          const coachProfile = await storage.getCoachProfileByUserId(user.id);
          if (!coachProfile || coachProfile.id !== conversation.coachId) {
            console.log("Coach not authorized for conversation:", { userId: user.id, coachId: conversation.coachId });
            return res.status(403).json({ message: "Not authorized to access this conversation" });
          }
        } 
        // If user is a student, verify they are the student for this conversation
        else if (user.role === "student") {
          if (user.id !== conversation.studentId) {
            console.log("Student not authorized for conversation:", { userId: user.id, studentId: conversation.studentId });
            return res.status(403).json({ message: "Not authorized to access this conversation" });
          }
        }
        
        // Get messages
        const messages = await storage.getChatMessagesByConversationId(conversationId);
        console.log("Retrieved messages:", messages.length);
        
        // Mark messages as read for this user
        await storage.markMessagesAsRead(conversationId, user.id);
        
        res.json(messages);
      } catch (error) {
        console.error("Error retrieving messages:", error);
        res.status(500).json({ message: "Failed to retrieve messages" });
      }
    });
    
    // Create a new conversation
    app.post("/api/chat/conversations", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });
      
      try {
        const user = req.user as User;
        const validatedData = insertChatConversationSchema.parse(req.body);
        
        // Verify the user has permission to create this conversation
        if (user.role === "student") {
          // Students can only create conversations where they are the student
          if (user.id !== validatedData.studentId) {
            return res.status(403).json({ message: "Can only create conversations for yourself" });
          }
        } else if (user.role === "coach") {
          // Coaches can only create conversations where they are the coach
          const coachProfile = await storage.getCoachProfileByUserId(user.id);
          if (!coachProfile || coachProfile.id !== validatedData.coachId) {
            return res.status(403).json({ message: "Can only create conversations for yourself" });
          }
        }
        
        // Check if conversation already exists
        const userConversations = await storage.getConversationsByUserId(user.id, user.role);
        const existingConversation = userConversations.find(c => 
          c.coachId === validatedData.coachId && c.studentId === validatedData.studentId
        );
        
        if (existingConversation) {
          return res.json(existingConversation);
        }
        
        // Create conversation
        const conversation = await storage.createChatConversation(validatedData);
        res.status(201).json(conversation);
      } catch (error) {
        console.error("Error creating conversation:", error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({ message: "Invalid data", errors: error.errors });
        }
        res.status(500).json({ message: "Failed to create conversation" });
      }
    });
    
    // Send a message
    app.post("/api/chat/conversations/:id/messages", async (req, res) => {
      if (!req.isAuthenticated())
        return res.status(401).json({ message: "Not authenticated" });
      
      try {
        const user = req.user as User;
        const conversationId = parseInt(req.params.id);
        
        // Verify this user has access to this conversation
        const conversation = await storage.getChatConversation(conversationId);
        
        if (!conversation) {
          return res.status(404).json({ message: "Conversation not found" });
        }
        
        // Verify the user has permission to send messages in this conversation
        let hasPermission = false;
        
        if (user.role === "coach") {
          const coachProfile = await storage.getCoachProfileByUserId(user.id);
          if (coachProfile && coachProfile.id === conversation.coachId) {
            hasPermission = true;
          }
        } else if (user.role === "student") {
          if (user.id === conversation.studentId) {
            hasPermission = true;
          }
        }
        
        if (!hasPermission) {
          return res.status(403).json({ message: "Not authorized to send messages in this conversation" });
        }
        
        // Create and validate message data
        const messageData = insertChatMessageSchema.parse({
          ...req.body,
          conversationId,
          senderId: user.id,
          isRead: false
        });
        
        // Save message
        const message = await storage.createChatMessage(messageData);
        
        // Notify users via WebSocket
        await wsManager.notifyChatMessage(conversationId, message);
        
        res.status(201).json(message);
      } catch (error) {
        console.error("Error sending message:", error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({ message: "Invalid data", errors: error.errors });
        }
        res.status(500).json({ message: "Failed to send message" });
      }
    });

    console.log("Basic routes setup complete");

    // Admin settings routes
    console.log("Setting up admin settings routes...");

    // Get all admin settings
    app.get("/api/admin/settings", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Verify user is an admin
      if ((req.user as Express.User).role !== "admin") {
        return res.status(403).json({ message: "Not authorized" });
      }

      try {
        const settings = await storage.getAllAdminSettings();
        res.json(settings);
      } catch (error) {
        console.error("Error getting admin settings:", error);
        res.status(500).json({ message: "Failed to retrieve admin settings" });
      }
    });

    // Get a specific admin setting
    app.get("/api/admin/settings/:key", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Verify user is an admin
      if ((req.user as Express.User).role !== "admin") {
        return res.status(403).json({ message: "Not authorized" });
      }

      try {
        const key = req.params.key;
        const setting = await storage.getAdminSetting(key);

        if (!setting) {
          return res.status(404).json({ message: "Setting not found" });
        }

        res.json(setting);
      } catch (error) {
        console.error(`Error getting admin setting ${req.params.key}:`, error);
        res.status(500).json({ message: "Failed to retrieve admin setting" });
      }
    });

    // Create a new admin setting
    app.post("/api/admin/settings", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Verify user is an admin
      if ((req.user as Express.User).role !== "admin") {
        return res.status(403).json({ message: "Not authorized" });
      }

      try {
        const validatedData = insertAdminSettingSchema.parse({
          ...req.body,
          updatedBy: (req.user as Express.User).id,
        });

        // Check if setting already exists
        const existingSetting = await storage.getAdminSetting(validatedData.key);
        if (existingSetting) {
          return res.status(409).json({ message: "Setting already exists" });
        }

        const setting = await storage.createAdminSetting(validatedData);
        res.status(201).json(setting);
      } catch (error) {
        console.error("Error creating admin setting:", error);
        if (error instanceof z.ZodError) {
          return res.status(400).json({ message: "Invalid data", errors: error.errors });
        }
        res.status(500).json({ message: "Failed to create admin setting" });
      }
    });

    // Update an admin setting
    app.patch("/api/admin/settings/:key", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Verify user is an admin
      if ((req.user as Express.User).role !== "admin") {
        return res.status(403).json({ message: "Not authorized" });
      }

      try {
        const key = req.params.key;
        const { value } = req.body;

        if (value === undefined) {
          return res.status(400).json({ message: "Value is required" });
        }

        // Check if setting exists
        const existingSetting = await storage.getAdminSetting(key);
        if (!existingSetting) {
          return res.status(404).json({ message: "Setting not found" });
        }

        const updatedSetting = await storage.updateAdminSetting(
          key, 
          value.toString(), 
          (req.user as Express.User).id
        );

        res.json(updatedSetting);
      } catch (error) {
        console.error(`Error updating admin setting ${req.params.key}:`, error);
        res.status(500).json({ message: "Failed to update admin setting" });
      }
    });

    // Delete an admin setting
    app.delete("/api/admin/settings/:key", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Verify user is an admin
      if ((req.user as Express.User).role !== "admin") {
        return res.status(403).json({ message: "Not authorized" });
      }

      try {
        const key = req.params.key;

        // Check if setting exists
        const existingSetting = await storage.getAdminSetting(key);
        if (!existingSetting) {
          return res.status(404).json({ message: "Setting not found" });
        }

        const success = await storage.deleteAdminSetting(key);
        if (success) {
          res.status(204).send();
        } else {
          res.status(500).json({ message: "Failed to delete admin setting" });
        }
      } catch (error) {
        console.error(`Error deleting admin setting ${req.params.key}:`, error);
        res.status(500).json({ message: "Failed to delete admin setting" });
      }
    });

    console.log("Admin settings routes setup complete");

    // Admin user management routes
    console.log("Setting up admin user management routes...");

    app.get("/api/admin/users", isAdmin, async (req, res) => {
      try {
        const users = await storage.getAllUsers();
        res.json(users);
      } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ message: "Failed to fetch users" });
      }
    });

    app.patch("/api/admin/users/:id", isAdmin, async (req, res) => {
      try {
        const userId = parseInt(req.params.id);
        const updateData = req.body;
        
        const updatedUser = await storage.updateUser(userId, updateData);
        if (!updatedUser) {
          return res.status(404).json({ message: "User not found" });
        }
        
        res.json(updatedUser);
      } catch (error) {
        console.error("Error updating user:", error);
        res.status(500).json({ message: "Failed to update user" });
      }
    });

    app.post("/api/admin/users/:id/reset-password", isAdmin, async (req, res) => {
      try {
        const userId = parseInt(req.params.id);
        const { newPassword } = req.body;
        
        if (!newPassword || newPassword.length < 6) {
          return res.status(400).json({ message: "Password must be at least 6 characters long" });
        }
        
        const hashedPassword = await hashPassword(newPassword);
        const updatedUser = await storage.updateUserPassword(userId, hashedPassword);
        
        if (!updatedUser) {
          return res.status(404).json({ message: "User not found" });
        }
        
        res.json({ message: "Password reset successfully" });
      } catch (error) {
        console.error("Error resetting password:", error);
        res.status(500).json({ message: "Failed to reset password" });
      }
    });

    app.post("/api/admin/users/:id/unfreeze", isAdmin, async (req, res) => {
      try {
        const userId = parseInt(req.params.id);
        
        const updatedUser = await storage.unfreezeUser(userId);
        if (!updatedUser) {
          return res.status(404).json({ message: "User not found" });
        }
        
        res.json(updatedUser);
      } catch (error) {
        console.error("Error unfreezing user:", error);
        res.status(500).json({ message: "Failed to unfreeze user" });
      }
    });

    app.post("/api/admin/users/:id/freeze", isAdmin, async (req, res) => {
      try {
        const userId = parseInt(req.params.id);
        
        const updatedUser = await storage.freezeUser(userId);
        if (!updatedUser) {
          return res.status(404).json({ message: "User not found" });
        }
        
        res.json(updatedUser);
      } catch (error) {
        console.error("Error freezing user:", error);
        res.status(500).json({ message: "Failed to freeze user" });
      }
    });

    console.log("Admin user management routes setup complete");
    
    // Credit system routes
    console.log("Setting up credit system routes...");
    
    // Get credit packages
    app.get("/api/credit-packages", async (req, res) => {
      try {
        const packages = await storage.getCreditPackages();
        res.json(packages);
      } catch (error) {
        console.error("Error fetching credit packages:", error);
        res.status(500).json({ message: "Failed to fetch credit packages" });
      }
    });

    // Get user credits
    app.get("/api/user-credits", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      try {
        const userId = (req.user as Express.User).id;
        const credits = await storage.getUserCredits(userId);
        res.json(credits);
      } catch (error) {
        console.error("Error fetching user credits:", error);
        res.status(500).json({ message: "Failed to fetch user credits" });
      }
    });

    // Get user credit transactions
    app.get("/api/user-credit-transactions", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      try {
        const userId = (req.user as Express.User).id;
        const transactions = await storage.getCreditTransactionsByUserId(userId);
        res.json(transactions);
      } catch (error) {
        console.error("Error fetching credit transactions:", error);
        res.status(500).json({ message: "Failed to fetch credit transactions" });
      }
    });

    // Purchase credits
    app.post("/api/credit-purchases", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      try {
        const userId = (req.user as Express.User).id;
        const { packageId, paymentMethod, paymentReceipt, receiptFilename } = req.body;
        
        // Validate input
        if (!packageId || !paymentMethod || !paymentReceipt) {
          return res.status(400).json({ message: "Missing required fields" });
        }
        
        // Get package details
        const creditPackage = await storage.getCreditPackage(packageId);
        if (!creditPackage) {
          return res.status(404).json({ message: "Credit package not found" });
        }
        
        // Create purchase record
        const purchase = await storage.createCreditPurchase({
          userId,
          packageId,
          credits: creditPackage.credits,
          amount: creditPackage.priceHKD,
          paymentMethod,
          paymentReceipt,
          receiptFilename,
          status: 'pending',
        });
        
        res.json(purchase);
      } catch (error) {
        console.error("Error creating credit purchase:", error);
        res.status(500).json({ message: "Failed to create credit purchase" });
      }
    });

    // Get user's credit purchases
    app.get("/api/user-credit-purchases", async (req, res) => {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      try {
        const userId = (req.user as Express.User).id;
        const purchases = await storage.getCreditPurchasesByUserId(userId);
        res.json(purchases);
      } catch (error) {
        console.error("Error fetching credit purchases:", error);
        res.status(500).json({ message: "Failed to fetch credit purchases" });
      }
    });

    // Admin: Get all credit purchases
    app.get("/api/admin/credit-purchases", isAdmin, async (req, res) => {
      try {
        const purchases = await storage.getAllCreditPurchases();
        res.json(purchases);
      } catch (error) {
        console.error("Error fetching all credit purchases:", error);
        res.status(500).json({ message: "Failed to fetch credit purchases" });
      }
    });

    // Admin: Review credit purchase
    app.patch("/api/admin/credit-purchases/:id/review", isAdmin, async (req, res) => {
      try {
        const purchaseId = parseInt(req.params.id);
        const adminId = (req.user as Express.User).id;
        const { status, reviewNotes } = req.body;
        
        // Validate input
        const validationResult = creditPurchaseReviewSchema.safeParse({ status, reviewNotes });
        if (!validationResult.success) {
          return res.status(400).json({ message: "Invalid data", errors: validationResult.error.errors });
        }
        
        // Update purchase status
        const updatedPurchase = await storage.updateCreditPurchase(purchaseId, {
          status,
          reviewNotes,
          reviewedBy: adminId,
          reviewedAt: new Date(),
        });
        
        if (!updatedPurchase) {
          return res.status(404).json({ message: "Purchase not found" });
        }
        
        // If approved, process the credit addition
        if (status === 'approved') {
          await storage.processApprovedPurchase(purchaseId, adminId);
        }
        
        res.json(updatedPurchase);
      } catch (error) {
        console.error("Error reviewing credit purchase:", error);
        res.status(500).json({ message: "Failed to review credit purchase" });
      }
    });

    // Admin: Get credit purchase receipt
    app.get("/api/admin/credit-purchases/:id/receipt", isAdmin, async (req, res) => {
      try {
        const purchaseId = parseInt(req.params.id);
        const purchase = await storage.getCreditPurchase(purchaseId);
        
        if (!purchase || !purchase.paymentReceipt) {
          return res.status(404).json({ message: "Receipt not found" });
        }
        
        res.json({ 
          receipt: purchase.paymentReceipt,
          filename: purchase.receiptFilename 
        });
      } catch (error) {
        console.error("Error fetching purchase receipt:", error);
        res.status(500).json({ message: "Failed to fetch receipt" });
      }
    });

    // Admin: Create credit package
    app.post("/api/admin/credit-packages", isAdmin, async (req, res) => {
      try {
        const { name, credits, priceHKD, discount, description, isActive } = req.body;
        
        // Validate input
        if (!name || !credits || !priceHKD) {
          return res.status(400).json({ message: "Missing required fields" });
        }
        
        const packageData = {
          name,
          credits: parseInt(credits),
          priceHKD: parseFloat(priceHKD),
          discount: parseInt(discount) || 0,
          description: description || '',
          isActive: isActive !== false,
        };
        
        const creditPackage = await storage.createCreditPackage(packageData);
        res.json(creditPackage);
      } catch (error) {
        console.error("Error creating credit package:", error);
        res.status(500).json({ message: "Failed to create credit package" });
      }
    });

    // Admin: Update credit package
    app.put("/api/admin/credit-packages/:id", isAdmin, async (req, res) => {
      try {
        const packageId = parseInt(req.params.id);
        const { name, credits, priceHKD, discount, description, isActive } = req.body;
        
        // Validate input
        if (!name || !credits || !priceHKD) {
          return res.status(400).json({ message: "Missing required fields" });
        }
        
        const packageData = {
          name,
          credits: parseInt(credits),
          priceHKD: parseFloat(priceHKD),
          discount: parseInt(discount) || 0,
          description: description || '',
          isActive: isActive !== false,
        };
        
        const creditPackage = await storage.updateCreditPackage(packageId, packageData);
        res.json(creditPackage);
      } catch (error) {
        console.error("Error updating credit package:", error);
        res.status(500).json({ message: "Failed to update credit package" });
      }
    });

    // Admin: Delete credit package
    app.delete("/api/admin/credit-packages/:id", isAdmin, async (req, res) => {
      try {
        const packageId = parseInt(req.params.id);
        await storage.deleteCreditPackage(packageId);
        res.json({ message: "Credit package deleted successfully" });
      } catch (error) {
        console.error("Error deleting credit package:", error);
        res.status(500).json({ message: "Failed to delete credit package" });
      }
    });

    console.log("Credit system routes setup complete");
    
        // For now, we will comment out the admin notifications until the storage methods are implemented
    /*
    console.log("Setting up admin notification routes...");
    
    // Get all admin notifications
    app.get("/api/admin/notifications", isAdmin, async (req, res) => {
      try {
        const notifications = await storage.getAdminNotifications();
        res.json(notifications);
      } catch (error) {
        console.error("Error fetching admin notifications:", error);
        res.status(500).json({ message: "Error fetching admin notifications" });
      }
    });

    // Mark a notification as read
    app.patch("/api/admin/notifications/:id/read", isAdmin, async (req, res) => {
      try {
        const notificationId = parseInt(req.params.id);
        const success = await storage.markNotificationAsRead(notificationId);
        
        if (!success) {
          return res.status(404).json({ message: "Notification not found" });
        }
        
        res.json({ success: true });
      } catch (error) {
        console.error("Error marking notification as read:", error);
        res.status(500).json({ message: "Error marking notification as read" });
      }
    });
    
    console.log("Admin notification routes setup complete");
    */
    
    // Setup coach membership routes
    console.log("Setting up coach membership routes...");
    setupCoachMembershipRoutes(app);
    console.log("Coach membership routes setup complete");
    
    // Setup coach verification routes
    console.log("Setting up coach verification routes...");
    setupCoachVerificationRoutes(app);
    console.log("Coach verification routes setup complete");
    
    console.log("Server initialization completed successfully");

    return httpServer;
  } catch (error) {
    console.error("Error in registerRoutes:", error);
    throw error;
  }
}

// Setup coach verification routes
function setupCoachVerificationRoutes(app: Express) {
  // Check if username is available
  app.get("/api/check-username", async (req, res) => {
    try {
      const { username } = req.query;
      
      if (!username || typeof username !== 'string') {
        return res.status(400).json({ 
          available: false,
          message: "Please enter a username" 
        });
      }
      
      // Check if username exists in users table
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(200).json({ 
          available: false,
          message: "This username is already taken" 
        });
      }
      
      // Direct DB check for pending coach registrations
      const { pool } = await import('./db');
      const pendingResult = await pool.query(
        "SELECT * FROM coach_registration_forms WHERE username = $1", 
        [username]
      );
      
      if (pendingResult.rows && pendingResult.rows.length > 0) {
        return res.status(200).json({ 
          available: false,
          message: "This username is pending verification" 
        });
      }
      
      // Username is available
      return res.status(200).json({ 
        available: true,
        message: "Username is available" 
      });
    } catch (error) {
      console.error("Error checking username availability:", error);
      return res.status(200).json({ 
        available: false,
        message: "Error checking username. Please try a different one." 
      });
    }
  });
  
  // Coach registration form submission endpoint
  app.post("/api/coach-registration", async (req, res) => {
    try {
      const { username, password, ...formData } = req.body;
      console.log("Received coach registration form:", { username, ...formData });
      
      // Check if username already exists in users table
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser && existingUser.role !== 'pending_coach') {
        return res.status(409).json({
          message: "Username already exists",
          field: "username"
        });
      }
      
      // Get hashPassword function directly from the auth module
      const hashPassword = (await import('./auth')).hashPassword;
      // Hash the password before storing
      const hashedPassword = await hashPassword(password);
      
      // Create temporary user first to get an ID
      const tempUser = await storage.createUser({
        username,
        password: hashedPassword,
        role: 'pending_coach'
      });
      
      console.log(`Created temporary user: ID=${tempUser.id}, Username=${tempUser.username}, Role=${tempUser.role}`);
      
      // Using direct SQL to ensure we match database column names exactly
      const query = `
        INSERT INTO coach_registration_forms (
          name, 
          coach_id,
          username,
          date_of_birth, 
          bio, 
          years_experience, 
          experience_level, 
          achievements, 
          qualifications, 
          status, 
          submitted_at
        ) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `;
      
      const values = [
        formData.name,
        tempUser.id,
        username, // Store the username in the form
        formData.date_of_birth ? new Date(formData.date_of_birth) : null,
        formData.bio || null,
        formData.years_experience || null,
        formData.experience_level || null,
        formData.achievements || null,
        JSON.stringify(formData.qualifications || {}),
        'pending',
        new Date()
      ];
      
      const { pool } = await import('./db');
      const result = await pool.query(query, values);
      
      if (!result.rows || result.rows.length === 0) {
        // If form creation failed, clean up the temporary user
        await pool.query("DELETE FROM users WHERE id = $1", [tempUser.id]);
        throw new Error("Failed to create coach registration form");
      }
      
      const form = result.rows[0];
      console.log(`Coach registration form submitted: ID=${form.id}, Name=${form.name}, Status=${form.status}`);
      
      // Notify admins about the new coach registration
      try {
        const adminUsers = await storage.getUsersByRole('admin');
        if (adminUsers.length > 0) {
          console.log(`Notifying ${adminUsers.length} admins about new coach registration form: ${username}`);
          
          // Here you would send notifications to admins (email, in-app, etc.)
          // For now, we'll just log it
        }
      } catch (error) {
        console.error('Failed to send admin notifications:', error);
        // Don't fail the registration if notification fails
      }
      
      // Send success response (only once)
      res.status(201).json({ 
        message: "Coach registration form submitted successfully",
        formId: form.id
      });
    } catch (error) {
      console.error("Error submitting coach registration form:", error);
      res.status(500).json({ message: "Failed to submit registration form" });
    }
  });
  
  // Admin routes for managing coach registration forms
  
  // Get all coach registration forms
  app.get("/api/admin/coach-registration-forms", isAdmin, async (req, res) => {
    try {
      const forms = await storage.getCoachRegistrationForms();
      res.json(forms);
    } catch (error) {
      console.error("Error getting coach registration forms:", error);
      res.status(500).json({ message: "Failed to retrieve coach registration forms" });
    }
  });
  
  // Get a specific coach registration form
  app.get("/api/admin/coach-registration-forms/:id", isAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const form = await storage.getCoachRegistrationForm(id);
      
      if (!form) {
        return res.status(404).json({ message: "Coach registration form not found" });
      }
      
      res.json(form);
    } catch (error) {
      console.error("Error getting coach registration form:", error);
      res.status(500).json({ message: "Failed to retrieve coach registration form" });
    }
  });
  
  // Approve a coach registration form
  app.post("/api/admin/coach-registration-forms/:id/approve", isAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const adminId = (req.user as any).id;
      const { notes } = req.body;
      
      const user = await storage.approveCoachRegistration(id, adminId, notes);
      
      res.json({ 
        message: "Coach registration approved successfully",
        userId: user.id,
        username: user.username
      });
    } catch (error) {
      console.error("Error approving coach registration:", error);
      res.status(500).json({ message: "Failed to approve coach registration" });
    }
  });
  
  // Reject a coach registration form
  app.post("/api/admin/coach-registration-forms/:id/reject", isAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const adminId = (req.user as any).id;
      const { notes } = req.body;
      
      const form = await storage.rejectCoachRegistration(id, adminId, notes);
      
      res.json({ 
        message: "Coach registration rejected successfully",
        username: form.username
      });
    } catch (error) {
      console.error("Error rejecting coach registration:", error);
      res.status(500).json({ message: "Failed to reject coach registration" });
    }
  });
  // Get all unverified coaches
  app.get("/api/admin/coaches/unverified", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // Verify user is an admin
    if ((req.user as Express.User).role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    try {
      // Get all coach profiles
      const allCoaches = await storage.getAllCoachProfiles();
      
      // Filter unverified coaches
      const unverifiedCoaches = allCoaches.filter(
        coach => !coach.isVerified && coach.verificationStatus === "pending"
      );
      
      // Add user info to each coach
      const enhancedCoaches = await Promise.all(
        unverifiedCoaches.map(async (coach) => {
          const user = await storage.getUser(coach.userId);
          return {
            ...coach,
            username: user?.username
          };
        })
      );
      
      res.json(enhancedCoaches);
    } catch (error) {
      console.error("Error getting unverified coaches:", error);
      res.status(500).json({ message: "Failed to retrieve unverified coaches" });
    }
  });

  // Get all coaches (with verification status)
  app.get("/api/admin/coaches", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // Verify user is an admin
    if ((req.user as Express.User).role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    try {
      // Get all coach profiles
      const allCoaches = await storage.getAllCoachProfiles();
      
      // Add user info to each coach
      const enhancedCoaches = await Promise.all(
        allCoaches.map(async (coach) => {
          const user = await storage.getUser(coach.userId);
          return {
            ...coach,
            username: user?.username
          };
        })
      );
      
      res.json(enhancedCoaches);
    } catch (error) {
      console.error("Error getting coaches:", error);
      res.status(500).json({ message: "Failed to retrieve coaches" });
    }
  });

  // Update coach verification status
  app.patch("/api/admin/coaches/:id/verification", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    // Verify user is an admin
    if ((req.user as Express.User).role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    try {
      const id = parseInt(req.params.id);
      const coach = await storage.getCoachProfile(id);

      if (!coach) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      // Validate verification data
      const verificationData = coachVerificationSchema.parse({
        ...req.body,
        verifiedBy: (req.user as Express.User).id
      });

      // Update coach profile with verification data
      const updatedCoach = await storage.updateCoachProfile(id, {
        ...verificationData,
        verificationDate: verificationData.verificationStatus !== "pending" 
          ? new Date() 
          : null
      });

      if (!updatedCoach) {
        return res.status(500).json({ message: "Failed to update coach verification status" });
      }

      // Send notification email to coach (if SendGrid API key is configured)
      if (process.env.SENDGRID_API_KEY) {
        try {
          const user = await storage.getUser(coach.userId);
          if (user) {
            // In a production environment, you would use a notification service
            console.log(`Would send verification ${verificationData.verificationStatus} email to ${user.username}`);
            // Uncomment and adapt if SendGrid is set up:
            // await sendVerificationNotification(user.username, verificationData.verificationStatus, verificationData.verificationNotes);
          }
        } catch (emailError) {
          console.error("Error sending verification notification:", emailError);
          // Continue even if notification fails
        }
      }

      res.json(updatedCoach);
    } catch (error) {
      console.error("Error updating coach verification:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update coach verification status" });
    }
  });
}

// Add more detailed logging to getUserFromSession function
async function getUserFromSession(req: any): Promise<User | null> {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) {
    return null;
  }

  const sessionCookie = cookieHeader
    .split(";")
    .map((c: string) => c.trim())
    .find((c: string) => c.startsWith("coaching.sid="));

  if (!sessionCookie) {
    return null;
  }

  try {
    // Extract session ID and handle URL decoding properly
    let sessionId = sessionCookie.split("=")[1];
    
    // Handle signed cookies (remove signature if present)
    if (sessionId.startsWith("s:")) {
      sessionId = sessionId.substring(2);
      // Extract just the session ID part before the signature
      const parts = sessionId.split(".");
      if (parts.length >= 2) {
        sessionId = parts[0];
      }
    } else {
      sessionId = decodeURIComponent(sessionId);
    }

    // Get session from storage using sessionStore
    return new Promise((resolve) => {
      storage.sessionStore.get(sessionId, async (err: any, session: any) => {
        if (err || !session?.passport?.user) {
          return resolve(null);
        }

        try {
          const user = await storage.getUser(session.passport.user);
          if (!user) {
            return resolve(null);
          }

          resolve(user);
        } catch (error) {
          console.error("Error getting user:", error);
          resolve(null);
        }
      });
    });
  } catch (error) {
    console.error("Error in getUserFromSession:", error);
    return null;
  }
}

// Alternative WebSocket authentication method for production
async function authenticateWebSocket(req: any): Promise<User | null> {
  // Try session-based authentication first
  const sessionUser = await getUserFromSession(req);
  if (sessionUser) {
    return sessionUser;
  }

  // For production deployment, we'll implement a more robust fallback
  // This is a temporary solution for deployment issues
  console.log("Session-based WebSocket auth failed, using fallback authentication");
  return null;
}

// Setup coach membership routes
function setupCoachMembershipRoutes(app: Express) {
  // Get current membership for a coach
  app.get("/api/coach/membership", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    if ((req.user as Express.User).role !== "coach") {
      return res.status(403).json({ message: "Not authorized. Coach access required." });
    }

    try {
      const userId = (req.user as Express.User).id;
      const coachProfile = await storage.getCoachProfileByUserId(userId);
      
      if (!coachProfile) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      const membership = await storage.getCoachMembership(coachProfile.id);
      res.json(membership);
    } catch (error) {
      console.error("Error getting coach membership:", error);
      res.status(500).json({ message: "Error retrieving membership" });
    }
  });

  // Subscribe to a membership plan
  app.post("/api/coach/membership/subscribe", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    if ((req.user as Express.User).role !== "coach") {
      return res.status(403).json({ message: "Not authorized. Coach access required." });
    }

    try {
      const userId = (req.user as Express.User).id;
      const coachProfile = await storage.getCoachProfileByUserId(userId);
      
      if (!coachProfile) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      const { planType, paymentMethod, paymentReceipt } = req.body;

      // Validate required fields
      if (!planType || !paymentMethod || !paymentReceipt) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Check if coach already has an active membership
      const existingMembership = await storage.getCoachMembership(coachProfile.id);
      if (existingMembership && existingMembership.status === "active") {
        return res.status(400).json({ message: "You already have an active membership" });
      }

      // Create new membership
      const membership = await storage.createCoachMembership({
        coachId: coachProfile.id,
        planType,
        status: "active",
        startDate: new Date(),
        paymentMethod,
        paymentReceipt,
      });

      res.json(membership);
    } catch (error) {
      console.error("Error creating membership:", error);
      res.status(500).json({ message: "Error creating membership" });
    }
  });

  // Update membership plan
  app.patch("/api/coach/membership", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    if ((req.user as Express.User).role !== "coach") {
      return res.status(403).json({ message: "Not authorized. Coach access required." });
    }

    try {
      const userId = (req.user as Express.User).id;
      const coachProfile = await storage.getCoachProfileByUserId(userId);
      
      if (!coachProfile) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      const membership = await storage.getCoachMembership(coachProfile.id);
      if (!membership) {
        return res.status(404).json({ message: "Membership not found" });
      }

      const updatedMembership = await storage.updateCoachMembership(membership.id, req.body);
      res.json(updatedMembership);
    } catch (error) {
      console.error("Error updating membership:", error);
      res.status(500).json({ message: "Error updating membership" });
    }
  });
}