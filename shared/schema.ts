import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User table - common for coach, student, and admin
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull(), // 'coach', 'student', or 'admin'
  isActive: boolean("is_active").default(true), // Account active status
  isFrozen: boolean("is_frozen").default(false), // Account frozen due to failed login attempts
  failedLoginAttempts: integer("failed_login_attempts").default(0), // Count of failed login attempts
  lastFailedLogin: timestamp("last_failed_login"), // Timestamp of last failed login
  frozenAt: timestamp("frozen_at"), // When account was frozen
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  role: true,
});

// Schema for user management operations
export const updateUserSchema = z.object({
  username: z.string().min(3).optional(),
  role: z.enum(['admin', 'coach', 'student']).optional(),
  isActive: z.boolean().optional(),
  isFrozen: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(6),
});

// Password reset tokens table
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  used: boolean("used").default(false),
});

export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).pick({
  userId: true,
  token: true,
  expiresAt: true,
});

export const requestPasswordResetSchema = z.object({
  username: z.string().min(1, "Username is required"),
});

export const resetPasswordWithTokenSchema = z.object({
  token: z.string().min(1, "Token is required"),
  newPassword: z.string()
    .min(8, "Password must be at least 8 characters long")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^a-zA-Z0-9]/, "Password must contain at least one special character (!@#$%^&*)")
    .max(100, "Password must not exceed 100 characters"),
});

// Define a qualification document structure
export const qualificationDocumentSchema = z.object({
  skill: z.string(),
  fileName: z.string(),
  fileType: z.string(),
  fileData: z.string(), // Base64 encoded data
  uploadedAt: z.string()
});

export type QualificationDocument = z.infer<typeof qualificationDocumentSchema>;

// Define payment method document structure
export const paymentMethodDocumentSchema = z.object({
  type: z.enum(['Payme', 'FPS']),
  fileName: z.string(),
  fileType: z.string(),
  fileData: z.string(), // Base64 encoded data for QR code
  uploadedAt: z.string()
});

export type PaymentMethodDocument = z.infer<typeof paymentMethodDocumentSchema>;

// Coach profiles
export const coachProfiles = pgTable("coach_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  bio: text("bio"),
  skills: text("skills").array(),
  studentsPerSlot: integer("students_per_slot").default(1),
  avgRating: integer("avg_rating").default(0), // Average rating (0-500, divide by 100 to get 0-5 with 1 decimal place)
  totalRatings: integer("total_ratings").default(0), // Total number of ratings received
  isVerified: boolean("is_verified").default(false), // Verification status
  verificationStatus: text("verification_status").default("pending"), // pending, approved, rejected
  verifiedBy: integer("verified_by").references(() => users.id), // Admin who verified the coach
  verificationDate: timestamp("verification_date"), // When verification occurred
  verificationNotes: text("verification_notes"), // Any notes from verification process
  qualificationDocs: jsonb("qualification_docs").array(), // Array of qualification documents
  paymentMethods: text("payment_methods").array(), // Array of payment method types ('Payme', 'FPS')
  paymentMethodDocs: jsonb("payment_method_docs").array(), // Array of payment method QR codes
});

export const insertCoachProfileSchema = createInsertSchema(coachProfiles).pick({
  userId: true,
  name: true,
  bio: true,
  skills: true,
  studentsPerSlot: true,
  isVerified: true,
  verificationStatus: true,
  verifiedBy: true,
  verificationDate: true,
  verificationNotes: true,
  paymentMethods: true,
  qualificationDocs: true,
  paymentMethodDocs: true,
});

// Schema for coach verification update
export const coachVerificationSchema = z.object({
  isVerified: z.boolean(),
  verificationStatus: z.enum(['pending', 'approved', 'rejected']),
  verificationNotes: z.string().optional(),
  verifiedBy: z.number(),
});

// Schedule availability
export const timeSlots = pgTable("time_slots", {
  id: serial("id").primaryKey(),
  coachId: integer("coach_id").notNull().references(() => coachProfiles.id),
  date: text("date"), // YYYY-MM-DD format for specific dates
  dayOfWeek: integer("day_of_week"), // 0-6 (Sunday-Saturday) for recurring slots
  startTime: text("start_time").notNull(), // Format: "HH:MM"
  endTime: text("end_time").notNull(),     // Format: "HH:MM"
  isAvailable: boolean("is_available").default(true),
  isRecurring: boolean("is_recurring").default(false), // Is this a recurring slot?
  skill: text("skill").notNull(), // Add skill field
  price: integer("price"), // Price in cents
  location: text("location"), // Physical location or virtual link
});

export const insertTimeSlotSchema = createInsertSchema(timeSlots).pick({
  coachId: true,
  date: true,
  dayOfWeek: true,
  startTime: true,
  endTime: true,
  isAvailable: true,
  isRecurring: true,
  skill: true,
  price: true,
  location: true,
});

// Define payment receipt document structure
export const paymentReceiptSchema = z.object({
  method: z.enum(['Payme', 'FPS', 'Credit']),
  fileName: z.string(),
  fileType: z.string(),
  fileData: z.string(), // Base64 encoded data for receipt
  uploadedAt: z.string()
});

