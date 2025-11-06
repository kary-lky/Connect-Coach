import { 
  User, InsertUser, 
  CoachProfile, InsertCoachProfile,
  TimeSlot, InsertTimeSlot,
  Appointment, InsertAppointment,
  AdminSetting, InsertAdminSetting,
  ChatConversation, InsertChatConversation,
  ChatMessage, InsertChatMessage,
  AdminNotification, InsertAdminNotification,
  CoachRegistrationForm, InsertCoachRegistrationForm,
  UserCredits, InsertUserCredits,
  CreditPackage, InsertCreditPackage,
  CreditPurchase, InsertCreditPurchase,
  CreditTransaction, InsertCreditTransaction,
  PasswordResetToken, InsertPasswordResetToken,
  CoachMembership, InsertCoachMembership
} from "@shared/schema";
import * as schema from "@shared/schema";
import session, {Store} from "express-session";
import createMemoryStore from "memorystore";
import connectPg from "connect-pg-simple";
import { eq, and, or, gte, lte, desc, not, count } from "drizzle-orm";
import { db } from "./db";

const MemoryStore = createMemoryStore(session);
const PostgresSessionStore = connectPg(session);

// Storage interface
export interface IStorage {
  // We'll implement these admin notification methods later
  /* 
  // Admin notification methods
  createAdminNotification(notification: InsertAdminNotification): Promise<AdminNotification>;
  getAdminNotifications(): Promise<AdminNotification[]>;
  markNotificationAsRead(id: number): Promise<boolean>;
  */
  
  // Analytics methods
  getCoachAnalytics(coachId: number): Promise<{
    totalAppointments: number;
    confirmedAppointments: number;
    pendingAppointments: number;
    cancelledAppointments: number;
    attendanceStats: {
      present: number;
      absent: number;
      excused: number;
    };
    incomeStats: {
      totalIncome: number;
      pendingIncome: number;
      confirmedIncome: number;
      incomeBySkill: { skill: string; income: number }[];
    };
    recentAppointments: Appointment[];
    appointmentsByDay: { day: string; count: number }[];
  }>;
  
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsersByRole(role: string): Promise<User[]>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, data: Partial<User>): Promise<User | undefined>;
  updateUserPassword(id: number, hashedPassword: string): Promise<User | undefined>;
  freezeUser(id: number): Promise<User | undefined>;
  unfreezeUser(id: number): Promise<User | undefined>;
  incrementFailedLoginAttempts(id: number): Promise<User | undefined>;
  resetFailedLoginAttempts(id: number): Promise<User | undefined>;

  // Password reset token methods
  createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markPasswordResetTokenAsUsed(token: string): Promise<boolean>;
  deleteExpiredPasswordResetTokens(): Promise<void>;

  // Coach registration form methods
  createCoachRegistrationForm(form: InsertCoachRegistrationForm): Promise<CoachRegistrationForm>;
  getCoachRegistrationForms(): Promise<CoachRegistrationForm[]>;
  getCoachRegistrationForm(id: number): Promise<CoachRegistrationForm | undefined>;
  getCoachRegistrationFormByUsername(username: string): Promise<CoachRegistrationForm | undefined>;
  updateCoachRegistrationForm(id: number, data: Partial<CoachRegistrationForm>): Promise<CoachRegistrationForm | undefined>;
  approveCoachRegistration(id: number, adminId: number, notes?: string): Promise<User>;
  rejectCoachRegistration(id: number, adminId: number, notes?: string): Promise<CoachRegistrationForm>;

  // Coach profile methods
  getCoachProfile(id: number): Promise<CoachProfile | undefined>;
  getCoachProfileByUserId(userId: number): Promise<CoachProfile | undefined>;
  getAllCoachProfiles(): Promise<CoachProfile[]>;
  createCoachProfile(profile: InsertCoachProfile): Promise<CoachProfile>;
  updateCoachProfile(id: number, profile: Partial<CoachProfile>): Promise<CoachProfile | undefined>;

  // Time slot methods
  getTimeSlotsByCoachId(coachId: number): Promise<TimeSlot[]>;
  getTimeSlotsByDateRange(coachId: number, startDate: string, endDate: string): Promise<TimeSlot[]>;
  createTimeSlot(slot: InsertTimeSlot): Promise<TimeSlot>;
  updateTimeSlot(id: number, slot: Partial<TimeSlot>): Promise<TimeSlot | undefined>;
  getTimeSlot(id: number): Promise<TimeSlot | undefined>;
  deleteTimeSlot(id: number): Promise<boolean>;

  // Appointment methods
  getAppointment(id: number): Promise<Appointment | undefined>;
  getAppointmentsByCoachId(coachId: number): Promise<Appointment[]>;
  getAppointmentsByStudentId(studentId: number): Promise<Appointment[]>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: number, appointmentData: Partial<InsertAppointment>): Promise<Appointment | undefined>;
  updateAppointmentStatus(id: number, status: string): Promise<Appointment | undefined>;
  updateAppointmentAttendance(id: number, attendanceStatus: string, attendanceNotes?: string): Promise<Appointment | undefined>;
  updateAppointmentFeedback(id: number, rating: number, comments?: string): Promise<Appointment | undefined>;

  // Admin settings methods
  getAdminSetting(key: string): Promise<AdminSetting | undefined>;
  getAllAdminSettings(): Promise<AdminSetting[]>;
  createAdminSetting(setting: InsertAdminSetting): Promise<AdminSetting>;
  updateAdminSetting(key: string, value: string, updatedBy: number): Promise<AdminSetting | undefined>;
  deleteAdminSetting(key: string): Promise<boolean>;
  
  // Chat methods
  createChatConversation(conversation: InsertChatConversation): Promise<ChatConversation>;
  getChatConversation(id: number): Promise<ChatConversation | undefined>;
  getConversationsByUserId(userId: number, userRole: string): Promise<(ChatConversation & { 
    coachName?: string; 
    studentName?: string; 
    unreadCount: number;
    lastMessage?: ChatMessage; 
  })[]>;
  
  // Chat messages methods
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getChatMessagesByConversationId(conversationId: number): Promise<ChatMessage[]>;
  markMessagesAsRead(conversationId: number, userId: number): Promise<boolean>;
  getUnreadMessageCount(conversationId: number, userId: number): Promise<number>;

  // Credit methods
  getUserCredits(userId: number): Promise<UserCredits | undefined>;
  createUserCredits(credits: InsertUserCredits): Promise<UserCredits>;
  updateUserCredits(userId: number, data: Partial<UserCredits>): Promise<UserCredits | undefined>;
  
  // Credit package methods
  getCreditPackages(): Promise<CreditPackage[]>;
  getCreditPackage(id: number): Promise<CreditPackage | undefined>;
  createCreditPackage(packageData: InsertCreditPackage): Promise<CreditPackage>;
  updateCreditPackage(id: number, data: Partial<CreditPackage>): Promise<CreditPackage | undefined>;
  deleteCreditPackage(id: number): Promise<boolean>;
  
  // Credit purchase methods
  createCreditPurchase(purchase: InsertCreditPurchase): Promise<CreditPurchase>;
  getCreditPurchase(id: number): Promise<CreditPurchase | undefined>;
  getCreditPurchasesByUserId(userId: number): Promise<CreditPurchase[]>;
  getAllCreditPurchases(): Promise<CreditPurchase[]>;
  updateCreditPurchase(id: number, data: Partial<CreditPurchase>): Promise<CreditPurchase | undefined>;
  
  // Credit transaction methods
  createCreditTransaction(transaction: InsertCreditTransaction): Promise<CreditTransaction>;
  getCreditTransactionsByUserId(userId: number): Promise<CreditTransaction[]>;
  
  // Credit operations
  processApprovedPurchase(purchaseId: number, adminId: number): Promise<boolean>;
  spendCredits(userId: number, amount: number, description: string, relatedId?: number, relatedType?: string): Promise<boolean>;

  // Coach membership methods
  getCoachMembership(coachId: number): Promise<CoachMembership | undefined>;
  createCoachMembership(membership: InsertCoachMembership): Promise<CoachMembership>;
  updateCoachMembership(id: number, data: Partial<CoachMembership>): Promise<CoachMembership | undefined>;

  sessionStore: Store;
}

