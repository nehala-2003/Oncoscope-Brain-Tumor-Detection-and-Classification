import { sql } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  decimal,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Technician notifications (doctor requests clearer MRI)
export const technicianNotifications = pgTable("technician_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  scanId: varchar("scan_id").notNull(),
  technicianId: varchar("technician_id").notNull(),
  doctorId: varchar("doctor_id").notNull(),
  message: text("message").notNull(),
  status: varchar("status").default('unread'), // 'unread', 'read', 'resolved'
  createdAt: timestamp("created_at").defaultNow(),
});

export type TechnicianNotification = typeof technicianNotifications.$inferSelect;
export type InsertTechnicianNotification = typeof technicianNotifications.$inferInsert;

// Doctor availability - time slots when doctors are available
export const doctorAvailability = pgTable("doctor_availability", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: varchar("doctor_id").references(() => users.id).notNull(),
  availableDate: timestamp("available_date").notNull(), // Specific date when doctor is available
  startTime: varchar("start_time").notNull(), // e.g., "09:00"
  endTime: varchar("end_time").notNull(), // e.g., "17:00"
  slotDurationMinutes: integer("slot_duration_minutes").default(30), // Duration of each appointment slot
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export type DoctorAvailability = typeof doctorAvailability.$inferSelect;
export type InsertDoctorAvailability = typeof doctorAvailability.$inferInsert;

// Appointment statuses
export const appointmentStatuses = ['pending', 'confirmed', 'cancelled', 'completed'] as const;
export type AppointmentStatus = typeof appointmentStatuses[number];

// Appointments between patients and doctors
export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  doctorId: varchar("doctor_id").references(() => users.id).notNull(),
  appointmentDate: timestamp("appointment_date").notNull(), // The date and time of the appointment
  endTime: timestamp("end_time").notNull(), // End time of the appointment
  status: varchar("status").default('pending'), // 'pending', 'confirmed', 'cancelled', 'completed'
  reason: text("reason"), // Reason for the appointment
  notes: text("notes"), // Additional notes
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User roles enum
export const userRoles = ['user', 'doctor', 'technician'] as const;
export type UserRole = typeof userRoles[number];

// User storage table for simple auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username").unique().notNull(),
  email: varchar("email").unique().notNull(),
  password: varchar("password").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  role: varchar("role").notNull().default('user'), // 'user', 'doctor', 'technician'
  specialization: varchar("specialization"), // For doctors (e.g., 'Neurologist', 'Oncologist')
  licenseNumber: varchar("license_number"), // For doctors
  department: varchar("department"), // For technicians
  employeeId: varchar("employee_id"), // For technicians
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Patient profiles with medical information
export const patients = pgTable("patients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  age: integer("age"),
  gender: varchar("gender"),
  height: decimal("height", { precision: 5, scale: 2 }), // in cm
  weight: decimal("weight", { precision: 5, scale: 2 }), // in kg
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// MRI scan workflow status
export const scanStatuses = ['pending_review', 'verified', 'forwarded_to_patient'] as const;
export type ScanStatus = typeof scanStatuses[number];

// Severity levels for doctor assessment
export const severityLevels = ['low', 'moderate', 'high', 'critical'] as const;
export type SeverityLevel = typeof severityLevels[number];

// MRI scans and analysis results
export const mriScans = pgTable("mri_scans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  fileName: text("file_name").notNull(),
  filePath: text("file_path").notNull(),
  scanDate: timestamp("scan_date").defaultNow(),
  tumorType: varchar("tumor_type"), // e.g., "Glioma", "Meningioma", "Pituitary"
  tumorGrade: varchar("tumor_grade"), // e.g., "Grade I", "Grade II", etc.
  tumorSize: decimal("tumor_size", { precision: 5, scale: 2 }), // in cm
  confidence: decimal("confidence", { precision: 5, scale: 2 }), // AI confidence %
  analysisComplete: boolean("analysis_complete").default(false),
  
  // Workflow fields for technician -> doctor -> patient flow
  uploadedByTechnicianId: varchar("uploaded_by_technician_id").references(() => users.id), // Technician who uploaded
  assignedDoctorId: varchar("assigned_doctor_id").references(() => users.id), // Doctor assigned to review
  status: varchar("status").default('pending_review'), // 'pending_review', 'verified', 'forwarded_to_patient'
  
  // Doctor verification fields
  doctorVerifiedTumorType: varchar("doctor_verified_tumor_type"), // Doctor's verified/corrected tumor type
  doctorVerifiedGrade: varchar("doctor_verified_grade"), // Doctor's verified/corrected grade
  severityLevel: varchar("severity_level"), // 'low', 'moderate', 'high', 'critical'
  doctorNotes: text("doctor_notes"), // Doctor's notes for patient
  recommendedNextScanDate: timestamp("recommended_next_scan_date"), // Doctor's recommended next scan date
  verifiedAt: timestamp("verified_at"), // When doctor verified
  forwardedToPatientAt: timestamp("forwarded_to_patient_at"), // When forwarded to patient
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Health reminders
export const healthReminders = pgTable("health_reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  doctorId: varchar("doctor_id").references(() => users.id), // If set, this is a doctor-prescribed reminder
  title: text("title").notNull(),
  type: varchar("type").notNull(), // "medication", "hydration", "diet", "rest", "exercise"
  time: varchar("time"), // e.g., "9:00 AM", "Every 2 hours"
  frequency: varchar("frequency"), // "daily", "weekly", "as_needed"
  notes: text("notes"), // Additional instructions from doctor
  completed: boolean("completed").default(false),
  completedAt: timestamp("completed_at"),
  acknowledged: boolean("acknowledged").default(false), // Patient acknowledged the reminder
  acknowledgedAt: timestamp("acknowledged_at"), // When patient acknowledged
  createdAt: timestamp("created_at").defaultNow(),
});

// Chat messages with AI assistant
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientId: varchar("patient_id").references(() => patients.id).notNull(),
  message: text("message").notNull(),
  isFromPatient: boolean("is_from_patient").notNull(),
  contextData: jsonb("context_data"), // Additional context for AI responses
  createdAt: timestamp("created_at").defaultNow(),
});