// Define the type for paymentMethod field
export const paymentMethodEnum = z.enum(['Payme', 'FPS', 'Credit']);

export type PaymentReceipt = z.infer<typeof paymentReceiptSchema>;

// Appointments
export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  coachId: integer("coach_id").notNull().references(() => coachProfiles.id),
  studentId: integer("student_id").notNull().references(() => users.id),
  timeSlotId: integer("time_slot_id").notNull().references(() => timeSlots.id),
  date: text("date").notNull(), // YYYY-MM-DD format
  notes: text("notes"),
  status: text("status").notNull().default("pending"), // pending, confirmed, cancelled, completed
  attendanceStatus: text("attendance_status"), // present, absent, late, excused
  attendanceNotes: text("attendance_notes"),
  feedbackRating: integer("feedback_rating"), // 1-5 stars
  feedbackComments: text("feedback_comments"),
  paymentMethod: text("payment_method").$type<"Payme" | "FPS" | "Credit">(), // Payme, FPS, Credit
  paymentReceipt: jsonb("payment_receipt").$type<PaymentReceipt>(), // Stores receipt document
});

export const insertAppointmentSchema = createInsertSchema(appointments).pick({
  coachId: true,
  studentId: true,
  timeSlotId: true,
  date: true,
  notes: true,
  status: true,
  paymentMethod: true,
  paymentReceipt: true,
});

// Schema for updating appointment attendance
export const updateAttendanceSchema = z.object({
  appointmentId: z.number(),
  attendanceStatus: z.enum(["present", "absent", "late", "excused"]),
  attendanceNotes: z.string().optional(),
});

// Schema for adding feedback to appointments
export const appointmentFeedbackSchema = z.object({
  appointmentId: z.number(),
  feedbackRating: z.number().min(1).max(5),
  feedbackComments: z.string().optional(),
});