// In-memory implementation
export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private coachProfiles: Map<number, CoachProfile>;
  private timeSlots: Map<number, TimeSlot>;
  private appointments: Map<number, Appointment>;
  private adminSettings: Map<string, AdminSetting>;
  private chatConversations: Map<number, ChatConversation>;
  private chatMessages: Map<number, ChatMessage>;
  private adminNotifications: Map<number, AdminNotification>;
  private coachRegistrationForms: Map<number, CoachRegistrationForm>;
  private coachMemberships: Map<number, CoachMembership>;
  
  sessionStore: Store;
  
  private userIdCounter: number;
  private coachProfileIdCounter: number;
  private timeSlotIdCounter: number;
  private appointmentIdCounter: number;
  private adminSettingIdCounter: number;
  private chatConversationIdCounter: number;
  private chatMessageIdCounter: number;
  private adminNotificationIdCounter: number;
  private coachRegistrationFormIdCounter: number;
  private coachMembershipIdCounter: number;

  constructor() {
    this.users = new Map();
    this.coachProfiles = new Map();
    this.timeSlots = new Map();
    this.appointments = new Map();
    this.adminSettings = new Map();
    this.chatConversations = new Map();
    this.chatMessages = new Map();
    this.adminNotifications = new Map();
    this.coachRegistrationForms = new Map();
    this.coachMemberships = new Map();
    
    this.userIdCounter = 1;
    this.coachProfileIdCounter = 1;
    this.timeSlotIdCounter = 1;
    this.appointmentIdCounter = 1;
    this.adminSettingIdCounter = 1;
    this.chatConversationIdCounter = 1;
    this.chatMessageIdCounter = 1;
    this.adminNotificationIdCounter = 1;
    this.coachRegistrationFormIdCounter = 1;
    this.coachMembershipIdCounter = 1;
    
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
    
    // Initialize default admin settings
    this.createAdminSetting({
      key: 'platformFeePercentage',
      value: '10',
      description: 'Platform fee percentage charged on each booking',
      updatedBy: null,
    });
    
    this.createAdminSetting({
      key: 'minBookingPrice',
      value: '1000',
      description: 'Minimum booking price in cents (10 USD)',
      updatedBy: null,
    });
    
    this.createAdminSetting({
      key: 'maxBookingPrice',
      value: '100000',
      description: 'Maximum booking price in cents (1000 USD)',
      updatedBy: null,
    });
    
    this.createAdminSetting({
      key: 'allowedSkills',
      value: JSON.stringify(['Yoga', 'Boxing', 'Fitness', 'Meditation', 'Nutrition', 'Swimming', 'Tennis', 'General']),
      description: 'List of skills that coaches can offer',
      updatedBy: null,
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }
  
  async getUsersByRole(role: string): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.role === role
    );
  }

  async createUser(user: InsertUser): Promise<User> {
    const id = this.userIdCounter++;
    const newUser: User = { 
      ...user, 
      id,
      isActive: true,
      isFrozen: false,
      failedLoginAttempts: 0,
      lastFailedLogin: null,
      frozenAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(id, newUser);
    return newUser;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async updateUser(id: number, data: Partial<User>): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const updatedUser: User = { ...existingUser, ...data, updatedAt: new Date() };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async updateUserPassword(id: number, hashedPassword: string): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const updatedUser: User = { 
      ...existingUser, 
      password: hashedPassword,
      updatedAt: new Date()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async freezeUser(id: number): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const updatedUser: User = { 
      ...existingUser, 
      isFrozen: true,
      frozenAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async unfreezeUser(id: number): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const updatedUser: User = { 
      ...existingUser, 
      isFrozen: false,
      failedLoginAttempts: 0,
      frozenAt: null,
      lastFailedLogin: null,
      updatedAt: new Date()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async incrementFailedLoginAttempts(id: number): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const newAttempts = (existingUser.failedLoginAttempts || 0) + 1;
    const shouldFreeze = newAttempts >= 5;
    
    const updatedUser: User = { 
      ...existingUser, 
      failedLoginAttempts: newAttempts,
      lastFailedLogin: new Date(),
      isFrozen: shouldFreeze,
      frozenAt: shouldFreeze ? new Date() : existingUser.frozenAt,
      updatedAt: new Date()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async resetFailedLoginAttempts(id: number): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const updatedUser: User = { 
      ...existingUser, 
      failedLoginAttempts: 0,
      lastFailedLogin: null,
      updatedAt: new Date()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }
  
  // Coach registration form methods
  async createCoachRegistrationForm(form: InsertCoachRegistrationForm): Promise<CoachRegistrationForm> {
    const id = this.coachRegistrationFormIdCounter++;
    const newForm: CoachRegistrationForm = { 
      ...form, 
      id, 
      submitDate: new Date(),
      status: 'pending',
      reviewedBy: null,
      reviewDate: null,
      reviewNotes: null
    };
    this.coachRegistrationForms.set(id, newForm);
    return newForm;
  }
  
  async getCoachRegistrationForms(): Promise<CoachRegistrationForm[]> {
    return Array.from(this.coachRegistrationForms.values());
  }
  
  async getCoachRegistrationForm(id: number): Promise<CoachRegistrationForm | undefined> {
    return this.coachRegistrationForms.get(id);
  }
  
  async getCoachRegistrationFormByUsername(username: string): Promise<CoachRegistrationForm | undefined> {
    return Array.from(this.coachRegistrationForms.values()).find(
      form => form.username === username
    );
  }
  
  async updateCoachRegistrationForm(id: number, data: Partial<CoachRegistrationForm>): Promise<CoachRegistrationForm | undefined> {
    const form = this.coachRegistrationForms.get(id);
    if (!form) return undefined;
    
    const updatedForm = { ...form, ...data };
    this.coachRegistrationForms.set(id, updatedForm);
    return updatedForm;
  }
  
  async approveCoachRegistration(id: number, adminId: number, notes?: string): Promise<User> {
    // Get the registration form
    const form = await this.getCoachRegistrationForm(id);
    if (!form) {
      throw new Error(`Coach registration form with ID ${id} not found`);
    }
    
    // Update the form status
    await this.updateCoachRegistrationForm(id, {
      status: 'approved',
      reviewedBy: adminId,
      reviewDate: new Date(),
      reviewNotes: notes || 'Approved'
    });
    
    // Create the user account
    const user = await this.createUser({
      username: form.username,
      password: form.password,
      role: 'coach'
    });
    
    // Create the coach profile
    await this.createCoachProfile({
      userId: user.id,
      name: form.name,
      bio: form.bio || "",
      skills: [],
      studentsPerSlot: 1,
      isVerified: true, // Auto-verified since they went through the registration process
      verificationStatus: "approved",
      verifiedBy: adminId,
      verificationDate: new Date(),
      verificationNotes: `Approved through registration form. ${notes || ''}`,
      qualificationDocs: form.qualifications || [],
      paymentMethods: [],
      paymentMethodDocs: []
    });
    
    return user;
  }
  
  async rejectCoachRegistration(id: number, adminId: number, notes?: string): Promise<CoachRegistrationForm> {
    const form = await this.getCoachRegistrationForm(id);
    if (!form) {
      throw new Error(`Coach registration form with ID ${id} not found`);
    }
    
    const updatedForm = await this.updateCoachRegistrationForm(id, {
      status: 'rejected',
      reviewedBy: adminId,
      reviewDate: new Date(),
      reviewNotes: notes || 'Rejected'
    });
    
    return updatedForm as CoachRegistrationForm;
  }

  // Coach profile methods
  async getCoachProfile(id: number): Promise<CoachProfile | undefined> {
    return this.coachProfiles.get(id);
  }

  async getCoachProfileByUserId(userId: number): Promise<CoachProfile | undefined> {
    return Array.from(this.coachProfiles.values()).find(
      (profile) => profile.userId === userId
    );
  }

  async getAllCoachProfiles(): Promise<CoachProfile[]> {
    return Array.from(this.coachProfiles.values());
  }

  async createCoachProfile(profile: InsertCoachProfile): Promise<CoachProfile> {
    const id = this.coachProfileIdCounter++;
    const newProfile: CoachProfile = { 
      id,
      userId: profile.userId,
      name: profile.name,
      bio: profile.bio || null,
      skills: profile.skills || [],
      studentsPerSlot: profile.studentsPerSlot || 1,
      avgRating: 0,
      totalRatings: 0,
      isVerified: false,
      verificationStatus: "pending",
      verifiedBy: null,
      verificationDate: null,
      verificationNotes: null,
      qualificationDocs: profile.qualificationDocs || [],
      paymentMethods: profile.paymentMethods || [],
      paymentMethodDocs: profile.paymentMethodDocs || []
    };
    this.coachProfiles.set(id, newProfile);
    return newProfile;
  }

  async updateCoachProfile(id: number, profile: Partial<CoachProfile>): Promise<CoachProfile | undefined> {
    const existingProfile = this.coachProfiles.get(id);
    if (!existingProfile) return undefined;
    
    const updatedProfile: CoachProfile = { ...existingProfile, ...profile };
    this.coachProfiles.set(id, updatedProfile);
    return updatedProfile;
  }

  // Time slot methods
  async getTimeSlotsByCoachId(coachId: number): Promise<TimeSlot[]> {
    return Array.from(this.timeSlots.values()).filter(
      (slot) => slot.coachId === coachId
    );
  }
  
  async getTimeSlotsByDateRange(coachId: number, startDate: string, endDate: string): Promise<TimeSlot[]> {
    // Filter time slots by coach and date range
    return Array.from(this.timeSlots.values()).filter(slot => {
      // Match coach
      if (slot.coachId !== coachId) return false;
      
      // For date-specific slots, check if they're in range
      if (slot.date) {
        return slot.date >= startDate && slot.date <= endDate;
      }
      
      // For recurring slots (no specific date), always include them
      return slot.isRecurring === true;
    });
  }

  async createTimeSlot(slot: InsertTimeSlot): Promise<TimeSlot> {
    const id = this.timeSlotIdCounter++;
    const newSlot: TimeSlot = { 
      ...slot, 
      id,
      // Set default values for nullable fields if not provided
      date: slot.date || null,
      dayOfWeek: slot.dayOfWeek || null,
      isAvailable: slot.isAvailable !== undefined ? slot.isAvailable : true,
      isRecurring: slot.isRecurring !== undefined ? slot.isRecurring : false,
      price: slot.price || null,
      location: slot.location || null
    };
    this.timeSlots.set(id, newSlot);
    return newSlot;
  }

  async updateTimeSlot(id: number, slot: Partial<TimeSlot>): Promise<TimeSlot | undefined> {
    const existingSlot = this.timeSlots.get(id);
    if (!existingSlot) return undefined;
    
    const updatedSlot: TimeSlot = { ...existingSlot, ...slot };
    this.timeSlots.set(id, updatedSlot);
    return updatedSlot;
  }

  async getTimeSlot(id: number): Promise<TimeSlot | undefined> {
    return this.timeSlots.get(id);
  }
  
  async deleteTimeSlot(id: number): Promise<boolean> {
    if (!this.timeSlots.has(id)) return false;
    return this.timeSlots.delete(id);
  }

  // Appointment methods
  async getAppointment(id: number): Promise<Appointment | undefined> {
    return this.appointments.get(id);
  }

  async getAppointmentsByCoachId(coachId: number): Promise<Appointment[]> {
    return Array.from(this.appointments.values()).filter(
      (appointment) => appointment.coachId === coachId
    );
  }

  async getAppointmentsByStudentId(studentId: number): Promise<Appointment[]> {
    return Array.from(this.appointments.values()).filter(
      (appointment) => appointment.studentId === studentId
    );
  }

  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    const id = this.appointmentIdCounter++;
    const newAppointment: Appointment = { 
      id,
      status: appointment.status || 'pending', // Initialize with default status
      date: appointment.date,
      coachId: appointment.coachId,
      studentId: appointment.studentId,
      timeSlotId: appointment.timeSlotId,
      notes: appointment.notes || null,
      attendanceStatus: null,
      attendanceNotes: null,
      feedbackRating: null,
      feedbackComments: null,
      paymentMethod: appointment.paymentMethod as "Payme" | "FPS" | null || null,
      paymentReceipt: appointment.paymentReceipt as { method: "Payme" | "FPS"; fileName: string; fileType: string; fileData: string; uploadedAt: string; } | null || null
    };
    this.appointments.set(id, newAppointment);
    return newAppointment;
  }

  async updateAppointment(id: number, appointmentData: Partial<InsertAppointment>): Promise<Appointment | undefined> {
    const existingAppointment = this.appointments.get(id);
    if (!existingAppointment) return undefined;
    
    const updatedAppointment: Appointment = { 
      ...existingAppointment,
      timeSlotId: appointmentData.timeSlotId !== undefined ? appointmentData.timeSlotId : existingAppointment.timeSlotId,
      date: appointmentData.date !== undefined ? appointmentData.date : existingAppointment.date,
      notes: appointmentData.notes !== undefined ? appointmentData.notes : existingAppointment.notes,
      status: appointmentData.status !== undefined ? appointmentData.status : existingAppointment.status
    };
    
    this.appointments.set(id, updatedAppointment);
    return updatedAppointment;
  }
  
  async updateAppointmentStatus(id: number, status: string): Promise<Appointment | undefined> {
    const existingAppointment = this.appointments.get(id);
    if (!existingAppointment) return undefined;
    
    const updatedAppointment: Appointment = { ...existingAppointment, status };
    this.appointments.set(id, updatedAppointment);
    return updatedAppointment;
  }
  
  async updateAppointmentAttendance(id: number, attendanceStatus: string, attendanceNotes?: string): Promise<Appointment | undefined> {
    const existingAppointment = this.appointments.get(id);
    if (!existingAppointment) return undefined;
    
    const updatedAppointment: Appointment = { 
      ...existingAppointment, 
      attendanceStatus, 
      attendanceNotes: attendanceNotes || null 
    };
    this.appointments.set(id, updatedAppointment);
    return updatedAppointment;
  }
  
  async updateAppointmentFeedback(id: number, rating: number, comments?: string): Promise<Appointment | undefined> {
    const existingAppointment = this.appointments.get(id);
    if (!existingAppointment) return undefined;
    
    const updatedAppointment: Appointment = { 
      ...existingAppointment, 
      feedbackRating: rating,
      feedbackComments: comments || null 
    };
    this.appointments.set(id, updatedAppointment);
    
    // Update coach's average rating
    const coachId = existingAppointment.coachId;
    const coach = await this.getCoachProfile(coachId);
    if (coach) {
      // Get all completed appointments with ratings for this coach
      const appointments = Array.from(this.appointments.values()).filter(
        (a) => a.coachId === coachId && a.feedbackRating !== null && a.feedbackRating > 0
      );
      
      const totalRatings = appointments.length;
      const sumRatings = appointments.reduce((sum, a) => sum + (a.feedbackRating || 0), 0);
      const avgRating = totalRatings > 0 ? Math.round((sumRatings / totalRatings) * 100) : 0;
      
      // Update coach profile with new rating data
      await this.updateCoachProfile(coachId, {
        totalRatings: totalRatings,
        avgRating: avgRating
      });
    }
    
    return updatedAppointment;
  }

  // Admin settings methods
  async getAdminSetting(key: string): Promise<AdminSetting | undefined> {
    return this.adminSettings.get(key);
  }

  async getAllAdminSettings(): Promise<AdminSetting[]> {
    return Array.from(this.adminSettings.values());
  }

  async createAdminSetting(setting: InsertAdminSetting): Promise<AdminSetting> {
    const id = this.adminSettingIdCounter++;
    const now = new Date();
    const newSetting: AdminSetting = {
      id,
      key: setting.key,
      value: setting.value,
      description: setting.description || null,
      updatedBy: setting.updatedBy || null,
      updatedAt: now
    };
    this.adminSettings.set(setting.key, newSetting);
    return newSetting;
  }

  async updateAdminSetting(key: string, value: string, updatedBy: number): Promise<AdminSetting | undefined> {
    const existingSetting = this.adminSettings.get(key);
    if (!existingSetting) return undefined;
    
    const now = new Date();
    const updatedSetting: AdminSetting = {
      ...existingSetting,
      value,
      updatedBy,
      updatedAt: now
    };
    
    this.adminSettings.set(key, updatedSetting);
    return updatedSetting;
  }

  async deleteAdminSetting(key: string): Promise<boolean> {
    if (!this.adminSettings.has(key)) return false;
    return this.adminSettings.delete(key);
  }
  
  // Chat methods
  async createChatConversation(conversation: InsertChatConversation): Promise<ChatConversation> {
    const id = this.chatConversationIdCounter++;
    const now = new Date();
    const newConversation: ChatConversation = {
      id,
      coachId: conversation.coachId,
      studentId: conversation.studentId,
      createdAt: now,
      updatedAt: now
    };
    this.chatConversations.set(id, newConversation);
    return newConversation;
  }

  async getChatConversation(id: number): Promise<ChatConversation | undefined> {
    return this.chatConversations.get(id);
  }

  async getConversationsByUserId(userId: number, userRole: string): Promise<(ChatConversation & { 
    coachName?: string; 
    studentName?: string; 
    unreadCount: number;
    lastMessage?: ChatMessage; 
  })[]> {
    // Filter conversations based on user role
    let filteredConversations: ChatConversation[] = [];
    
    if (userRole === 'coach') {
      // Find coach profile by user ID
      const coachProfile = await this.getCoachProfileByUserId(userId);
      if (!coachProfile) return [];
      
      // Filter conversations by coach ID
      filteredConversations = Array.from(this.chatConversations.values())
        .filter(conv => conv.coachId === coachProfile.id)
        .sort((a, b) => {
          // Sort by updatedAt in descending order
          return b.updatedAt!.getTime() - a.updatedAt!.getTime();
        });
    } else {
      // For students, filter by student ID
      filteredConversations = Array.from(this.chatConversations.values())
        .filter(conv => conv.studentId === userId)
        .sort((a, b) => {
          // Sort by updatedAt in descending order
          return b.updatedAt!.getTime() - a.updatedAt!.getTime();
        });
    }
    
    // Enhanced conversations with additional data
    const enhancedConversations = await Promise.all(filteredConversations.map(async (conversation) => {
      // Get coach profile and name
      const coachProfile = await this.getCoachProfile(conversation.coachId);
      const coachName = coachProfile?.name;
      
      // Get student name
      const student = await this.getUser(conversation.studentId);
      const studentName = student?.username;
      
      // Count unread messages for this user
      const unreadCount = await this.getUnreadMessageCount(conversation.id, userId);
      
      // Get the last message of this conversation
      const messages = await this.getChatMessagesByConversationId(conversation.id);
      const lastMessage = messages.length > 0 ? messages[messages.length - 1] : undefined;
      
      return {
        ...conversation,
        coachName,
        studentName,
        unreadCount,
        lastMessage
      };
    }));
    
    return enhancedConversations;
  }

  // Chat messages methods
  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const id = this.chatMessageIdCounter++;
    const now = new Date();
    
    const newMessage: ChatMessage = {
      id,
      conversationId: message.conversationId,
      senderId: message.senderId,
      content: message.content,
      isRead: message.isRead || false,
      createdAt: now
    };
    
    this.chatMessages.set(id, newMessage);
    
    // Update conversation's updatedAt timestamp
    const conversation = this.chatConversations.get(message.conversationId);
    if (conversation) {
      conversation.updatedAt = now;
      this.chatConversations.set(message.conversationId, conversation);
    }
    
    return newMessage;
  }

  async getChatMessagesByConversationId(conversationId: number): Promise<ChatMessage[]> {
    return Array.from(this.chatMessages.values())
      .filter(message => message.conversationId === conversationId)
      .sort((a, b) => {
        // Sort by createdAt in ascending order (oldest first)
        return a.createdAt!.getTime() - b.createdAt!.getTime();
      });
  }

  async markMessagesAsRead(conversationId: number, userId: number): Promise<boolean> {
    let updated = false;
    
    // Find all unread messages in this conversation that weren't sent by this user
    const messages = Array.from(this.chatMessages.values())
      .filter(message => 
        message.conversationId === conversationId && 
        message.senderId !== userId && 
        !message.isRead
      );
    
    // Mark them as read
    messages.forEach(message => {
      message.isRead = true;
      this.chatMessages.set(message.id, message);
      updated = true;
    });
    
    return updated;
  }

  async getUnreadMessageCount(conversationId: number, userId: number): Promise<number> {
    // Count unread messages in this conversation that weren't sent by this user
    return Array.from(this.chatMessages.values()).filter(
      message => 
        message.conversationId === conversationId && 
        message.senderId !== userId && 
        !message.isRead
    ).length;
  }
  
  // Analytics methods
  async getCoachAnalytics(coachId: number): Promise<{
    totalAppointments: number;
    confirmedAppointments: number;
    pendingAppointments: number;
    cancelledAppointments: number;
    attendanceStats: {
      present: number;
      absent: number;
      excused: number;
    };
    incomeStats: {
      totalIncome: number;
      pendingIncome: number;
      confirmedIncome: number;
      incomeBySkill: { skill: string; income: number }[];
    };
    recentAppointments: Appointment[];
    appointmentsByDay: { day: string; count: number }[];
  }> {
    // Get all appointments for this coach
    const appointments = Array.from(this.appointments.values())
      .filter(appointment => appointment.coachId === coachId);
    
    // Get all time slots to access pricing information
    const timeSlots = Array.from(this.timeSlots.values());
    
    // Get total counts by status
    const totalAppointments = appointments.length;
    const confirmedAppointments = appointments.filter(a => a.status === 'confirmed').length;
    const pendingAppointments = appointments.filter(a => a.status === 'pending').length;
    const cancelledAppointments = appointments.filter(a => a.status === 'cancelled').length;
    
    // Get attendance stats
    const attendanceStats = {
      present: appointments.filter(a => a.attendanceStatus === 'present').length,
      absent: appointments.filter(a => a.attendanceStatus === 'absent').length,
      excused: appointments.filter(a => a.attendanceStatus === 'excused').length
    };
    
    // Calculate income stats
    let totalIncome = 0;
    let pendingIncome = 0;
    let confirmedIncome = 0;
    const skillIncomeMap = new Map<string, number>();
    
    // Process each appointment to calculate income
    appointments.forEach(appointment => {
      const timeSlot = timeSlots.find(slot => slot.id === appointment.timeSlotId);
      if (!timeSlot || !timeSlot.price) return; // Skip if no price data
      
      // Add to total income
      totalIncome += timeSlot.price;
      
      // Add to status-specific income
      if (appointment.status === 'confirmed') {
        confirmedIncome += timeSlot.price;
      } else if (appointment.status === 'pending') {
        pendingIncome += timeSlot.price;
      }
      
      // Add to skill-specific income
      if (timeSlot.skill) {
        const currentAmount = skillIncomeMap.get(timeSlot.skill) || 0;
        skillIncomeMap.set(timeSlot.skill, currentAmount + timeSlot.price);
      }
    });
    
    // Format income by skill data
    const incomeBySkill = Array.from(skillIncomeMap.entries()).map(([skill, income]) => ({
      skill,
      income
    }));
    
    const incomeStats = {
      totalIncome,
      pendingIncome,
      confirmedIncome,
      incomeBySkill
    };
    
    // Get recent appointments (limited to 5)
    const recentAppointments = [...appointments]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
    
    // Get appointments by day of week
    const appointmentDates = appointments.map(a => new Date(a.date));
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    
    // Count appointments for each day
    const dayCountMap = new Map<string, number>();
    for (const date of appointmentDates) {
      const day = dayNames[date.getDay()];
      dayCountMap.set(day, (dayCountMap.get(day) || 0) + 1);
    }
    
    // Convert to array format
    const appointmentsByDay = Array.from(dayCountMap.entries()).map(([day, count]) => ({
      day,
      count
    }));
    
    return {
      totalAppointments,
      confirmedAppointments,
      pendingAppointments,
      cancelledAppointments,
      attendanceStats,
      incomeStats,
      recentAppointments,
      appointmentsByDay
    };
  }
}

// PostgreSQL implementation
export class DbStorage implements IStorage {
  sessionStore: Store;
  
  // Coach registration form methods
  async createCoachRegistrationForm(form: InsertCoachRegistrationForm): Promise<CoachRegistrationForm> {
    try {
      // Store username and password in a user temporary variable - we'll need to implement this differently
      // since the database schema doesn't have these fields
      const username = form.username;
      const password = form.password;
      console.log(`Processing registration for username: ${username}`);
      
      // Create a form with the fields that exist in the database
      const [newForm] = await db.insert(schema.coachRegistrationForms).values({
        name: form.name,
        dateOfBirth: form.dateOfBirth ? new Date(form.dateOfBirth) : null,
        bio: form.bio,
        yearsExperience: form.yearsExperience || null,
        experienceLevel: form.experienceLevel,
        achievements: form.achievement, // Note: changed to match DB column name
        qualifications: form.qualifications || {},
        submittedAt: new Date(),
        status: "pending"
      }).returning();
      
      // Create a temporary user with pending status
      // This is a workaround until we implement a better way to store pending credentials
      const [tempUser] = await db.insert(schema.users).values({
        username,
        password,
        role: 'pending_coach',
        createdAt: new Date()
      }).returning();
      
      // Update the form with the user ID reference
      if (tempUser) {
        await db.update(schema.coachRegistrationForms)
          .set({ coachId: tempUser.id })
          .where(eq(schema.coachRegistrationForms.id, newForm.id));
      }
      
      return newForm;
    } catch (error) {
      console.error("Error creating coach registration form:", error);
      throw error;
    }
  }
  
  async getCoachRegistrationForms(): Promise<CoachRegistrationForm[]> {
    try {
      return await db.select().from(schema.coachRegistrationForms);
    } catch (error) {
      console.error("Error getting coach registration forms:", error);
      throw error;
    }
  }
  
  async getCoachRegistrationForm(id: number): Promise<CoachRegistrationForm | undefined> {
    try {
      const [form] = await db.select()
        .from(schema.coachRegistrationForms)
        .where(eq(schema.coachRegistrationForms.id, id));
      return form;
    } catch (error) {
      console.error("Error getting coach registration form:", error);
      throw error;
    }
  }
  
  async getCoachRegistrationFormByUsername(username: string): Promise<CoachRegistrationForm | undefined> {
    try {
      // Check in the coach registration forms if this username exists
      const pendingForms = await db.select()
        .from(schema.coachRegistrationForms);
      
      // We store username in the form data when submitted
      const matchingForm = pendingForms.find(form => 
        form.username === username
      );
      
      return matchingForm;
    } catch (error) {
      console.error("Error getting coach registration form by username:", error);
      return undefined; // Return undefined instead of throwing error for better user experience
    }
  }
  
  async updateCoachRegistrationForm(id: number, data: Partial<CoachRegistrationForm>): Promise<CoachRegistrationForm | undefined> {
    try {
      // Fix any field name mismatches with the DB
      const dataToUpdate: any = { ...data };
      
      // Convert reviewDate to reviewedAt if it exists
      if (dataToUpdate.reviewDate) {
        dataToUpdate.reviewedAt = dataToUpdate.reviewDate;
        delete dataToUpdate.reviewDate;
      }
      
      const [updatedForm] = await db.update(schema.coachRegistrationForms)
        .set(dataToUpdate)
        .where(eq(schema.coachRegistrationForms.id, id))
        .returning();
      return updatedForm;
    } catch (error) {
      console.error("Error updating coach registration form:", error);
      throw error;
    }
  }
  
  async approveCoachRegistration(id: number, adminId: number, notes?: string): Promise<User> {
    try {
      // Get the registration form
      const form = await this.getCoachRegistrationForm(id);
      if (!form) {
        throw new Error(`Coach registration form with ID ${id} not found`);
      }
      
      // Update the form status
      await this.updateCoachRegistrationForm(id, {
        status: 'approved',
        reviewedBy: adminId,
        reviewedAt: new Date(), // Changed from reviewDate to reviewedAt to match DB
        reviewNotes: notes || 'Approved'
      });
      
      // Find the associated pending user by the coachId
      const pendingUsers = await db.select()
        .from(schema.users)
        .where(eq(schema.users.role, 'pending_coach'));
      
      // Find a matching user
      let pendingUser: any = null;
      for (const user of pendingUsers) {
        // Check if this user is linked to the registration form
        const [relatedForm] = await db.select()
          .from(schema.coachRegistrationForms)
          .where(eq(schema.coachRegistrationForms.coachId, user.id));
        
        if (relatedForm && relatedForm.id === id) {
          pendingUser = user;
          break;
        }
      }
      
      if (!pendingUser) {
        throw new Error("Could not find pending user for this registration form");
      }
      
      // Update the user role from pending_coach to coach
      const [user] = await db.update(schema.users)
        .set({ role: 'coach' })
        .where(eq(schema.users.id, pendingUser.id))
        .returning();
      
      // Create the coach profile
      await this.createCoachProfile({
        userId: user.id,
        name: form.name,
        bio: form.bio || "",
        skills: [],
        studentsPerSlot: 1,
        isVerified: true,
        verificationStatus: "approved",
        verifiedBy: adminId,
        verificationDate: new Date(),
        verificationNotes: `Approved through registration form. ${notes || ''}`,
        qualificationDocs: form.qualifications ? [form.qualifications] : [],
        paymentMethods: [],
        paymentMethodDocs: []
      });
      
      return user;
    } catch (error) {
      console.error("Error approving coach registration:", error);
      throw error;
    }
  }
  
  async rejectCoachRegistration(id: number, adminId: number, notes?: string): Promise<CoachRegistrationForm> {
    try {
      const form = await this.getCoachRegistrationForm(id);
      if (!form) {
        throw new Error(`Coach registration form with ID ${id} not found`);
      }
      
      const updatedForm = await this.updateCoachRegistrationForm(id, {
        status: 'rejected',
        reviewedBy: adminId,
        reviewedAt: new Date(), // Changed to match DB schema
        reviewNotes: notes || 'Rejected'
      });
      
      if (!updatedForm) {
        throw new Error("Failed to update coach registration form");
      }
      
      // Find and delete the pending user if applicable
      if (form.coachId) {
        const [user] = await db.select()
          .from(schema.users)
          .where(eq(schema.users.id, form.coachId))
          .where(eq(schema.users.role, 'pending_coach'));
          
        if (user) {
          // Either delete the user or mark them as rejected
          await db.update(schema.users)
            .set({ role: 'rejected_coach' })
            .where(eq(schema.users.id, user.id));
        }
      }
      
      return updatedForm;
    } catch (error) {
      console.error("Error rejecting coach registration:", error);
      throw error;
    }
  }

  constructor() {
    // Create session store with proper error handling and initialization
    try {
      this.sessionStore = new PostgresSessionStore({
        conObject: {
          connectionString: process.env.DATABASE_URL!,
          ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false
        },
        createTableIfMissing: true,
        tableName: 'session',
        pruneSessionInterval: 60 * 15 // Prune expired sessions every 15 minutes
      });

      // Log successful session store initialization
      console.log('PostgreSQL session store initialized successfully');
    } catch (error) {
      console.error('Failed to initialize PostgreSQL session store:', error);
      // Fallback to memory store if PostgreSQL store fails
      console.log('Falling back to memory store');
      this.sessionStore = new MemoryStore({
        checkPeriod: 86400000 // 24 hours
      });
    }
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const users = await db.select()
      .from(schema.users)
      .where(eq(schema.users.id, id))
      .limit(1);
    return users[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const users = await db.select()
      .from(schema.users)
      .where(eq(schema.users.username, username))
      .limit(1);
    return users[0];
  }
  
  async getUsersByRole(role: string): Promise<User[]> {
    const users = await db.select()
      .from(schema.users)
      .where(eq(schema.users.role, role));
    return users;
  }

  async createUser(user: InsertUser): Promise<User> {
    const result = await db.insert(schema.users)
      .values(user)
      .returning();
    return result[0];
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(schema.users);
  }

  async updateUser(id: number, data: Partial<User>): Promise<User | undefined> {
    const [updatedUser] = await db
      .update(schema.users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.users.id, id))
      .returning();
    return updatedUser;
  }

  async updateUserPassword(id: number, hashedPassword: string): Promise<User | undefined> {
    const [updatedUser] = await db
      .update(schema.users)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(eq(schema.users.id, id))
      .returning();
    return updatedUser;
  }

  async freezeUser(id: number): Promise<User | undefined> {
    const [updatedUser] = await db
      .update(schema.users)
      .set({ 
        isFrozen: true, 
        frozenAt: new Date(), 
        updatedAt: new Date() 
      })
      .where(eq(schema.users.id, id))
      .returning();
    return updatedUser;
  }

  async unfreezeUser(id: number): Promise<User | undefined> {
    const [updatedUser] = await db
      .update(schema.users)
      .set({ 
        isFrozen: false,
        failedLoginAttempts: 0,
        frozenAt: null,
        lastFailedLogin: null,
        updatedAt: new Date()
      })
      .where(eq(schema.users.id, id))
      .returning();
    return updatedUser;
  }

  async incrementFailedLoginAttempts(id: number): Promise<User | undefined> {
    const user = await this.getUser(id);
    if (!user) return undefined;
    
    const newAttempts = (user.failedLoginAttempts || 0) + 1;
    const shouldFreeze = newAttempts >= 5;
    
    const [updatedUser] = await db
      .update(schema.users)
      .set({ 
        failedLoginAttempts: newAttempts,
        lastFailedLogin: new Date(),
        isFrozen: shouldFreeze,
        frozenAt: shouldFreeze ? new Date() : user.frozenAt,
        updatedAt: new Date()
      })
      .where(eq(schema.users.id, id))
      .returning();
    return updatedUser;
  }

  async resetFailedLoginAttempts(id: number): Promise<User | undefined> {
    const [updatedUser] = await db
      .update(schema.users)
      .set({ 
        failedLoginAttempts: 0,
        lastFailedLogin: null,
        updatedAt: new Date()
      })
      .where(eq(schema.users.id, id))
      .returning();
    return updatedUser;
  }

  // Password reset token methods
  async createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [result] = await db
      .insert(schema.passwordResetTokens)
      .values(token)
      .returning();
    return result;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const tokens = await db.select()
      .from(schema.passwordResetTokens)
      .where(
        and(
          eq(schema.passwordResetTokens.token, token),
          eq(schema.passwordResetTokens.used, false),
          gte(schema.passwordResetTokens.expiresAt, new Date())
        )
      )
      .limit(1);
    return tokens[0];
  }

  async markPasswordResetTokenAsUsed(token: string): Promise<boolean> {
    const [result] = await db
      .update(schema.passwordResetTokens)
      .set({ used: true })
      .where(eq(schema.passwordResetTokens.token, token))
      .returning();
    return !!result;
  }

  async deleteExpiredPasswordResetTokens(): Promise<void> {
    await db
      .delete(schema.passwordResetTokens)
      .where(
        or(
          eq(schema.passwordResetTokens.used, true),
          lte(schema.passwordResetTokens.expiresAt, new Date())
        )
      );
  }

  // Coach profile methods
  async getCoachProfile(id: number): Promise<CoachProfile | undefined> {
    const profiles = await db.select()
      .from(schema.coachProfiles)
      .where(eq(schema.coachProfiles.id, id))
      .limit(1);
    return profiles[0];
  }

  async getCoachProfileByUserId(userId: number): Promise<CoachProfile | undefined> {
    const profiles = await db.select()
      .from(schema.coachProfiles)
      .where(eq(schema.coachProfiles.userId, userId))
      .limit(1);
    return profiles[0];
  }

  async getAllCoachProfiles(): Promise<CoachProfile[]> {
    return await db.select()
      .from(schema.coachProfiles);
  }

  async createCoachProfile(profile: InsertCoachProfile): Promise<CoachProfile> {
    const result = await db.insert(schema.coachProfiles)
      .values({
        ...profile,
        bio: profile.bio || null,
        skills: profile.skills || [],
        studentsPerSlot: profile.studentsPerSlot || 1,
        avgRating: 0,
        totalRatings: 0
      })
      .returning();
    return result[0];
  }

  async updateCoachProfile(id: number, profile: Partial<CoachProfile>): Promise<CoachProfile | undefined> {
    const result = await db.update(schema.coachProfiles)
      .set(profile)
      .where(eq(schema.coachProfiles.id, id))
      .returning();
    return result[0];
  }

  // Time slot methods
  async getTimeSlotsByCoachId(coachId: number): Promise<TimeSlot[]> {
    return await db.select()
      .from(schema.timeSlots)
      .where(eq(schema.timeSlots.coachId, coachId));
  }

  async getTimeSlotsByDateRange(coachId: number, startDate: string, endDate: string): Promise<TimeSlot[]> {
    return await db.select()
      .from(schema.timeSlots)
      .where(
        and(
          eq(schema.timeSlots.coachId, coachId),
          or(
            eq(schema.timeSlots.isRecurring, true),
            and(
              gte(schema.timeSlots.date, startDate),
              lte(schema.timeSlots.date, endDate)
            )
          )
        )
      );
  }

  private async checkTimeSlotOverlap(slot: InsertTimeSlot): Promise<{ hasOverlap: boolean; message?: string }> {
    const existingSlots = await db.select()
      .from(schema.timeSlots)
      .where(eq(schema.timeSlots.coachId, slot.coachId));

    // Helper function to check if two time ranges overlap
    const isTimeOverlap = (start1: string, end1: string, start2: string, end2: string) => {
      return start1 < end2 && start2 < end1;
    };

    for (const existingSlot of existingSlots) {
      // Skip if the slot is the same (for updates)
      if ('id' in slot && existingSlot.id === slot.id) continue;

      const hasTimeOverlap = isTimeOverlap(
        slot.startTime,
        slot.endTime,
        existingSlot.startTime,
        existingSlot.endTime
      );

      if (hasTimeOverlap) {
        // Case 1: Both are one-time slots on the same date
        if (!slot.isRecurring && !existingSlot.isRecurring && slot.date && existingSlot.date && slot.date === existingSlot.date) {
          return {
            hasOverlap: true,
            message: `Time slot overlaps with existing one-time slot on ${slot.date}`
          };
        }

        // Case 2: Both are recurring slots on the same day of week
        if (slot.isRecurring && existingSlot.isRecurring && slot.dayOfWeek === existingSlot.dayOfWeek) {
          return {
            hasOverlap: true,
            message: `Recurring time slot overlaps with existing recurring slot on ${slot.dayOfWeek}`
          };
        }

        // Case 3: One-time slot overlaps with recurring slot
        if (!slot.isRecurring && existingSlot.isRecurring && slot.date) {
          const slotDayOfWeek = new Date(slot.date).getDay();
          if (slotDayOfWeek === existingSlot.dayOfWeek) {
            return {
              hasOverlap: true,
              message: `Time slot overlaps with existing recurring slot on this day`
            };
          }
        }

        // Case 4: Recurring slot overlaps with one-time slot
        if (slot.isRecurring && !existingSlot.isRecurring && existingSlot.date) {
          const existingDayOfWeek = new Date(existingSlot.date).getDay();
          if (slot.dayOfWeek === existingDayOfWeek) {
            return {
              hasOverlap: true,
              message: `Recurring slot overlaps with existing one-time slot on ${existingSlot.date}`
            };
          }
        }
      }
    }

    return { hasOverlap: false };
  }

  async createTimeSlot(slot: InsertTimeSlot): Promise<TimeSlot> {
    // Check for overlaps before creating
    const overlapCheck = await this.checkTimeSlotOverlap(slot);
    if (overlapCheck.hasOverlap) {
      throw new Error(overlapCheck.message || 'Time slot overlap detected');
    }

    // Ensure dayOfWeek is properly set for recurring slots
    const slotData = {
      ...slot,
      date: slot.date || null,
      dayOfWeek: slot.isRecurring ? slot.dayOfWeek : null,
      isAvailable: slot.isAvailable ?? true,
      isRecurring: slot.isRecurring ?? false,
      price: slot.price || null,
      location: slot.location || null
    };

    console.log('Creating time slot with data:', slotData);

    const result = await db.insert(schema.timeSlots)
      .values(slotData)
      .returning();
    return result[0];
  }

  async updateTimeSlot(id: number, slot: Partial<TimeSlot>): Promise<TimeSlot | undefined> {
    const result = await db.update(schema.timeSlots)
      .set(slot)
      .where(eq(schema.timeSlots.id, id))
      .returning();
    return result[0];
  }

  async getTimeSlot(id: number): Promise<TimeSlot | undefined> {
    const slots = await db.select()
      .from(schema.timeSlots)
      .where(eq(schema.timeSlots.id, id))
      .limit(1);
    return slots[0];
  }

  async deleteTimeSlot(id: number): Promise<boolean> {
    // Check for existing appointments that reference this time slot
    const appointments = await db.select()
      .from(schema.appointments)
      .where(eq(schema.appointments.timeSlotId, id));
    
    // Check if there are any active (non-cancelled) appointments
    const activeAppointments = appointments.filter(app => app.status !== 'cancelled');
    
    if (activeAppointments.length > 0) {
      // There are active appointments, cannot delete
      throw new Error(`Time slot has ${activeAppointments.length} active appointments. Cancel these appointments first.`);
    }
    
    // We need to handle all appointments (including cancelled ones) due to foreign key constraints
    if (appointments.length > 0) {
      // Delete all appointments connected to this time slot first
      await db.delete(schema.appointments)
        .where(eq(schema.appointments.timeSlotId, id));
    }
    
    // Now it's safe to delete the time slot
    const result = await db.delete(schema.timeSlots)
      .where(eq(schema.timeSlots.id, id))
      .returning();
    return result.length > 0;
  }

  // Appointment methods
  async getAppointment(id: number): Promise<Appointment | undefined> {
    const appointments = await db.select()
      .from(schema.appointments)
      .where(eq(schema.appointments.id, id))
      .limit(1);
    return appointments[0];
  }

  async getAppointmentsByCoachId(coachId: number): Promise<Appointment[]> {
    return await db.select()
      .from(schema.appointments)
      .where(eq(schema.appointments.coachId, coachId));
  }

  async getAppointmentsByStudentId(studentId: number): Promise<Appointment[]> {
    console.log('Getting appointments for student:', studentId);

    try {
      // Cast studentId to number to ensure type consistency
      const numericStudentId = Number(studentId);

      // Query appointments with related data
      const appointments = await db.select()
        .from(schema.appointments)
        .where(eq(schema.appointments.studentId, numericStudentId))
        .orderBy(desc(schema.appointments.date));

      console.log('Raw appointments from database:', appointments);
      console.log('Returning appointments for student:', {
        userId: studentId,
        appointmentCount: appointments.length,
        appointmentStatuses: appointments.map(a => a.status)
      });

      return appointments;
    } catch (error) {
      console.error('Error fetching student appointments:', error);
      throw error;
    }
  }

  private async checkAppointmentOverlap(appointment: InsertAppointment): Promise<{ hasOverlap: boolean; message?: string }> {
    // Get the time slot details
    const timeSlot = await this.getTimeSlot(appointment.timeSlotId);
    if (!timeSlot) {
      throw new Error('Time slot not found');
    }

    // Get student's existing appointments
    const existingAppointments = await this.getAppointmentsByStudentId(appointment.studentId);
    
    // Only check non-cancelled appointments
    const activeAppointments = existingAppointments.filter(app => app.status !== 'cancelled');

    for (const existingApp of activeAppointments) {
      // Skip if it's the same appointment (for updates)
      if ('id' in appointment && existingApp.id === appointment.id) continue;

      // Only check appointments on the same date
      if (existingApp.date === appointment.date) {
        const existingSlot = await this.getTimeSlot(existingApp.timeSlotId);
        if (!existingSlot) continue;

        // Check if time ranges overlap
        const hasTimeOverlap = timeSlot.startTime < existingSlot.endTime && 
                             existingSlot.startTime < timeSlot.endTime;

        if (hasTimeOverlap) {
          return {
            hasOverlap: true,
            message: `You already have an appointment scheduled from ${existingSlot.startTime} to ${existingSlot.endTime} on ${appointment.date}`
          };
        }
      }
    }

    return { hasOverlap: false };
  }

  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    // Check for overlaps before creating
    const overlapCheck = await this.checkAppointmentOverlap(appointment);
    if (overlapCheck.hasOverlap) {
      throw new Error(overlapCheck.message || 'Appointment time conflict detected');
    }

    // Create a correctly typed appointment object with all necessary fields
    const appointmentToInsert = {
        coachId: appointment.coachId,
        studentId: appointment.studentId,
        timeSlotId: appointment.timeSlotId,
        date: appointment.date,
        notes: appointment.notes || null,
        status: appointment.status || 'pending',
        attendanceStatus: null,
        attendanceNotes: null,
        feedbackRating: null,
        feedbackComments: null,
        paymentMethod: appointment.paymentMethod || null,
        paymentReceipt: appointment.paymentReceipt || null
    };

    const result = await db.insert(schema.appointments)
      .values(appointmentToInsert)
      .returning();
    return result[0];
  }
  
  async updateAppointment(id: number, appointmentData: Partial<InsertAppointment>): Promise<Appointment | undefined> {
    // First, retrieve the existing appointment
    const existingAppointment = await this.getAppointment(id);
    if (!existingAppointment) {
      return undefined;
    }
    
    // Create the combined appointment data for overlap check
    const updatedAppointmentData = {
      id,
      coachId: existingAppointment.coachId,
      studentId: existingAppointment.studentId,
      timeSlotId: appointmentData.timeSlotId || existingAppointment.timeSlotId,
      date: appointmentData.date || existingAppointment.date,
      status: appointmentData.status || existingAppointment.status,
      notes: appointmentData.notes !== undefined ? appointmentData.notes : existingAppointment.notes
    };
    
    // If timeSlotId or date is being changed, check for overlaps
    if (appointmentData.timeSlotId !== undefined || appointmentData.date !== undefined) {
      const overlapCheck = await this.checkAppointmentOverlap(updatedAppointmentData);
      if (overlapCheck.hasOverlap) {
        throw new Error(overlapCheck.message || 'Appointment time conflict detected');
      }
    }
    
    // Update the appointment
    const result = await db.update(schema.appointments)
      .set({
        timeSlotId: appointmentData.timeSlotId,
        date: appointmentData.date,
        status: appointmentData.status,
        notes: appointmentData.notes
      })
      .where(eq(schema.appointments.id, id))
      .returning();
    
    return result[0];
  }

  async updateAppointmentStatus(id: number, status: string): Promise<Appointment | undefined> {
    const result = await db.update(schema.appointments)
      .set({ status })
      .where(eq(schema.appointments.id, id))
      .returning();
    return result[0];
  }

  async updateAppointmentAttendance(id: number, attendanceStatus: string, attendanceNotes?: string): Promise<Appointment | undefined> {
    const result = await db.update(schema.appointments)
      .set({ 
        attendanceStatus, 
        attendanceNotes: attendanceNotes || null 
      })
      .where(eq(schema.appointments.id, id))
      .returning();
    return result[0];
  }

  async updateAppointmentFeedback(id: number, rating: number, comments?: string): Promise<Appointment | undefined> {
    // First, update the appointment with the feedback
    const result = await db.update(schema.appointments)
      .set({ 
        feedbackRating: rating,
        feedbackComments: comments || null
      })
      .where(eq(schema.appointments.id, id))
      .returning();
    
    const updatedAppointment = result[0];
    if (!updatedAppointment) return undefined;
    
    try {
      // Update coach's average rating
      const coachId = updatedAppointment.coachId;
      
      // Get all completed appointments with ratings for this coach
      const ratedAppointments = await db.select()
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.coachId, coachId),
            // Only include appointments with valid ratings
            // This ensures null, undefined, or 0 ratings are excluded
            gte(schema.appointments.feedbackRating, 1)
          )
        );
      
      const totalRatings = ratedAppointments.length;
      const sumRatings = ratedAppointments.reduce(
        (sum, a) => sum + (a.feedbackRating || 0), 
        0
      );
      
      // Calculate average rating (0-500 scale, divide by 100 to get 0-5 with 1 decimal place)
      const avgRating = totalRatings > 0 
        ? Math.round((sumRatings / totalRatings) * 100) 
        : 0;
      
      // Update coach profile with new rating data
      await db.update(schema.coachProfiles)
        .set({
          totalRatings: totalRatings,
          avgRating: avgRating
        })
        .where(eq(schema.coachProfiles.id, coachId));
      
      console.log(`Updated coach ${coachId} ratings: ${avgRating / 100}/5 from ${totalRatings} ratings`);
    } catch (error) {
      console.error("Error updating coach ratings:", error);
      // We still return the appointment even if rating update fails
    }
    
    return updatedAppointment;
  }

  // Admin settings methods
  async getAdminSetting(key: string): Promise<AdminSetting | undefined> {
    const settings = await db.select()
      .from(schema.adminSettings)
      .where(eq(schema.adminSettings.key, key))
      .limit(1);
    return settings[0];
  }

  async getAllAdminSettings(): Promise<AdminSetting[]> {
    return await db.select()
      .from(schema.adminSettings);
  }

  async createAdminSetting(setting: InsertAdminSetting): Promise<AdminSetting> {
    const result = await db.insert(schema.adminSettings)
      .values({
        ...setting,
        description: setting.description || null,
        updatedBy: setting.updatedBy || null,
        updatedAt: new Date()
      })
      .returning();
    return result[0];
  }

  async updateAdminSetting(key: string, value: string, updatedBy: number): Promise<AdminSetting | undefined> {
    const result = await db.update(schema.adminSettings)
      .set({
        value,
        updatedBy,
        updatedAt: new Date()
      })
      .where(eq(schema.adminSettings.key, key))
      .returning();
    return result[0];
  }

  async deleteAdminSetting(key: string): Promise<boolean> {
    const result = await db.delete(schema.adminSettings)
      .where(eq(schema.adminSettings.key, key))
      .returning();
    return result.length > 0;
  }

  // Analytics methods
  async getCoachAnalytics(coachId: number): Promise<{
    totalAppointments: number;
    confirmedAppointments: number;
    pendingAppointments: number;
    cancelledAppointments: number;
    attendanceStats: {
      present: number;
      absent: number;
      excused: number;
    };
    incomeStats: {
      totalIncome: number;
      pendingIncome: number;
      confirmedIncome: number;
      incomeBySkill: { skill: string; income: number }[];
    };
    recentAppointments: Appointment[];
    appointmentsByDay: { day: string; count: number }[];
  }> {
    // Get all appointments for this coach
    const appointments = await db.select()
      .from(schema.appointments)
      .where(eq(schema.appointments.coachId, coachId));

    // Get all time slots for this coach to access pricing information
    const timeSlots = await db.select()
      .from(schema.timeSlots)
      .where(eq(schema.timeSlots.coachId, coachId));

    // Get total counts by status
    const totalAppointments = appointments.length;
    const confirmedAppointments = appointments.filter(a => a.status === 'confirmed').length;
    const pendingAppointments = appointments.filter(a => a.status === 'pending').length;
    const cancelledAppointments = appointments.filter(a => a.status === 'cancelled').length;

    // Get attendance stats
    const attendanceStats = {
      present: appointments.filter(a => a.attendanceStatus === 'present').length,
      absent: appointments.filter(a => a.attendanceStatus === 'absent').length,
      excused: appointments.filter(a => a.attendanceStatus === 'excused').length
    };
    
    // Calculate income stats
    let totalIncome = 0;
    let pendingIncome = 0;
    let confirmedIncome = 0;
    const skillIncomeMap = new Map<string, number>();
    
    // Process each appointment to calculate income
    appointments.forEach(appointment => {
      const timeSlot = timeSlots.find(slot => slot.id === appointment.timeSlotId);
      if (!timeSlot || !timeSlot.price) return; // Skip if no price data
      
      // Add to total income
      totalIncome += timeSlot.price;
      
      // Add to status-specific income
      if (appointment.status === 'confirmed') {
        confirmedIncome += timeSlot.price;
      } else if (appointment.status === 'pending') {
        pendingIncome += timeSlot.price;
      }
      
      // Add to skill-specific income
      if (timeSlot.skill) {
        const currentAmount = skillIncomeMap.get(timeSlot.skill) || 0;
        skillIncomeMap.set(timeSlot.skill, currentAmount + timeSlot.price);
      }
    });
    
    // Format income by skill data
    const incomeBySkill = Array.from(skillIncomeMap.entries()).map(([skill, income]) => ({
      skill,
      income
    }));
    
    const incomeStats = {
      totalIncome,
      pendingIncome,
      confirmedIncome,
      incomeBySkill
    };

    // Get recent appointments (limited to 5)
    const recentAppointments = await db.select()
      .from(schema.appointments)
      .where(eq(schema.appointments.coachId, coachId))
      .orderBy(desc(schema.appointments.date))
      .limit(5);

    // Get appointments by day of week
    const appointmentDates = appointments.map(a => new Date(a.date));
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    // Count appointments for each day
    const dayCountMap = new Map<string, number>();
    for (const date of appointmentDates) {
      const day = dayNames[date.getDay()];
      dayCountMap.set(day, (dayCountMap.get(day) || 0) + 1);
    }

    // Convert to array format
    const appointmentsByDay = Array.from(dayCountMap.entries()).map(([day, count]) => ({
      day,
      count
    }));

    return {
      totalAppointments,
      confirmedAppointments,
      pendingAppointments,
      cancelledAppointments,
      attendanceStats,
      incomeStats,
      recentAppointments,
      appointmentsByDay
    };
  }
  
  // Chat conversations methods
  async createChatConversation(conversation: InsertChatConversation): Promise<ChatConversation> {
    const result = await db.insert(schema.chatConversations)
      .values(conversation)
      .returning();
    return result[0];
  }

  async getChatConversation(id: number): Promise<ChatConversation | undefined> {
    const conversations = await db.select()
      .from(schema.chatConversations)
      .where(eq(schema.chatConversations.id, id))
      .limit(1);
    return conversations[0];
  }

  async getConversationsByUserId(userId: number, userRole: string): Promise<(ChatConversation & { 
    coachName?: string; 
    studentName?: string; 
    unreadCount: number;
    lastMessage?: ChatMessage; 
  })[]> {
    let conversations: ChatConversation[] = [];
    
    // If user is a coach, get conversations where they are the coach
    if (userRole === 'coach') {
      // Get coach profile ID first
      const coachProfile = await this.getCoachProfileByUserId(userId);
      if (!coachProfile) return [];
      
      conversations = await db.select()
        .from(schema.chatConversations)
        .where(eq(schema.chatConversations.coachId, coachProfile.id));
    } 
    // If user is a student, get conversations where they are the student
    else if (userRole === 'student') {
      conversations = await db.select()
        .from(schema.chatConversations)
        .where(eq(schema.chatConversations.studentId, userId));
    }

    // Enhance conversations with additional info
    const enhancedConversations = await Promise.all(conversations.map(async (conversation) => {
      // Get coach name
      let coachName: string | undefined;
      const coachProfile = await this.getCoachProfile(conversation.coachId);
      if (coachProfile) {
        coachName = coachProfile.name;
      }
      
      // Get student name
      let studentName: string | undefined;
      const student = await this.getUser(conversation.studentId);
      if (student) {
        studentName = student.username;
      }
      
      // Get unread count for this user
      const unreadCount = await this.getUnreadMessageCount(conversation.id, userId);
      
      // Get last message in conversation
      const messages = await this.getChatMessagesByConversationId(conversation.id);
      const lastMessage = messages.length > 0 
        ? messages.sort((a, b) => {
            const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return dateB - dateA;
          })[0]
        : undefined;
      
      return {
        ...conversation,
        coachName,
        studentName,
        unreadCount,
        lastMessage
      };
    }));
    
    // Sort by last message date, most recent first
    return enhancedConversations.sort((a, b) => {
      const aDate = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const bDate = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return bDate - aDate;
    });
  }

  // Chat messages methods
  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const result = await db.insert(schema.chatMessages)
      .values(message)
      .returning();
      
    // Update conversation updatedAt timestamp
    await db.update(schema.chatConversations)
      .set({ updatedAt: new Date() })
      .where(eq(schema.chatConversations.id, message.conversationId));
      
    return result[0];
  }

  async getChatMessagesByConversationId(conversationId: number): Promise<ChatMessage[]> {
    return await db.select()
      .from(schema.chatMessages)
      .where(eq(schema.chatMessages.conversationId, conversationId))
      .orderBy(schema.chatMessages.createdAt);
  }

  async markMessagesAsRead(conversationId: number, userId: number): Promise<boolean> {
    // Mark all messages as read that were sent by others (not by current user)
    await db.update(schema.chatMessages)
      .set({ isRead: true })
      .where(
        and(
          eq(schema.chatMessages.conversationId, conversationId),
          eq(schema.chatMessages.isRead, false),
          not(eq(schema.chatMessages.senderId, userId))
        )
      );
      
    return true;
  }

  async getUnreadMessageCount(conversationId: number, userId: number): Promise<number> {
    const unreadMessages = await db.select({ count: count() })
      .from(schema.chatMessages)
      .where(
        and(
          eq(schema.chatMessages.conversationId, conversationId),
          eq(schema.chatMessages.isRead, false),
          not(eq(schema.chatMessages.senderId, userId))
        )
      );
      
    return unreadMessages[0]?.count || 0;
  }

  // Credit methods
  async getUserCredits(userId: number): Promise<UserCredits | undefined> {
    const credits = await db.select()
      .from(schema.userCredits)
      .where(eq(schema.userCredits.userId, userId))
      .limit(1);
    
    if (credits.length === 0) {
      // Create initial credits record for user
      return await this.createUserCredits({
        userId,
        balance: 0,
        totalPurchased: 0,
        totalSpent: 0,
      });
    }
    
    return credits[0];
  }

  async createUserCredits(credits: InsertUserCredits): Promise<UserCredits> {
    const result = await db.insert(schema.userCredits)
      .values({
        ...credits,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result[0];
  }

  async updateUserCredits(userId: number, data: Partial<UserCredits>): Promise<UserCredits | undefined> {
    const result = await db.update(schema.userCredits)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.userCredits.userId, userId))
      .returning();
    return result[0];
  }

  // Credit package methods
  async getCreditPackages(): Promise<CreditPackage[]> {
    return await db.select()
      .from(schema.creditPackages)
      .where(eq(schema.creditPackages.isActive, true))
      .orderBy(schema.creditPackages.credits);
  }

  async getCreditPackage(id: number): Promise<CreditPackage | undefined> {
    const packages = await db.select()
      .from(schema.creditPackages)
      .where(eq(schema.creditPackages.id, id))
      .limit(1);
    return packages[0];
  }

  async createCreditPackage(packageData: InsertCreditPackage): Promise<CreditPackage> {
    const result = await db.insert(schema.creditPackages)
      .values({
        ...packageData,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result[0];
  }

  async updateCreditPackage(id: number, data: Partial<CreditPackage>): Promise<CreditPackage | undefined> {
    const result = await db.update(schema.creditPackages)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.creditPackages.id, id))
      .returning();
    return result[0];
  }

  async deleteCreditPackage(id: number): Promise<boolean> {
    const result = await db.delete(schema.creditPackages)
      .where(eq(schema.creditPackages.id, id))
      .returning();
    return result.length > 0;
  }

  // Credit purchase methods
  async createCreditPurchase(purchase: InsertCreditPurchase): Promise<CreditPurchase> {
    const result = await db.insert(schema.creditPurchases)
      .values({
        ...purchase,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();
    return result[0];
  }

  async getCreditPurchase(id: number): Promise<CreditPurchase | undefined> {
    const purchases = await db.select()
      .from(schema.creditPurchases)
      .where(eq(schema.creditPurchases.id, id))
      .limit(1);
    return purchases[0];
  }

  async getCreditPurchasesByUserId(userId: number): Promise<CreditPurchase[]> {
    return await db.select()
      .from(schema.creditPurchases)
      .where(eq(schema.creditPurchases.userId, userId))
      .orderBy(desc(schema.creditPurchases.createdAt));
  }

  async getAllCreditPurchases(): Promise<CreditPurchase[]> {
    return await db.select()
      .from(schema.creditPurchases)
      .orderBy(desc(schema.creditPurchases.createdAt));
  }

  async updateCreditPurchase(id: number, data: Partial<CreditPurchase>): Promise<CreditPurchase | undefined> {
    const result = await db.update(schema.creditPurchases)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.creditPurchases.id, id))
      .returning();
    return result[0];
  }

  // Credit transaction methods
  async createCreditTransaction(transaction: InsertCreditTransaction): Promise<CreditTransaction> {
    const result = await db.insert(schema.creditTransactions)
      .values({
        ...transaction,
        createdAt: new Date(),
      })
      .returning();
    return result[0];
  }

  async getCreditTransactionsByUserId(userId: number): Promise<CreditTransaction[]> {
    return await db.select()
      .from(schema.creditTransactions)
      .where(eq(schema.creditTransactions.userId, userId))
      .orderBy(desc(schema.creditTransactions.createdAt));
  }

  // Credit operations
  async processApprovedPurchase(purchaseId: number, adminId: number): Promise<boolean> {
    try {
      // Get the purchase
      const purchase = await this.getCreditPurchase(purchaseId);
      if (!purchase || purchase.status !== 'approved') {
        return false;
      }

      // Get user credits
      const userCredits = await this.getUserCredits(purchase.userId);
      if (!userCredits) {
        return false;
      }

      // Add credits to user balance
      const newBalance = userCredits.balance + purchase.credits;
      const newTotalPurchased = (userCredits.totalPurchased || 0) + purchase.credits;

      await this.updateUserCredits(purchase.userId, {
        balance: newBalance,
        totalPurchased: newTotalPurchased,
      });

      // Create transaction record
      await this.createCreditTransaction({
        userId: purchase.userId,
        type: 'purchase',
        amount: purchase.credits,
        balanceAfter: newBalance,
        description: `Credit purchase approved - ${purchase.credits} credits`,
        relatedId: purchaseId,
        relatedType: 'purchase',
      });

      return true;
    } catch (error) {
      console.error('Error processing approved purchase:', error);
      return false;
    }
  }

  async spendCredits(userId: number, amount: number, description: string, relatedId?: number, relatedType?: string): Promise<boolean> {
    try {
      // Get user credits
      const userCredits = await this.getUserCredits(userId);
      if (!userCredits || userCredits.balance < amount) {
        return false;
      }

      // Update user credits
      const newBalance = userCredits.balance - amount;
      const newTotalSpent = (userCredits.totalSpent || 0) + amount;

      await this.updateUserCredits(userId, {
        balance: newBalance,
        totalSpent: newTotalSpent,
      });

      // Create transaction record
      await this.createCreditTransaction({
        userId,
        type: 'spend',
        amount: -amount,
        balanceAfter: newBalance,
        description,
        relatedId,
        relatedType,
      });

      return true;
    } catch (error) {
      console.error('Error spending credits:', error);
      return false;
    }
  }

  // Coach membership methods
  async getCoachMembership(coachId: number): Promise<CoachMembership | undefined> {
    const memberships = await db.select()
      .from(schema.coachMemberships)
      .where(eq(schema.coachMemberships.coachId, coachId))
      .limit(1);
    return memberships[0];
  }

  async createCoachMembership(membership: InsertCoachMembership): Promise<CoachMembership> {
    const result = await db.insert(schema.coachMemberships)
      .values({
        ...membership,
        startDate: membership.startDate || new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      })
      .returning();
    return result[0];
  }

  async updateCoachMembership(id: number, data: Partial<CoachMembership>): Promise<CoachMembership | undefined> {
    const result = await db.update(schema.coachMemberships)
      .set({
        ...data,
        updatedAt: new Date()
      })
      .where(eq(schema.coachMemberships.id, id))
      .returning();
    return result[0];
  }


}

// Create and export singleton instance
// Use PostgreSQL since DATABASE_URL is set
export const storage = new DbStorage();