// Educational resources
export const educationalResources = pgTable("educational_resources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  content: text("content").notNull(),
  category: varchar("category").notNull(), // tumor type: "glioma", "meningioma", "pituitary", or general: "support", "treatment"
  resourceType: varchar("resource_type").default("article"), // "article", "video", "external_link", "support_group"
  videoUrl: text("video_url"), // YouTube or other video embed URL
  externalUrl: text("external_url"), // Link to external medical resources
  source: varchar("source"), // e.g., "Mayo Clinic", "NIH", "ABTA"
  readingTime: integer("reading_time"), // in minutes
  iconClass: varchar("icon_class"), // Font Awesome icon class
  thumbnailUrl: text("thumbnail_url"), // Thumbnail image for videos
  createdAt: timestamp("created_at").defaultNow(),
});

// Motivational messages
export const motivationalMessages = pgTable("motivational_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  message: text("message").notNull(),
  category: varchar("category").notNull(), // "encouragement", "progress", "strength"
  createdAt: timestamp("created_at").defaultNow(),
});

// Schema types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export const insertUserSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  role: z.enum(['user', 'doctor', 'technician']).default('user'),
  specialization: z.string().optional(),
  licenseNumber: z.string().optional(),
  department: z.string().optional(),
  employeeId: z.string().optional(),
});
export type InsertUser = z.infer<typeof insertUserSchema>;

// Doctor registration schema
export const insertDoctorSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  role: z.literal('doctor'),
  specialization: z.string().min(1).max(100),
  licenseNumber: z.string().min(1).max(50),
});
export type InsertDoctor = z.infer<typeof insertDoctorSchema>;

// Technician registration schema
export const insertTechnicianSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  role: z.literal('technician'),
  department: z.string().min(1).max(100),
  employeeId: z.string().min(1).max(50),
});
export type InsertTechnician = z.infer<typeof insertTechnicianSchema>;

export const loginSchema = z.object({
  username: z.string(),
  password: z.string(),
  role: z.enum(['user', 'doctor', 'technician']).optional(),
});
export type LoginData = z.infer<typeof loginSchema>;

export const insertPatientSchema = z.object({
  userId: z.string(),
  age: z.number().min(1).max(120),
  gender: z.string().min(1),
  height: z.string().min(1),
  weight: z.string().min(1),
});
export type InsertPatient = z.infer<typeof insertPatientSchema>;
export type Patient = typeof patients.$inferSelect;

export const insertMriScanSchema = createInsertSchema(mriScans).omit({
  id: true,
  createdAt: true,
});
export type InsertMriScan = z.infer<typeof insertMriScanSchema>;
export type MriScan = typeof mriScans.$inferSelect;

export const insertHealthReminderSchema = createInsertSchema(healthReminders).omit({
  id: true,
  createdAt: true,
});
export type InsertHealthReminder = z.infer<typeof insertHealthReminderSchema>;
export type HealthReminder = typeof healthReminders.$inferSelect;

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;

export type EducationalResource = typeof educationalResources.$inferSelect;
export type MotivationalMessage = typeof motivationalMessages.$inferSelect;