// Coach memberships
export const coachMemberships = pgTable("coach_memberships", {
  id: serial("id").primaryKey(),
  coachId: integer("coach_id").notNull().references(() => coachProfiles.id),
  planType: text("plan_type").notNull(), // 'basic' or 'premium'
  status: text("status").notNull().default("active"), // active, cancelled, expired
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  paymentMethod: text("payment_method").$type<"Payme" | "FPS">(),
  paymentReceipt: jsonb("payment_receipt").$type<PaymentReceipt>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCoachMembershipSchema = createInsertSchema(coachMemberships).pick({
  coachId: true,
  planType: true,
  status: true,
  startDate: true,
  endDate: true,
  paymentMethod: true,
  paymentReceipt: true,
});

// Admin settings
export const adminSettings = pgTable("admin_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  updatedBy: integer("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdminSettingSchema = createInsertSchema(adminSettings).pick({
  key: true,
  value: true,
  description: true,
  updatedBy: true,
});

// User credits balance
export const userCredits = pgTable("user_credits", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  balance: integer("balance").notNull().default(0), // Current credit balance
  totalPurchased: integer("total_purchased").default(0), // Total credits purchased
  totalSpent: integer("total_spent").default(0), // Total credits spent
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Credit packages/tiers
export const creditPackages = pgTable("credit_packages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(), // Basic, Standard, Premium, Deluxe
  credits: integer("credits").notNull(), // Number of credits in package
  priceHKD: integer("price_hkd").notNull(), // Price in HKD cents
  discount: integer("discount").default(0), // Discount percentage
  description: text("description"), // Package description
  isActive: boolean("is_active").default(true), // Whether package is available
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Credit purchases
export const creditPurchases = pgTable("credit_purchases", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  packageId: integer("package_id").notNull().references(() => creditPackages.id),
  credits: integer("credits").notNull(), // Number of credits purchased
  amount: integer("amount").notNull(), // Amount paid in HKD cents
  paymentMethod: text("payment_method").notNull(), // 'payme' or 'fps'
  paymentReceipt: text("payment_receipt"), // Base64 encoded receipt image
  receiptFilename: text("receipt_filename"), // Original filename
  status: text("status").notNull().default("pending"), // 'pending', 'approved', 'rejected'
  reviewedBy: integer("reviewed_by").references(() => users.id), // Admin who reviewed
  reviewedAt: timestamp("reviewed_at"), // When reviewed
  reviewNotes: text("review_notes"), // Admin notes
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Credit transactions (history of credits spent/earned)
export const creditTransactions = pgTable("credit_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  type: text("type").notNull(), // 'purchase', 'spend', 'refund'
  amount: integer("amount").notNull(), // Credits amount (positive for earn, negative for spend)
  balanceAfter: integer("balance_after").notNull(), // Balance after transaction
  description: text("description").notNull(), // Transaction description
  relatedId: integer("related_id"), // ID of related record (purchase, appointment, etc.)
  relatedType: text("related_type"), // Type of related record
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for credits
export const insertUserCreditsSchema = createInsertSchema(userCredits).pick({
  userId: true,
  balance: true,
  totalPurchased: true,
  totalSpent: true,
});

export const insertCreditPackageSchema = createInsertSchema(creditPackages).pick({
  name: true,
  credits: true,
  priceHKD: true,
  discount: true,
  description: true,
  isActive: true,
});

export const insertCreditPurchaseSchema = createInsertSchema(creditPurchases).pick({
  userId: true,
  packageId: true,
  credits: true,
  amount: true,
  paymentMethod: true,
  paymentReceipt: true,
  receiptFilename: true,
  status: true,
  reviewedBy: true,
  reviewedAt: true,
  reviewNotes: true,
});

export const insertCreditTransactionSchema = createInsertSchema(creditTransactions).pick({
  userId: true,
  type: true,
  amount: true,
  balanceAfter: true,
  description: true,
  relatedId: true,
  relatedType: true,
});

// Schema for credit purchase review
export const creditPurchaseReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  reviewNotes: z.string().optional(),
});

// Type definitions
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type CoachProfile = typeof coachProfiles.$inferSelect;
export type InsertCoachProfile = z.infer<typeof insertCoachProfileSchema>;

export type TimeSlot = typeof timeSlots.$inferSelect;
export type InsertTimeSlot = z.infer<typeof insertTimeSlotSchema>;

export type CoachMembership = typeof coachMemberships.$inferSelect;
export type InsertCoachMembership = z.infer<typeof insertCoachMembershipSchema>;

export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;

// Chat conversations
export const chatConversations = pgTable("chat_conversations", {
  id: serial("id").primaryKey(),
  coachId: integer("coach_id").notNull().references(() => coachProfiles.id),
  studentId: integer("student_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertChatConversationSchema = createInsertSchema(chatConversations).pick({
  coachId: true,
  studentId: true,
});

// Chat messages
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => chatConversations.id),
  senderId: integer("sender_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).pick({
  conversationId: true,
  senderId: true,
  content: true,
  isRead: true,
});

export type AdminSetting = typeof adminSettings.$inferSelect;
export type InsertAdminSetting = z.infer<typeof insertAdminSettingSchema>;

export type UserCredits = typeof userCredits.$inferSelect;
export type InsertUserCredits = z.infer<typeof insertUserCreditsSchema>;

export type CreditPackage = typeof creditPackages.$inferSelect;
export type InsertCreditPackage = z.infer<typeof insertCreditPackageSchema>;

export type CreditPurchase = typeof creditPurchases.$inferSelect;
export type InsertCreditPurchase = z.infer<typeof insertCreditPurchaseSchema>;

export type CreditTransaction = typeof creditTransactions.$inferSelect;
export type InsertCreditTransaction = z.infer<typeof insertCreditTransactionSchema>;

// Coach registration forms (pending coach applications)
export const coachRegistrationForms = pgTable("coach_registration_forms", {
  id: serial("id").primaryKey(),
  coachId: integer("coach_id"), // This may be null until approval
  username: text("username"), // Added username field to store pending username
  name: text("name").notNull(),
  dateOfBirth: timestamp("date_of_birth"), // Changed to timestamp as DB uses 'date'
  bio: text("bio"),
  yearsExperience: integer("years_experience"), // Note: The DB uses years_experience not yearsOfExperience
  experienceLevel: text("experience_level"),
  achievements: text("achievements"), // Note: DB uses 'achievements' (plural)
  qualifications: jsonb("qualifications"), // Changed from array to match DB
  profilePhotoPath: text("profile_photo_path"),
  submittedAt: timestamp("submitted_at").defaultNow(), // Changed from submitDate to submittedAt
  status: text("status").default("pending"), // pending, approved, rejected
  reviewedBy: integer("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"), // Changed from reviewDate to reviewedAt
  reviewNotes: text("review_notes"),
});

export const insertCoachRegistrationFormSchema = createInsertSchema(coachRegistrationForms)
  .pick({
    coachId: true,
    name: true,
    dateOfBirth: true,
    bio: true,
    yearsExperience: true,
    experienceLevel: true,
    achievements: true,
    qualifications: true,
    profilePhotoPath: true,
    status: true,
  })
  .extend({
    username: z.string().min(3),
    password: z.string().min(6)
  });

// Admin notifications
export const adminNotifications = pgTable("admin_notifications", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // coach_registration, system_alert, etc.
  message: text("message").notNull(),
  read: boolean("read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  data: jsonb("data"), // Additional data related to the notification
});

export const insertAdminNotificationSchema = createInsertSchema(adminNotifications).pick({
  type: true,
  message: true,
  read: true,
  data: true,
});

export type ChatConversation = typeof chatConversations.$inferSelect;
export type InsertChatConversation = z.infer<typeof insertChatConversationSchema>;

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

export type CoachRegistrationForm = typeof coachRegistrationForms.$inferSelect;
export type InsertCoachRegistrationForm = z.infer<typeof insertCoachRegistrationFormSchema>;

export type AdminNotification = typeof adminNotifications.$inferSelect;
export type InsertAdminNotification = z.infer<typeof insertAdminNotificationSchema>;

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;