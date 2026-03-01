// Load environment variables first
import dotenv from "dotenv";
dotenv.config();

import { technicianNotifications, type TechnicianNotification, type InsertTechnicianNotification, doctorAvailability, type DoctorAvailability, type InsertDoctorAvailability, appointments, type Appointment, type InsertAppointment } from "@shared/schema";
import {
  users,
  patients,
  mriScans,
  healthReminders,
  chatMessages,
  educationalResources,
  motivationalMessages,
  type User,
  type UpsertUser,
  type Patient,
  type InsertPatient,
  type MriScan,
  type InsertMriScan,
  type HealthReminder,
  type InsertHealthReminder,
  type ChatMessage,
  type InsertChatMessage,
  type EducationalResource,
  type MotivationalMessage,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { db, testConnection } from "./db";
import { eq, desc, asc, sql, and, gte, lte } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: UpsertUser): Promise<User>;
  
  // Patient operations
  getPatientByUserId(userId: string): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;
  updatePatient(id: string, patient: Partial<InsertPatient>): Promise<Patient>;
  
  // MRI scan operations
  getMriScansByPatientId(patientId: string): Promise<MriScan[]>;
  createMriScan(scan: InsertMriScan): Promise<MriScan>;
  updateMriScan(id: string, scan: Partial<InsertMriScan>): Promise<MriScan>;
  getMriScan(id: string): Promise<MriScan | undefined>;
  
  // Health reminder operations
  getHealthRemindersByPatientId(patientId: string): Promise<HealthReminder[]>;
  createHealthReminder(reminder: InsertHealthReminder): Promise<HealthReminder>;
  updateHealthReminder(id: string, reminder: Partial<InsertHealthReminder>): Promise<HealthReminder>;
  deleteHealthReminder(id: string): Promise<void>;
  
  // Chat message operations
  getChatMessagesByPatientId(patientId: string): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  
  // Educational resources
  getEducationalResources(): Promise<EducationalResource[]>;
  getEducationalResourcesByCategory(category: string): Promise<EducationalResource[]>;
  getEducationalResourcesForDiagnosis(tumorType: string): Promise<EducationalResource[]>;
  reseedEducationalResources(): Promise<void>;
  
  // Motivational messages
  getRandomMotivationalMessage(): Promise<MotivationalMessage | undefined>;
  
  // Technician notification operations
  createTechnicianNotification(notification: InsertTechnicianNotification): Promise<TechnicianNotification>;
  getTechnicianNotifications(technicianId: string): Promise<TechnicianNotification[]>;
  updateTechnicianNotificationStatus(id: string, status: string): Promise<TechnicianNotification>;
  deleteTechnicianNotification(id: string): Promise<void>;
  getMriScanById(scanId: string): Promise<MriScan | undefined>;
  
  // Doctor availability operations
  getDoctorAvailability(doctorId: string): Promise<DoctorAvailability[]>;
  getDoctorAvailabilityByDate(doctorId: string, date: Date): Promise<DoctorAvailability[]>;
  createDoctorAvailability(availability: InsertDoctorAvailability): Promise<DoctorAvailability>;
  updateDoctorAvailability(id: string, availability: Partial<InsertDoctorAvailability>): Promise<DoctorAvailability>;
  deleteDoctorAvailability(id: string): Promise<void>;
  
  // Appointment operations
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  getAppointmentsByPatientId(patientId: string): Promise<Appointment[]>;
  getAppointmentsByDoctorId(doctorId: string): Promise<Appointment[]>;
  getAppointmentById(id: string): Promise<Appointment | undefined>;
  updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment>;
  cancelAppointment(id: string): Promise<void>;
  getBookedSlotsForDoctor(doctorId: string, date: Date): Promise<Appointment[]>;
  getAllDoctors(): Promise<User[]>;
  
  // Doctor patient management
  getPatientsForDoctor(doctorId: string): Promise<any[]>;
  createDoctorReminder(doctorId: string, reminder: InsertHealthReminder): Promise<HealthReminder>;
  
  // Initialize database
  initialize(): Promise<void>;
}

// PostgreSQL Database Storage Implementation
export class DatabaseStorage implements IStorage {
  
  async initialize(): Promise<void> {
    const connected = await testConnection();
    if (connected) {
      await this.seedEducationalResources();
      await this.seedMotivationalMessages();
    }
  }

  // Method to clear and reseed educational resources
  async reseedEducationalResources(): Promise<void> {
    // Delete all existing educational resources
    await db.delete(educationalResources);
    console.log('[Database] Cleared existing educational resources');
    
    // Reseed with new data
    await this.seedEducationalResources();
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(userData: UpsertUser): Promise<User> {
    const [user] = await db.insert(users).values({
      id: userData.id || randomUUID(),
      username: userData.username,
      email: userData.email,
      password: userData.password,
      firstName: userData.firstName || null,
      lastName: userData.lastName || null,
      role: userData.role || 'user',
      specialization: userData.specialization || null,
      licenseNumber: userData.licenseNumber || null,
      department: userData.department || null,
      employeeId: userData.employeeId || null,
    }).returning();
    return user;
  }

  // Get users by role
  async getUsersByRole(role: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.role, role));
  }

  // Get all doctors
  async getAllDoctors(): Promise<User[]> {
    return this.getUsersByRole('doctor');
  }

  // Get all technicians
  async getAllTechnicians(): Promise<User[]> {
    return this.getUsersByRole('technician');
  }

  // Patient operations
  async getPatientByUserId(userId: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.userId, userId));
    return patient;
  }

  async createPatient(patientData: InsertPatient): Promise<Patient> {
    const [patient] = await db.insert(patients).values({
      id: randomUUID(),
      userId: patientData.userId,
      age: patientData.age || null,
      gender: patientData.gender || null,
      height: patientData.height || null,
      weight: patientData.weight || null,
    }).returning();
    return patient;
  }

  async updatePatient(id: string, patientData: Partial<InsertPatient>): Promise<Patient> {
    const [patient] = await db.update(patients)
      .set({ ...patientData, updatedAt: new Date() })
      .where(eq(patients.id, id))
      .returning();
    if (!patient) throw new Error("Patient not found");
    return patient;
  }

  // MRI scan operations
  async getMriScansByPatientId(patientId: string): Promise<MriScan[]> {
    return db.select().from(mriScans)
      .where(eq(mriScans.patientId, patientId))
      .orderBy(desc(mriScans.scanDate));
  }

  async createMriScan(scanData: any): Promise<MriScan> {
    const [scan] = await db.insert(mriScans).values({
      id: randomUUID(),
      patientId: scanData.patientId,
      fileName: scanData.fileName,
      filePath: scanData.filePath,
      scanDate: scanData.scanDate || new Date(),
      tumorType: scanData.tumorType || null,
      tumorGrade: scanData.tumorGrade || null,
      tumorSize: scanData.tumorSize || null,
      confidence: scanData.confidence || null,
      analysisComplete: scanData.analysisComplete || false,
      // Workflow fields
      uploadedByTechnicianId: scanData.uploadedByTechnicianId || null,
      assignedDoctorId: scanData.assignedDoctorId || null,
      status: scanData.status || 'pending_review',
      doctorVerifiedTumorType: scanData.doctorVerifiedTumorType || null,
      doctorVerifiedGrade: scanData.doctorVerifiedGrade || null,
      severityLevel: scanData.severityLevel || null,
      doctorNotes: scanData.doctorNotes || null,
      verifiedAt: scanData.verifiedAt || null,
      forwardedToPatientAt: scanData.forwardedToPatientAt || null,
    }).returning();
    return scan;
  }

  async updateMriScan(id: string, scanData: Partial<InsertMriScan>): Promise<MriScan> {
    const [scan] = await db.update(mriScans)
      .set(scanData)
      .where(eq(mriScans.id, id))
      .returning();
    if (!scan) throw new Error("MRI scan not found");
    return scan;
  }

  async getMriScan(id: string): Promise<MriScan | undefined> {
    const [scan] = await db.select().from(mriScans).where(eq(mriScans.id, id));
    return scan;
  }

  // Alias for getMriScan
  async getMriScanById(id: string): Promise<MriScan | undefined> {
    return this.getMriScan(id);
  }

  // Get patient by ID
  async getPatientById(id: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.id, id));
    return patient;
  }

  // Get all patients with their user info (for technicians)
  async getAllPatientsWithUsers(): Promise<any[]> {
    const result = await db.select({
      id: patients.id,
      userId: patients.userId,
      age: patients.age,
      gender: patients.gender,
      height: patients.height,
      weight: patients.weight,
      createdAt: patients.createdAt,
      user: {
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
      }
    })
    .from(patients)
    .leftJoin(users, eq(patients.userId, users.id));
    return result;
  }

  // Get scans uploaded by a specific technician
  async getScansByTechnicianId(technicianId: string): Promise<MriScan[]> {
    return db.select().from(mriScans)
      .where(eq(mriScans.uploadedByTechnicianId, technicianId))
      .orderBy(desc(mriScans.createdAt));
  }

  // Get pending scans for a doctor (status = pending_review)
  async getPendingScansForDoctor(doctorId: string): Promise<any[]> {
    const result = await db.select({
      id: mriScans.id,
      patientId: mriScans.patientId,
      fileName: mriScans.fileName,
      filePath: mriScans.filePath,
      scanDate: mriScans.scanDate,
      tumorType: mriScans.tumorType,
      tumorGrade: mriScans.tumorGrade,
      tumorSize: mriScans.tumorSize,
      confidence: mriScans.confidence,
      analysisComplete: mriScans.analysisComplete,
      uploadedByTechnicianId: mriScans.uploadedByTechnicianId,
      assignedDoctorId: mriScans.assignedDoctorId,
      status: mriScans.status,
      doctorVerifiedTumorType: mriScans.doctorVerifiedTumorType,
      doctorVerifiedGrade: mriScans.doctorVerifiedGrade,
      severityLevel: mriScans.severityLevel,
      doctorNotes: mriScans.doctorNotes,
      verifiedAt: mriScans.verifiedAt,
      forwardedToPatientAt: mriScans.forwardedToPatientAt,
      createdAt: mriScans.createdAt,
      patient: {
        id: patients.id,
        age: patients.age,
        gender: patients.gender,
        user: {
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        }
      }
    })
    .from(mriScans)
    .leftJoin(patients, eq(mriScans.patientId, patients.id))
    .leftJoin(users, eq(patients.userId, users.id))
    .where(sql`${mriScans.assignedDoctorId} = ${doctorId} AND ${mriScans.status} = 'pending_review'`)
    .orderBy(desc(mriScans.createdAt));
    
    // Flatten the nested user structure
    return result.map(r => ({
      ...r,
      patient: {
        id: r.patient?.id,
        age: r.patient?.age,
        gender: r.patient?.gender,
        user: r.patient?.user
      }
    }));
  }

  // Get verified scans for a doctor (status = verified or forwarded_to_patient)
  async getVerifiedScansForDoctor(doctorId: string): Promise<any[]> {
    const result = await db.select({
      id: mriScans.id,
      patientId: mriScans.patientId,
      fileName: mriScans.fileName,
      filePath: mriScans.filePath,
      scanDate: mriScans.scanDate,
      tumorType: mriScans.tumorType,
      tumorGrade: mriScans.tumorGrade,
      tumorSize: mriScans.tumorSize,
      confidence: mriScans.confidence,
      analysisComplete: mriScans.analysisComplete,
      uploadedByTechnicianId: mriScans.uploadedByTechnicianId,
      assignedDoctorId: mriScans.assignedDoctorId,
      status: mriScans.status,
      doctorVerifiedTumorType: mriScans.doctorVerifiedTumorType,
      doctorVerifiedGrade: mriScans.doctorVerifiedGrade,
      severityLevel: mriScans.severityLevel,
      doctorNotes: mriScans.doctorNotes,
      verifiedAt: mriScans.verifiedAt,
      forwardedToPatientAt: mriScans.forwardedToPatientAt,
      createdAt: mriScans.createdAt,
      patient: {
        id: patients.id,
        age: patients.age,
        gender: patients.gender,
        user: {
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        }
      }
    })
    .from(mriScans)
    .leftJoin(patients, eq(mriScans.patientId, patients.id))
    .leftJoin(users, eq(patients.userId, users.id))
    .where(sql`${mriScans.assignedDoctorId} = ${doctorId} AND (${mriScans.status} = 'verified' OR ${mriScans.status} = 'forwarded_to_patient')`)
    .orderBy(desc(mriScans.verifiedAt));
    
    return result.map(r => ({
      ...r,
      patient: {
        id: r.patient?.id,
        age: r.patient?.age,
        gender: r.patient?.gender,
        user: r.patient?.user
      }
    }));
  }

  // Get forwarded scans for a patient (status = forwarded_to_patient)
  async getForwardedScansForPatient(patientId: string): Promise<any[]> {
    const result = await db.select({
      id: mriScans.id,
      patientId: mriScans.patientId,
      fileName: mriScans.fileName,
      filePath: mriScans.filePath,
      scanDate: mriScans.scanDate,
      tumorType: mriScans.tumorType,
      tumorGrade: mriScans.tumorGrade,
      tumorSize: mriScans.tumorSize,
      confidence: mriScans.confidence,
      analysisComplete: mriScans.analysisComplete,
      status: mriScans.status,
      doctorVerifiedTumorType: mriScans.doctorVerifiedTumorType,
      doctorVerifiedGrade: mriScans.doctorVerifiedGrade,
      severityLevel: mriScans.severityLevel,
      doctorNotes: mriScans.doctorNotes,
      verifiedAt: mriScans.verifiedAt,
      forwardedToPatientAt: mriScans.forwardedToPatientAt,
      recommendedNextScanDate: mriScans.recommendedNextScanDate,
      createdAt: mriScans.createdAt,
      doctor: {
        firstName: users.firstName,
        lastName: users.lastName,
        specialization: users.specialization,
      }
    })
    .from(mriScans)
    .leftJoin(users, eq(mriScans.assignedDoctorId, users.id))
    .where(sql`${mriScans.patientId} = ${patientId} AND ${mriScans.status} = 'forwarded_to_patient'`)
    .orderBy(desc(mriScans.forwardedToPatientAt));
    
    return result;
  }

  // Health reminder operations
  async getHealthRemindersByPatientId(patientId: string): Promise<HealthReminder[]> {
    return db.select().from(healthReminders)
      .where(eq(healthReminders.patientId, patientId))
      .orderBy(asc(healthReminders.createdAt));
  }

  async createHealthReminder(reminderData: InsertHealthReminder): Promise<HealthReminder> {
    const [reminder] = await db.insert(healthReminders).values({
      id: randomUUID(),
      patientId: reminderData.patientId,
      title: reminderData.title,
      type: reminderData.type,
      time: reminderData.time || null,
      frequency: reminderData.frequency || null,
      completed: reminderData.completed || false,
      completedAt: reminderData.completedAt || null,
    }).returning();
    return reminder;
  }

  async updateHealthReminder(id: string, reminderData: Partial<InsertHealthReminder>): Promise<HealthReminder> {
    const [reminder] = await db.update(healthReminders)
      .set(reminderData)
      .where(eq(healthReminders.id, id))
      .returning();
    if (!reminder) throw new Error("Health reminder not found");
    return reminder;
  }

  async deleteHealthReminder(id: string): Promise<void> {
    await db.delete(healthReminders).where(eq(healthReminders.id, id));
  }

  // Get patients for a doctor (unique patients from scans they've verified or are assigned)
  async getPatientsForDoctor(doctorId: string): Promise<any[]> {
    const result = await db.selectDistinct({
      patientId: mriScans.patientId,
      patient: {
        id: patients.id,
        age: patients.age,
        gender: patients.gender,
        user: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        }
      }
    })
    .from(mriScans)
    .leftJoin(patients, eq(mriScans.patientId, patients.id))
    .leftJoin(users, eq(patients.userId, users.id))
    .where(eq(mriScans.assignedDoctorId, doctorId));
    
    return result.map(r => ({
      id: r.patient?.id,
      age: r.patient?.age,
      gender: r.patient?.gender,
      user: r.patient?.user
    })).filter(p => p.id);
  }

  // Create a reminder from doctor for patient
  async createDoctorReminder(doctorId: string, reminderData: InsertHealthReminder): Promise<HealthReminder> {
    const [reminder] = await db.insert(healthReminders).values({
      id: randomUUID(),
      patientId: reminderData.patientId,
      doctorId: doctorId,
      title: reminderData.title,
      type: reminderData.type,
      time: reminderData.time || null,
      frequency: reminderData.frequency || null,
      notes: (reminderData as any).notes || null,
      completed: false,
      completedAt: null,
      acknowledged: false,
      acknowledgedAt: null,
    }).returning();
    return reminder;
  }

  // Acknowledge a reminder (patient acknowledges they've seen a doctor-prescribed reminder)
  async acknowledgeReminder(reminderId: string): Promise<HealthReminder> {
    const [reminder] = await db.update(healthReminders)
      .set({
        acknowledged: true,
        acknowledgedAt: new Date(),
      })
      .where(eq(healthReminders.id, reminderId))
      .returning();
    if (!reminder) throw new Error("Reminder not found");
    return reminder;
  }

  // Get reminders created by a doctor with patient info and acknowledgment status
  async getDoctorSentReminders(doctorId: string): Promise<any[]> {
    const result = await db.select({
      id: healthReminders.id,
      patientId: healthReminders.patientId,
      title: healthReminders.title,
      type: healthReminders.type,
      time: healthReminders.time,
      frequency: healthReminders.frequency,
      notes: healthReminders.notes,
      completed: healthReminders.completed,
      completedAt: healthReminders.completedAt,
      acknowledged: healthReminders.acknowledged,
      acknowledgedAt: healthReminders.acknowledgedAt,
      createdAt: healthReminders.createdAt,
      patient: {
        id: patients.id,
        age: patients.age,
        gender: patients.gender,
      },
      patientUser: {
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
      }
    })
    .from(healthReminders)
    .leftJoin(patients, eq(healthReminders.patientId, patients.id))
    .leftJoin(users, eq(patients.userId, users.id))
    .where(eq(healthReminders.doctorId, doctorId))
    .orderBy(desc(healthReminders.createdAt));
    
    return result;
  }

  // Chat message operations
  async getChatMessagesByPatientId(patientId: string): Promise<ChatMessage[]> {
    return db.select().from(chatMessages)
      .where(eq(chatMessages.patientId, patientId))
      .orderBy(asc(chatMessages.createdAt));
  }

  async createChatMessage(messageData: InsertChatMessage): Promise<ChatMessage> {
    const [message] = await db.insert(chatMessages).values({
      id: randomUUID(),
      patientId: messageData.patientId,
      message: messageData.message,
      isFromPatient: messageData.isFromPatient,
      contextData: messageData.contextData || null,
    }).returning();
    return message;
  }

  // Educational resources
  async getEducationalResources(): Promise<EducationalResource[]> {
    return db.select().from(educationalResources);
  }

  async getEducationalResourcesByCategory(category: string): Promise<EducationalResource[]> {
    return db.select().from(educationalResources)
      .where(eq(educationalResources.category, category));
  }

  async getEducationalResourcesForDiagnosis(tumorType: string): Promise<EducationalResource[]> {
    // Get resources relevant to the specific tumor type plus support and treatment resources
    const allResources = await db.select().from(educationalResources);
    const lowerTumorType = tumorType.toLowerCase();
    
    // Filter to show only resources matching the tumor type, support, or treatment categories
    const relevantResources = allResources.filter(r => {
      const category = r.category.toLowerCase();
      return category === lowerTumorType || category === 'support' || category === 'treatment';
    });
    
    // Sort by category (tumor-specific first, then treatment, then support)
    return relevantResources.sort((a, b) => {
      const categoryOrder = { [lowerTumorType]: 0, 'treatment': 1, 'support': 2 };
      const aOrder = categoryOrder[a.category.toLowerCase()] ?? 3;
      const bOrder = categoryOrder[b.category.toLowerCase()] ?? 3;
      return aOrder - bOrder;
    });
  }

  // Motivational messages
  async getRandomMotivationalMessage(): Promise<MotivationalMessage | undefined> {
    const messages = await db.select().from(motivationalMessages);
    if (messages.length === 0) return undefined;
    return messages[Math.floor(Math.random() * messages.length)];
  }

  // Seed educational resources
  private async seedEducationalResources(): Promise<void> {
    const existing = await db.select().from(educationalResources);
    if (existing.length > 0) return; // Already seeded

    const resources = [
      // ==================== GLIOMA RESOURCES ====================
      {
        id: randomUUID(),
        title: "Understanding Gliomas",
        description: "Learn about gliomas - the most common type of brain tumor",
        content: `Gliomas are tumors that arise from glial cells in the brain. They account for about 30% of all brain tumors.

**Types of Gliomas:**
- Astrocytomas: Develop from star-shaped cells
- Oligodendrogliomas: Develop from cells that make myelin
- Ependymomas: Develop from cells lining the ventricles

**Treatment Options:**
- Surgery to remove the tumor
- Radiation therapy
- Chemotherapy
- Targeted drug therapy

**What to Expect:**
Your medical team will create a personalized treatment plan based on the tumor's location, size, and grade.`,
        category: "glioma",
        resourceType: "article",
        readingTime: 5,
        iconClass: "fas fa-brain",
      },
      {
        id: randomUUID(),
        title: "Glioma Treatment Overview - Mayo Clinic",
        description: "Comprehensive guide to glioma diagnosis and treatment options from Mayo Clinic",
        content: `This resource from Mayo Clinic provides detailed information about glioma treatment approaches.

**Diagnostic Methods:**
- MRI and CT scans
- PET scans for metabolic activity
- Biopsy for tumor grading
- Neurological examinations

**Treatment Approaches:**
- Surgical resection (craniotomy)
- Temozolomide chemotherapy
- Radiation therapy (IMRT, proton therapy)
- Electric field therapy (TTFields)
- Clinical trials for new treatments

**Living with Glioma:**
- Regular monitoring and follow-up
- Rehabilitation services
- Support for cognitive changes
- Managing treatment side effects`,
        category: "glioma",
        resourceType: "external_link",
        externalUrl: "https://www.mayoclinic.org/diseases-conditions/glioma/diagnosis-treatment/drc-20350255",
        source: "Mayo Clinic",
        readingTime: 10,
        iconClass: "fas fa-hospital",
      },
      {
        id: randomUUID(),
        title: "What is a Glioma? - Brain Tumor Explained",
        description: "Educational video explaining gliomas, their types, and treatment approaches",
        content: `This video provides a clear explanation of gliomas, including:

- What glial cells are and their function
- Different types of gliomas and their grades
- Common symptoms and how they develop
- Modern treatment approaches and outcomes
- What to expect during your treatment journey

Watch this video to better understand your diagnosis and the path forward.`,
        category: "glioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/y3Umo_jd5AA",
        thumbnailUrl: "https://img.youtube.com/vi/y3Umo_jd5AA/maxresdefault.jpg",
        readingTime: 8,
        iconClass: "fas fa-play-circle",
      },
      {
        id: randomUUID(),
        title: "Living with Glioma: Patient Stories",
        description: "Real stories from glioma survivors sharing their experiences and hope",
        content: `Hearing from others who have walked this path can provide comfort and inspiration.

**What You'll Learn:**
- How patients first discovered their diagnosis
- Their treatment experiences and decisions
- Tips for managing daily life during treatment
- Finding strength through community support
- Messages of hope for newly diagnosed patients

**Remember:**
Every journey is unique, but you are not alone. Many have faced this challenge and found their way through.`,
        category: "glioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/1RDw_lMdMlI",
        thumbnailUrl: "https://img.youtube.com/vi/1RDw_lMdMlI/maxresdefault.jpg",
        readingTime: 15,
        iconClass: "fas fa-users",
      },
      {
        id: randomUUID(),
        title: "Glioma Grading and Prognosis",
        description: "Understanding WHO grades and what they mean for your treatment",
        content: `Brain tumors are classified using the WHO grading system, which helps determine treatment approaches.

**WHO Grading System:**

**Grade 1 (Low-grade):**
- Slow-growing, well-defined
- Often curable with surgery alone
- Best prognosis

**Grade 2 (Low-grade):**
- Slow-growing but can recur
- May require monitoring or treatment
- Good long-term outcomes possible

**Grade 3 (High-grade):**
- Faster growing, more aggressive
- Requires multimodal treatment
- Regular monitoring essential

**Grade 4 (High-grade - Glioblastoma):**
- Most aggressive form
- Intensive treatment approach
- Ongoing research for new treatments

**Important:**
Grade is just one factor. Your overall health, age, and tumor location also influence outcomes.`,
        category: "glioma",
        resourceType: "article",
        readingTime: 7,
        iconClass: "fas fa-chart-bar",
      },
      {
        id: randomUUID(),
        title: "National Brain Tumor Society - Glioma Resources",
        description: "Comprehensive resources and support from NBTS for glioma patients",
        content: `The National Brain Tumor Society provides extensive resources for glioma patients and caregivers.

**Available Resources:**
- Treatment information guides
- Clinical trial finder
- Patient navigation support
- Research updates and news
- Webinars and educational events

**Support Programs:**
- Peer-to-peer connections
- Caregiver resources
- Financial assistance information
- Advocacy opportunities

Visit their website for comprehensive support throughout your journey.`,
        category: "glioma",
        resourceType: "external_link",
        externalUrl: "https://braintumor.org/brain-tumors/types/glioma/",
        source: "National Brain Tumor Society",
        readingTime: 5,
        iconClass: "fas fa-hands-helping",
      },
      {
        id: randomUUID(),
        title: "Glioma Surgery: What to Expect",
        description: "Detailed guide on brain tumor surgery preparation and recovery",
        content: `Understanding what happens during glioma surgery can help reduce anxiety and prepare you.

**Before Surgery:**
- Pre-operative testing (blood work, imaging)
- Meeting with your surgical team
- Discussion of risks and benefits
- Planning for recovery and help at home

**During Surgery:**
- General anesthesia
- Craniotomy (opening in skull)
- Tumor removal with precision techniques
- Awake surgery may be used for tumors near speech/motor areas

**After Surgery:**
- ICU monitoring (typically 24-48 hours)
- Hospital stay of 3-7 days
- Gradual return to activities
- Follow-up imaging to assess results

**Recovery Timeline:**
- Week 1-2: Rest and wound healing
- Week 3-6: Gradual activity increase
- Month 2-3: Return to many normal activities
- Ongoing: Regular follow-up appointments`,
        category: "glioma",
        resourceType: "article",
        readingTime: 10,
        iconClass: "fas fa-procedures",
      },
      {
        id: randomUUID(),
        title: "Temozolomide (Temodar) Chemotherapy Guide",
        description: "Understanding the most common chemotherapy for gliomas",
        content: `Temozolomide (brand name Temodar) is the most commonly used chemotherapy for gliomas.

**How It Works:**
- Oral chemotherapy (capsule form)
- Crosses the blood-brain barrier
- Damages tumor cell DNA to stop growth
- Often combined with radiation

**Treatment Schedule:**
- During radiation: Daily low dose
- After radiation: 5 days per month for 6-12 cycles
- Usually taken at bedtime

**Managing Side Effects:**
- Nausea: Anti-nausea medications help
- Fatigue: Rest when needed
- Low blood counts: Regular blood tests to monitor
- Constipation: Stay hydrated, eat fiber

**Tips for Success:**
- Take on empty stomach (2 hours after eating)
- Stay hydrated
- Report side effects to your team
- Don't open or crush capsules`,
        category: "glioma",
        resourceType: "article",
        source: "American Cancer Society",
        readingTime: 8,
        iconClass: "fas fa-pills",
      },

      // ==================== MENINGIOMA RESOURCES ====================
      {
        id: randomUUID(),
        title: "Understanding Meningiomas",
        description: "Learn about meningiomas and their treatment",
        content: `Meningiomas are tumors that develop from the meninges, the protective membranes surrounding the brain and spinal cord.

**Key Facts:**
- Most meningiomas (about 80%) are benign
- They grow slowly and may not require immediate treatment
- More common in women and older adults

**Symptoms:**
- Headaches
- Vision problems
- Hearing loss or ringing in ears
- Memory problems

**Treatment Options:**
- Observation (watchful waiting)
- Surgery
- Radiation therapy

**Outlook:**
Many meningiomas can be successfully treated, and some may only need monitoring.`,
        category: "meningioma",
        resourceType: "article",
        readingTime: 5,
        iconClass: "fas fa-brain",
      },
      {
        id: randomUUID(),
        title: "Meningioma Treatment - Johns Hopkins",
        description: "Expert information on meningioma diagnosis and treatment from Johns Hopkins",
        content: `Johns Hopkins Medicine provides world-renowned expertise in meningioma treatment.

**Diagnostic Approach:**
- High-resolution MRI imaging
- Angiography for blood vessel assessment
- Functional MRI for surgical planning
- Genetic testing when appropriate

**Treatment Options:**
- Active surveillance for small, asymptomatic tumors
- Microsurgical resection
- Stereotactic radiosurgery (Gamma Knife, CyberKnife)
- Fractionated radiation therapy
- Embolization before surgery

**Specialized Care:**
- Skull base surgery expertise
- Minimally invasive approaches
- Preservation of neurological function`,
        category: "meningioma",
        resourceType: "external_link",
        externalUrl: "https://www.hopkinsmedicine.org/health/conditions-and-diseases/meningioma",
        source: "Johns Hopkins Medicine",
        readingTime: 10,
        iconClass: "fas fa-hospital",
      },
      {
        id: randomUUID(),
        title: "What is a Meningioma? - Neurosurgery Explained",
        description: "Video explanation of meningiomas by neurosurgery experts",
        content: `This educational video covers essential information about meningiomas:

- What meninges are and their protective function
- How meningiomas develop and grow
- Why most meningiomas are benign
- When treatment is necessary vs. observation
- Surgical approaches and expected outcomes

Understanding your diagnosis is the first step toward informed decision-making.`,
        category: "meningioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/xGM39q2VFEE",
        thumbnailUrl: "https://img.youtube.com/vi/xGM39q2VFEE/maxresdefault.jpg",
        readingTime: 10,
        iconClass: "fas fa-play-circle",
      },
      {
        id: randomUUID(),
        title: "Meningioma Grades and Types",
        description: "Understanding the different grades and locations of meningiomas",
        content: `Meningiomas are classified by grade and location, which influences treatment decisions.

**WHO Grades:**

**Grade I (Benign) - 80% of cases:**
- Slow-growing
- Well-defined borders
- Low recurrence rate after complete removal
- Best prognosis

**Grade II (Atypical) - 15-20% of cases:**
- Faster growing
- Higher chance of recurrence
- May require additional treatment after surgery

**Grade III (Anaplastic/Malignant) - 1-3% of cases:**
- Aggressive growth
- Requires comprehensive treatment
- Close monitoring essential

**Common Locations:**
- Convexity (over brain surface)
- Parasagittal (near midline)
- Sphenoid wing (behind eyes)
- Posterior fossa (back of head)
- Spinal meningiomas

Location affects symptoms and surgical approach.`,
        category: "meningioma",
        resourceType: "article",
        readingTime: 6,
        iconClass: "fas fa-sitemap",
      },
      {
        id: randomUUID(),
        title: "Watchful Waiting for Meningiomas",
        description: "When observation is the right choice for meningioma management",
        content: `Not all meningiomas require immediate treatment. Active surveillance (watchful waiting) may be appropriate.

**When Observation is Recommended:**
- Small, asymptomatic tumors
- Incidental findings on imaging
- Elderly patients or those with health concerns
- Tumors in challenging locations

**What Observation Involves:**
- Regular MRI scans (typically every 6-12 months initially)
- Monitoring for new or changing symptoms
- Baseline neurological assessments
- Gradual extension of scan intervals if stable

**Signs That May Indicate Need for Treatment:**
- Tumor growth on imaging
- New or worsening symptoms
- Increasing brain swelling
- Changes in tumor characteristics

**Benefits of Observation:**
- Avoids unnecessary surgery
- No treatment side effects
- Many tumors remain stable for years
- Treatment can begin if needed

**Remember:**
Watchful waiting is an active process, not neglect. Your care team monitors you closely.`,
        category: "meningioma",
        resourceType: "article",
        readingTime: 7,
        iconClass: "fas fa-eye",
      },
      {
        id: randomUUID(),
        title: "Gamma Knife Radiosurgery for Meningioma",
        description: "Non-invasive treatment option for meningiomas",
        content: `Gamma Knife radiosurgery is a precise, non-invasive treatment option for certain meningiomas.

**What is Gamma Knife?**
- Highly focused radiation beams
- Treats tumor while sparing surrounding tissue
- Outpatient procedure (no incision)
- Single treatment session

**When It's Used:**
- Small to medium-sized meningiomas (typically <3cm)
- Tumors in difficult surgical locations
- Recurrent tumors after surgery
- Patients who cannot have surgery
- Residual tumor after incomplete resection

**The Procedure:**
- Head frame placement (with local anesthesia)
- MRI for precise targeting
- Treatment planning by team
- Treatment delivery (30-60 minutes)
- Frame removal and home same day

**Expected Results:**
- Tumor control in 90%+ of cases
- Gradual tumor shrinkage over months/years
- Low risk of side effects

**Recovery:**
- Resume normal activities within 1-2 days
- Mild headache at frame sites (temporary)
- Follow-up imaging to monitor response`,
        category: "meningioma",
        resourceType: "article",
        source: "American Association of Neurological Surgeons",
        readingTime: 8,
        iconClass: "fas fa-crosshairs",
      },
      {
        id: randomUUID(),
        title: "Life After Meningioma Surgery",
        description: "Patient experiences and recovery stories after meningioma treatment",
        content: `Hear from patients who have undergone meningioma surgery and their recovery journeys.

**Topics Covered:**
- Pre-surgery concerns and preparation
- Hospital experience and immediate recovery
- Managing post-operative symptoms
- Returning to work and daily activities
- Long-term outcomes and quality of life

**Common Recovery Experiences:**
- Fatigue that improves over weeks
- Temporary hair loss at incision site
- Gradual return of energy and focus
- Appreciation for support systems
- Finding new perspectives on life

**Tips from Survivors:**
- Be patient with your recovery
- Accept help from family and friends
- Celebrate small milestones
- Stay connected with your medical team
- Join a support group for understanding`,
        category: "meningioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/FqMD1dqYp1E",
        thumbnailUrl: "https://img.youtube.com/vi/FqMD1dqYp1E/maxresdefault.jpg",
        readingTime: 12,
        iconClass: "fas fa-heart",
      },

      // ==================== PITUITARY TUMOR RESOURCES ====================
      {
        id: randomUUID(),
        title: "Understanding Pituitary Tumors",
        description: "Learn about pituitary adenomas and treatment options",
        content: `Pituitary tumors, also called pituitary adenomas, develop in the pituitary gland at the base of the brain.

**Key Facts:**
- Most pituitary tumors are benign
- They can affect hormone production
- Often discovered during imaging for other conditions

**Types:**
- Functioning tumors: Produce excess hormones
- Non-functioning tumors: Don't produce hormones

**Symptoms may include:**
- Headaches
- Vision problems
- Fatigue
- Hormonal imbalances

**Treatment Options:**
- Medication to control hormone levels
- Surgery (often minimally invasive)
- Radiation therapy

**Outlook:**
Most pituitary tumors can be effectively managed with treatment.`,
        category: "pituitary",
        resourceType: "article",
        readingTime: 5,
        iconClass: "fas fa-brain",
      },
      {
        id: randomUUID(),
        title: "Pituitary Tumors - UCLA Health",
        description: "Expert information on pituitary tumor treatment from UCLA's Pituitary Center",
        content: `UCLA's Pituitary Center is one of the leading programs for pituitary tumor treatment.

**Comprehensive Care Includes:**
- Expert endocrinology evaluation
- Advanced neuro-ophthalmology assessment
- State-of-the-art surgical techniques
- Multidisciplinary tumor board review

**Treatment Expertise:**
- Endonasal transsphenoidal surgery
- Endoscopic approaches
- Medical management of hormone-secreting tumors
- Radiation therapy options

**Specialized Services:**
- Hormone replacement management
- Fertility preservation
- Visual field monitoring
- Long-term follow-up care`,
        category: "pituitary",
        resourceType: "external_link",
        externalUrl: "https://www.uclahealth.org/medical-services/pituitary",
        source: "UCLA Health",
        readingTime: 8,
        iconClass: "fas fa-hospital",
      },
      {
        id: randomUUID(),
        title: "Pituitary Gland and Tumors Explained",
        description: "Educational video about pituitary function and tumor types",
        content: `Learn about the pituitary gland and how tumors affect its function.

**Video Topics:**
- The pituitary gland's role as the "master gland"
- How pituitary tumors develop
- Different types of pituitary adenomas
- Symptoms based on tumor type and size
- Treatment options and success rates

**Key Information:**
- Understanding hormone imbalances
- Why vision is affected
- Modern surgical techniques
- Long-term management strategies`,
        category: "pituitary",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/eQjLMQ5VxIw",
        thumbnailUrl: "https://img.youtube.com/vi/eQjLMQ5VxIw/maxresdefault.jpg",
        readingTime: 12,
        iconClass: "fas fa-play-circle",
      },
      {
        id: randomUUID(),
        title: "Types of Functioning Pituitary Tumors",
        description: "Understanding hormone-secreting pituitary adenomas",
        content: `Functioning pituitary tumors produce excess hormones, causing specific symptoms.

**Prolactinomas (Most Common):**
- Produce excess prolactin
- Symptoms: Irregular periods, fertility issues, breast discharge
- Often treated with medication alone (cabergoline, bromocriptine)
- High success rate with medical therapy

**Growth Hormone-Secreting Tumors:**
- Cause acromegaly in adults
- Symptoms: Enlarged hands/feet, facial changes, joint pain
- Treatment: Surgery, medication, radiation
- Early treatment prevents complications

**ACTH-Secreting Tumors (Cushing's Disease):**
- Cause excess cortisol production
- Symptoms: Weight gain, moon face, diabetes, high blood pressure
- Treatment: Usually surgical removal
- Careful post-operative hormone management needed

**TSH-Secreting Tumors (Rare):**
- Cause hyperthyroidism
- Treatment: Surgery or medical management

**Gonadotropin-Secreting Tumors (Rare):**
- Usually don't cause hormone-related symptoms
- Treated based on size and compression effects`,
        category: "pituitary",
        resourceType: "article",
        readingTime: 8,
        iconClass: "fas fa-flask",
      },
      {
        id: randomUUID(),
        title: "Transsphenoidal Surgery for Pituitary Tumors",
        description: "Minimally invasive approach through the nose to remove pituitary tumors",
        content: `Transsphenoidal surgery is the most common approach for pituitary tumor removal.

**What is Transsphenoidal Surgery?**
- Approach through the nose and sinuses
- No visible incisions on head or face
- Reaches pituitary through sphenoid sinus
- Uses endoscope for visualization

**Benefits:**
- Minimally invasive
- Shorter hospital stay (1-3 days)
- Faster recovery than open surgery
- No visible scars
- High success rates

**The Procedure:**
- General anesthesia
- Endoscope inserted through nostril
- Tumor removed with specialized instruments
- Skull base reconstructed
- Nasal packing placed temporarily

**Recovery:**
- Hospital stay: 1-3 days
- Return to work: 2-4 weeks
- Avoid strenuous activity: 4-6 weeks
- Temporary nasal congestion expected
- Hormone levels monitored closely

**Success Rates:**
- Non-functioning tumors: 80-90% tumor removal
- Hormone-secreting tumors: Cure rates vary by type
- Vision improvement in most patients with visual symptoms`,
        category: "pituitary",
        resourceType: "article",
        source: "Pituitary Society",
        readingTime: 9,
        iconClass: "fas fa-procedures",
      },
      {
        id: randomUUID(),
        title: "The Pituitary Network Association",
        description: "Support organization for pituitary disorder patients",
        content: `The Pituitary Network Association provides resources and support for patients with pituitary conditions.

**Available Resources:**
- Educational materials and publications
- Doctor referral database
- Webinars and educational events
- Research updates and news

**Support Services:**
- Patient support groups (in-person and online)
- Caregiver resources
- Peer-to-peer connections
- Annual patient conference

**Online Community:**
- Discussion forums
- Ask the Expert sessions
- Patient stories and experiences
- Newsletter with latest updates

Join the community to connect with others who understand your journey.`,
        category: "pituitary",
        resourceType: "external_link",
        externalUrl: "https://pituitary.org/",
        source: "Pituitary Network Association",
        readingTime: 5,
        iconClass: "fas fa-users",
      },
      {
        id: randomUUID(),
        title: "Hormone Replacement After Pituitary Surgery",
        description: "Managing hormone therapy following pituitary tumor treatment",
        content: `After pituitary surgery, you may need hormone replacement therapy.

**Why Hormone Replacement May Be Needed:**
- Surgery may affect normal pituitary function
- Some hormone deficiencies require lifelong treatment
- Others may recover over time
- Regular monitoring ensures proper dosing

**Common Hormone Replacements:**

**Cortisol (Hydrocortisone/Prednisone):**
- Critical for stress response
- Must be increased during illness or surgery
- Carry emergency injection and medical alert card

**Thyroid Hormone (Levothyroxine):**
- Regulates metabolism
- Once-daily pill
- Regular blood tests to monitor levels

**Growth Hormone:**
- May be recommended for some patients
- Daily injection
- Benefits bone health, energy, and body composition

**Sex Hormones:**
- Testosterone for men
- Estrogen/progesterone for women
- Important for bone health and wellbeing

**Desmopressin (DDAVP):**
- For diabetes insipidus (water balance)
- If damaged during surgery
- Spray, tablet, or injection

**Important Tips:**
- Never skip cortisol medication
- Keep medications with you when traveling
- Wear medical alert identification
- Inform all doctors about your condition`,
        category: "pituitary",
        resourceType: "article",
        readingTime: 10,
        iconClass: "fas fa-pills",
      },
      {
        id: randomUUID(),
        title: "Pituitary Tumor Patient Stories",
        description: "Real experiences from patients with pituitary tumors",
        content: `Hear from others who have been diagnosed with pituitary tumors.

**Stories Include:**
- Discovery and diagnosis journey
- Choosing the right treatment team
- Surgical experiences and recovery
- Managing hormone replacement
- Life after treatment

**Common Themes:**
- Initial surprise at diagnosis
- Relief at finding specialized care
- Success with minimally invasive surgery
- Learning to manage new normal
- Finding community with other patients

These stories offer hope and practical insights for your journey.`,
        category: "pituitary",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/dq-fkMU0CRc",
        thumbnailUrl: "https://img.youtube.com/vi/dq-fkMU0CRc/maxresdefault.jpg",
        readingTime: 15,
        iconClass: "fas fa-heart",
      },

      // ==================== SUPPORT RESOURCES ====================
      {
        id: randomUUID(),
        title: "Managing Stress and Anxiety",
        description: "Coping strategies for emotional wellbeing",
        content: `Managing stress is an important part of your healing journey.

**Common Feelings:**
It's normal to experience:
- Anxiety about the future
- Fear and uncertainty
- Sadness or depression
- Anger or frustration

**Coping Strategies:**

**Relaxation Techniques:**
- Deep breathing exercises
- Progressive muscle relaxation
- Meditation and mindfulness
- Guided imagery

**Support Systems:**
- Talk to family and friends
- Join a support group
- Consider professional counseling
- Connect with other patients

**Lifestyle Tips:**
- Maintain a routine
- Get adequate sleep
- Stay physically active
- Limit caffeine and alcohol
- Practice gratitude

**When to Seek Help:**
If feelings of anxiety or depression persist, talk to your healthcare team. Professional support is available and helpful.

**Remember:** Taking care of your mental health is just as important as physical health.`,
        category: "support",
        resourceType: "article",
        readingTime: 7,
        iconClass: "fas fa-heart",
      },
      {
        id: randomUUID(),
        title: "American Brain Tumor Association Support",
        description: "Comprehensive support services for brain tumor patients",
        content: `The American Brain Tumor Association (ABTA) offers extensive support services.

**Support Programs:**
- CareLine: One-on-one support by phone/email
- Peer-to-peer mentoring programs
- Social worker consultations
- Support group connections

**Educational Resources:**
- Free publications and brochures
- Webinars and online education
- Treatment information
- Clinical trial resources

**Practical Assistance:**
- Financial aid information
- Travel assistance programs
- Insurance guidance
- Workplace accommodations

**Community:**
- Online patient forums
- Local support groups
- Annual national conference
- Advocacy opportunities

Contact ABTA to connect with their support services.`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://www.abta.org/",
        source: "American Brain Tumor Association",
        readingTime: 5,
        iconClass: "fas fa-hands-helping",
      },
      {
        id: randomUUID(),
        title: "Brain Tumor Support Groups",
        description: "Find connection and understanding with others facing similar challenges",
        content: `Support groups can provide invaluable connection during your journey.

**Benefits of Support Groups:**
- Connect with others who understand
- Share experiences and tips
- Reduce feelings of isolation
- Learn from others' journeys
- Give and receive encouragement

**Types of Groups:**
- In-person local groups
- Online virtual meetings
- Diagnosis-specific groups
- Caregiver support groups
- Young adult groups

**Finding a Group:**
- Ask your treatment center
- Contact ABTA or NBTS
- Search online directories
- Check hospital social work services
- Look for virtual options

**What to Expect:**
- Welcoming environment
- Confidential sharing
- No pressure to participate
- Professional facilitation (often)
- Educational components

**Getting Started:**
It's normal to feel nervous at first. Most people find great comfort in connecting with others who truly understand.`,
        category: "support",
        resourceType: "article",
        readingTime: 6,
        iconClass: "fas fa-users",
      },
      {
        id: randomUUID(),
        title: "Caring for the Caregiver",
        description: "Resources and support for those caring for brain tumor patients",
        content: `Caregivers need care too. Supporting a loved one with a brain tumor is both rewarding and challenging.

**Common Caregiver Challenges:**
- Physical exhaustion
- Emotional stress and grief
- Financial strain
- Social isolation
- Balancing responsibilities

**Self-Care Strategies:**
- Accept help from others
- Take regular breaks
- Maintain your own health appointments
- Stay connected with friends
- Set realistic expectations

**Practical Tips:**
- Organize a care team
- Use meal delivery services
- Keep a medication and appointment log
- Communicate with the medical team
- Plan for respite care

**Getting Support:**
- Caregiver support groups
- Individual counseling
- Online communities
- Respite care services
- Family and Medical Leave Act (FMLA)

**Remember:**
You cannot pour from an empty cup. Taking care of yourself helps you better care for your loved one.`,
        category: "support",
        resourceType: "article",
        readingTime: 7,
        iconClass: "fas fa-hand-holding-heart",
      },
      {
        id: randomUUID(),
        title: "Meditation for Brain Tumor Patients",
        description: "Guided meditation and mindfulness for healing and peace",
        content: `Meditation can be a powerful tool for managing stress and promoting wellbeing.

**Benefits of Meditation:**
- Reduces anxiety and stress
- Improves sleep quality
- Enhances emotional wellbeing
- May reduce perception of pain
- Promotes sense of calm and control

**Getting Started:**
- Find a quiet, comfortable space
- Start with just 5 minutes daily
- Use guided meditation apps or videos
- Focus on breath awareness
- Be patient with yourself

**Recommended Practices:**
- Body scan meditation
- Loving-kindness meditation
- Breath awareness
- Visualization for healing
- Mindful movement (gentle yoga)

This video provides a gentle guided meditation designed for those facing health challenges.`,
        category: "support",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/ZToicYcHIOU",
        thumbnailUrl: "https://img.youtube.com/vi/ZToicYcHIOU/maxresdefault.jpg",
        readingTime: 20,
        iconClass: "fas fa-spa",
      },
      {
        id: randomUUID(),
        title: "Financial Resources for Brain Tumor Patients",
        description: "Navigating costs and finding financial assistance",
        content: `Treatment costs can be overwhelming. Here are resources to help.

**Insurance Navigation:**
- Review your policy carefully
- Understand prior authorization requirements
- Appeal denied claims
- Ask about case managers

**Financial Assistance Programs:**
- Hospital charity care programs
- Pharmaceutical patient assistance
- Disease-specific foundations
- Government programs (Medicare, Medicaid, SSI/SSDI)

**Helpful Organizations:**
- Patient Advocate Foundation
- CancerCare
- The SAMFund (young adults)
- HealthWell Foundation
- Needy Meds (medication assistance)

**Workplace Resources:**
- Family and Medical Leave Act (FMLA)
- Short-term and long-term disability
- Employee Assistance Programs
- Workplace accommodations

**Reducing Costs:**
- Ask about generic medications
- Request itemized bills
- Negotiate payment plans
- Seek out clinical trials (treatment often covered)

**Get Help:**
Hospital social workers can connect you with resources. Don't hesitate to ask.`,
        category: "support",
        resourceType: "article",
        readingTime: 8,
        iconClass: "fas fa-dollar-sign",
      },

      // ==================== TREATMENT RESOURCES ====================
      {
        id: randomUUID(),
        title: "Radiation Therapy for Brain Tumors",
        description: "Understanding radiation treatment options and what to expect",
        content: `Radiation therapy is a common treatment for many brain tumors.

**Types of Radiation:**

**External Beam Radiation:**
- IMRT (Intensity-Modulated Radiation Therapy)
- Proton therapy (less damage to surrounding tissue)
- 3D conformal radiation

**Stereotactic Radiosurgery:**
- Gamma Knife
- CyberKnife
- LINAC-based radiosurgery
- High doses in 1-5 sessions

**What to Expect:**
- Initial consultation and planning
- Custom mask fitting
- Simulation CT/MRI for planning
- Daily treatments (for conventional radiation)
- Each session lasts 15-30 minutes

**Common Side Effects:**
- Fatigue (most common)
- Hair loss in treatment area
- Skin irritation
- Headaches
- Nausea (usually mild)

**Managing Side Effects:**
- Rest when needed
- Gentle scalp care
- Stay hydrated
- Report concerns to your team

Most side effects improve after treatment ends.`,
        category: "treatment",
        resourceType: "article",
        readingTime: 8,
        iconClass: "fas fa-radiation",
      },
      {
        id: randomUUID(),
        title: "Clinical Trials for Brain Tumors",
        description: "Understanding research studies and how to participate",
        content: `Clinical trials offer access to new treatments and advance research.

**What Are Clinical Trials?**
- Research studies testing new treatments
- Carefully monitored for safety
- May offer cutting-edge therapies
- Contribute to future treatments

**Types of Trials:**
- Treatment trials (new drugs, combinations)
- Prevention trials
- Diagnostic trials
- Quality of life studies

**Finding Trials:**
- ClinicalTrials.gov
- National Cancer Institute
- Your treatment center
- Brain tumor organizations
- Pharmaceutical company websites

**Questions to Ask:**
- What is the purpose of the study?
- What treatment would I receive?
- What are the potential risks and benefits?
- What tests and visits are required?
- Will costs be covered?

**Important Points:**
- Participation is voluntary
- You can withdraw at any time
- Standard care is always an option
- You'll be closely monitored
- There may be extra visits and tests

**Consider:**
Clinical trials are not just "last resorts." Many are open to newly diagnosed patients and offer promising new options.`,
        category: "treatment",
        resourceType: "external_link",
        externalUrl: "https://www.cancer.gov/about-cancer/treatment/clinical-trials",
        source: "National Cancer Institute",
        readingTime: 10,
        iconClass: "fas fa-flask",
      },
      {
        id: randomUUID(),
        title: "Preparing for Brain Tumor Surgery",
        description: "What to expect before, during, and after brain surgery",
        content: `Being prepared for surgery can help reduce anxiety.

**Before Surgery:**
- Pre-operative testing (blood work, imaging)
- Medication review (you may need to stop some)
- No eating or drinking after midnight
- Arrange transportation and help at home
- Pack comfort items for hospital stay

**Questions for Your Surgeon:**
- What approach will you use?
- How long will surgery take?
- What are the specific risks?
- What will recovery look like?
- When can I expect to go home?

**Day of Surgery:**
- Arrive at scheduled time
- IV placement and monitoring
- Meet anesthesia team
- Surgery duration varies (2-8+ hours)
- Family updated during procedure

**After Surgery:**
- ICU or recovery room monitoring
- Close neurological checks
- Pain management
- Gradual mobility
- Hospital stay typically 3-7 days

**At Home:**
- Rest is essential
- Keep incision clean and dry
- Take medications as prescribed
- Attend all follow-up appointments
- Call immediately for fever, worsening headache, or new symptoms`,
        category: "treatment",
        resourceType: "article",
        readingTime: 9,
        iconClass: "fas fa-procedures",
      },
      {
        id: randomUUID(),
        title: "Nutrition During Treatment",
        description: "Foods that support your recovery and healing",
        content: `Proper nutrition plays a crucial role in your treatment and recovery.

**Key Nutrition Tips:**

**Foods to Include:**
- Lean proteins (chicken, fish, beans, eggs)
- Colorful fruits and vegetables
- Whole grains
- Healthy fats (olive oil, avocados, nuts)
- Plenty of water

**Foods to Limit:**
- Processed foods
- Sugary drinks
- Excessive red meat
- Alcohol

**Managing Treatment Side Effects:**
- For nausea: Try ginger tea, crackers, small meals
- For fatigue: Iron-rich foods, B-vitamins
- For appetite loss: Eat smaller, frequent meals

**Hydration:**
- Aim for 8-10 glasses of water daily
- Include soups and smoothies

Always consult with your healthcare team before making significant dietary changes.`,
        category: "treatment",
        resourceType: "article",
        readingTime: 8,
        iconClass: "fas fa-utensils",
      },
      {
        id: randomUUID(),
        title: "Understanding Your Brain MRI",
        description: "Learn how to understand your brain imaging results",
        content: `Understanding your MRI can help you participate in your care.

**What an MRI Shows:**
- Brain structure in detail
- Tumor location and size
- Relationship to important brain areas
- Swelling (edema)
- Changes over time

**Common MRI Terms:**

**T1 and T2 Images:**
- Different views of brain tissue
- Show different characteristics
- Tumors appear differently on each

**Contrast Enhancement:**
- Gadolinium dye shows blood vessels
- Highlights active tumor areas
- Helps distinguish tumor from swelling

**FLAIR Images:**
- Shows swelling clearly
- Helps define tumor boundaries
- Monitors treatment response

**What to Ask:**
- What does my MRI show?
- How big is the tumor?
- What areas might be affected?
- How does this compare to previous scans?

**Tracking Your Scans:**
- Keep copies of all imaging
- Note dates and locations
- Bring comparison images to appointments
- Ask for a copy of radiology reports

Your medical team will explain what your specific images mean for your care.`,
        category: "treatment",
        resourceType: "article",
        readingTime: 7,
        iconClass: "fas fa-x-ray",
      },
      {
        id: randomUUID(),
        title: "Preparing for Medical Appointments",
        description: "Make the most of your doctor visits",
        content: `Being prepared for appointments helps you get the most from your healthcare team.

**Before Your Appointment:**
- Write down questions in advance
- Keep a symptom diary
- List all medications (including supplements)
- Bring a family member or friend for support

**Questions to Ask:**
- What type of tumor do I have?
- What treatment options are available?
- What are the potential side effects?
- How will this affect my daily life?
- What symptoms should I watch for?

**During the Appointment:**
- Take notes or record (with permission)
- Ask for clarification if needed
- Be honest about symptoms and concerns
- Discuss your goals and preferences

**After the Appointment:**
- Review your notes
- Follow up on any tests or referrals
- Keep copies of important documents
- Schedule follow-up appointments

**Remember:** Your healthcare team wants to help. Don't hesitate to ask questions!`,
        category: "treatment",
        resourceType: "article",
        readingTime: 5,
        iconClass: "fas fa-clipboard-list",
      },
    ];

    for (const resource of resources) {
      await db.insert(educationalResources).values(resource);
    }
    console.log('[Database] Educational resources seeded');
  }

  // Seed motivational messages
  private async seedMotivationalMessages(): Promise<void> {
    const existing = await db.select().from(motivationalMessages);
    if (existing.length > 0) return; // Already seeded

    const messages = [
      {
        id: randomUUID(),
        message: "Your strength and courage inspire everyone around you. Each day brings you closer to healing.",
        category: "encouragement",
      },
      {
        id: randomUUID(),
        message: "Every small step forward is a victory worth celebrating. You're making incredible progress.",
        category: "progress",
      },
      {
        id: randomUUID(),
        message: "You are stronger than you know, braver than you feel, and more loved than you can imagine.",
        category: "strength",
      },
      {
        id: randomUUID(),
        message: "Healing is not just about the body - it's about the spirit. Your positivity is a powerful medicine.",
        category: "encouragement",
      },
      {
        id: randomUUID(),
        message: "Each treatment session is an investment in your future. You're building a healthier tomorrow.",
        category: "progress",
      },
      {
        id: randomUUID(),
        message: "You're not alone on this journey. Your medical team and loved ones are with you every step of the way.",
        category: "support",
      },
      {
        id: randomUUID(),
        message: "Today is a new day filled with possibilities. Focus on what you can do, not what you can't.",
        category: "encouragement",
      },
      {
        id: randomUUID(),
        message: "Your courage in facing each day is truly remarkable. Keep going - you've got this!",
        category: "strength",
      },
    ];

    for (const msg of messages) {
      await db.insert(motivationalMessages).values(msg);
    }
    console.log('[Database] Motivational messages seeded');
  }

  // Technician notification operations
  async createTechnicianNotification(notification: InsertTechnicianNotification): Promise<TechnicianNotification> {
    const [result] = await db.insert(technicianNotifications).values({
      ...notification,
      id: randomUUID(),
      createdAt: new Date(),
    }).returning();
    return result;
  }

  async getTechnicianNotifications(technicianId: string): Promise<TechnicianNotification[]> {
    return db.select().from(technicianNotifications)
      .where(eq(technicianNotifications.technicianId, technicianId))
      .orderBy(desc(technicianNotifications.createdAt));
  }

  async updateTechnicianNotificationStatus(id: string, status: string): Promise<TechnicianNotification> {
    const [result] = await db.update(technicianNotifications)
      .set({ status })
      .where(eq(technicianNotifications.id, id))
      .returning();
    return result;
  }

  async deleteTechnicianNotification(id: string): Promise<void> {
    await db.delete(technicianNotifications)
      .where(eq(technicianNotifications.id, id));
  }

  // Doctor availability operations
  async getDoctorAvailability(doctorId: string): Promise<DoctorAvailability[]> {
    return db.select().from(doctorAvailability)
      .where(and(eq(doctorAvailability.doctorId, doctorId), eq(doctorAvailability.isActive, true)))
      .orderBy(asc(doctorAvailability.availableDate), asc(doctorAvailability.startTime));
  }

  async getDoctorAvailabilityByDate(doctorId: string, date: Date): Promise<DoctorAvailability[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    
    return db.select().from(doctorAvailability)
      .where(and(
        eq(doctorAvailability.doctorId, doctorId),
        eq(doctorAvailability.isActive, true),
        gte(doctorAvailability.availableDate, startOfDay),
        lte(doctorAvailability.availableDate, endOfDay)
      ))
      .orderBy(asc(doctorAvailability.startTime));
  }

  async createDoctorAvailability(availability: InsertDoctorAvailability): Promise<DoctorAvailability> {
    const [result] = await db.insert(doctorAvailability).values({
      ...availability,
      id: randomUUID(),
      createdAt: new Date(),
    }).returning();
    return result;
  }

  async updateDoctorAvailability(id: string, availability: Partial<InsertDoctorAvailability>): Promise<DoctorAvailability> {
    const [result] = await db.update(doctorAvailability)
      .set(availability)
      .where(eq(doctorAvailability.id, id))
      .returning();
    return result;
  }

  async deleteDoctorAvailability(id: string): Promise<void> {
    await db.delete(doctorAvailability)
      .where(eq(doctorAvailability.id, id));
  }

  // Appointment operations
  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    const [result] = await db.insert(appointments).values({
      ...appointment,
      id: randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();
    return result;
  }

  async getAppointmentsByPatientId(patientId: string): Promise<Appointment[]> {
    return db.select().from(appointments)
      .where(eq(appointments.patientId, patientId))
      .orderBy(desc(appointments.appointmentDate));
  }

  async getAppointmentsByDoctorId(doctorId: string): Promise<Appointment[]> {
    return db.select().from(appointments)
      .where(eq(appointments.doctorId, doctorId))
      .orderBy(asc(appointments.appointmentDate));
  }

  async getAppointmentById(id: string): Promise<Appointment | undefined> {
    const [appointment] = await db.select().from(appointments)
      .where(eq(appointments.id, id));
    return appointment;
  }

  async updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment> {
    const [result] = await db.update(appointments)
      .set({ ...appointment, updatedAt: new Date() })
      .where(eq(appointments.id, id))
      .returning();
    return result;
  }

  async cancelAppointment(id: string): Promise<void> {
    await db.update(appointments)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(appointments.id, id));
  }

  async getBookedSlotsForDoctor(doctorId: string, date: Date): Promise<Appointment[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    
    return db.select().from(appointments)
      .where(and(
        eq(appointments.doctorId, doctorId),
        gte(appointments.appointmentDate, startOfDay),
        lte(appointments.appointmentDate, endOfDay),
        sql`${appointments.status} != 'cancelled'`
      ))
      .orderBy(asc(appointments.appointmentDate));
  }

  async getAllDoctors(): Promise<User[]> {
    return db.select().from(users)
      .where(eq(users.role, 'doctor'));
  }
}

// Memory Storage Implementation (fallback when database is not available)
export class MemStorage implements IStorage {
  private users: Map<string, User> = new Map();
  private patients: Map<string, Patient> = new Map();
  private mriScans: Map<string, MriScan> = new Map();
  private healthReminders: Map<string, HealthReminder> = new Map();
  private chatMessages: Map<string, ChatMessage> = new Map();
  private educationalResourcesMap: Map<string, EducationalResource> = new Map();
  private motivationalMessagesMap: Map<string, MotivationalMessage> = new Map();

  constructor() {
    this.seedEducationalResources();
    this.seedMotivationalMessages();
  }

  async initialize(): Promise<void> {
    // Already initialized in constructor
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.email === email);
  }

  async createUser(userData: UpsertUser): Promise<User> {
    const newUser: User = {
      id: userData.id || randomUUID(),
      username: userData.username,
      email: userData.email,
      password: userData.password,
      firstName: userData.firstName || null,
      lastName: userData.lastName || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.set(newUser.id, newUser);
    return newUser;
  }

  // Patient operations
  async getPatientByUserId(userId: string): Promise<Patient | undefined> {
    return Array.from(this.patients.values()).find(p => p.userId === userId);
  }

  async createPatient(patientData: InsertPatient): Promise<Patient> {
    const patient: Patient = {
      id: randomUUID(),
      userId: patientData.userId,
      age: patientData.age || null,
      gender: patientData.gender || null,
      height: patientData.height || null,
      weight: patientData.weight || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.patients.set(patient.id, patient);
    return patient;
  }

  async updatePatient(id: string, patientData: Partial<InsertPatient>): Promise<Patient> {
    const existing = this.patients.get(id);
    if (!existing) throw new Error("Patient not found");
    
    const updated: Patient = {
      ...existing,
      ...patientData,
      updatedAt: new Date(),
    };
    this.patients.set(id, updated);
    return updated;
  }

  // MRI scan operations
  async getMriScansByPatientId(patientId: string): Promise<MriScan[]> {
    return Array.from(this.mriScans.values())
      .filter(scan => scan.patientId === patientId)
      .sort((a, b) => {
        const dateA = a.scanDate ? new Date(a.scanDate).getTime() : 0;
        const dateB = b.scanDate ? new Date(b.scanDate).getTime() : 0;
        return dateB - dateA;
      });
  }

  async createMriScan(scanData: InsertMriScan): Promise<MriScan> {
    const scan: MriScan = {
      id: randomUUID(),
      patientId: scanData.patientId,
      fileName: scanData.fileName,
      filePath: scanData.filePath,
      scanDate: scanData.scanDate || null,
      tumorType: scanData.tumorType || null,
      tumorGrade: scanData.tumorGrade || null,
      tumorSize: scanData.tumorSize || null,
      confidence: scanData.confidence || null,
      analysisComplete: scanData.analysisComplete || null,
      createdAt: new Date(),
    };
    this.mriScans.set(scan.id, scan);
    return scan;
  }

  async updateMriScan(id: string, scanData: Partial<InsertMriScan>): Promise<MriScan> {
    const existing = this.mriScans.get(id);
    if (!existing) throw new Error("MRI scan not found");
    
    const updated: MriScan = {
      ...existing,
      ...scanData,
    };
    this.mriScans.set(id, updated);
    return updated;
  }

  async getMriScan(id: string): Promise<MriScan | undefined> {
    return this.mriScans.get(id);
  }

  // Health reminder operations
  async getHealthRemindersByPatientId(patientId: string): Promise<HealthReminder[]> {
    return Array.from(this.healthReminders.values())
      .filter(reminder => reminder.patientId === patientId)
      .sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateA - dateB;
      });
  }

  async createHealthReminder(reminderData: InsertHealthReminder): Promise<HealthReminder> {
    const reminder: HealthReminder = {
      id: randomUUID(),
      patientId: reminderData.patientId,
      title: reminderData.title,
      type: reminderData.type,
      time: reminderData.time || null,
      frequency: reminderData.frequency || null,
      completed: reminderData.completed || null,
      completedAt: reminderData.completedAt || null,
      createdAt: new Date(),
    };
    this.healthReminders.set(reminder.id, reminder);
    return reminder;
  }

  async updateHealthReminder(id: string, reminderData: Partial<InsertHealthReminder>): Promise<HealthReminder> {
    const existing = this.healthReminders.get(id);
    if (!existing) throw new Error("Health reminder not found");
    
    const updated: HealthReminder = {
      ...existing,
      ...reminderData,
    };
    this.healthReminders.set(id, updated);
    return updated;
  }

  async deleteHealthReminder(id: string): Promise<void> {
    this.healthReminders.delete(id);
  }

  // Get patients for a doctor (from scans)
  async getPatientsForDoctor(doctorId: string): Promise<any[]> {
    const doctorScans = Array.from(this.mriScans.values())
      .filter(scan => scan.assignedDoctorId === doctorId);
    
    const uniquePatientIds = [...new Set(doctorScans.map(s => s.patientId))];
    
    return uniquePatientIds.map(patientId => {
      const patient = this.patients.get(patientId);
      const user = patient ? this.users.get(patient.userId) : null;
      return patient ? {
        id: patient.id,
        age: patient.age,
        gender: patient.gender,
        user: user ? {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
        } : null
      } : null;
    }).filter(p => p);
  }

  // Create a reminder from doctor for patient
  async createDoctorReminder(doctorId: string, reminderData: InsertHealthReminder): Promise<HealthReminder> {
    const reminder: HealthReminder = {
      id: randomUUID(),
      patientId: reminderData.patientId,
      doctorId: doctorId,
      title: reminderData.title,
      type: reminderData.type,
      time: reminderData.time || null,
      frequency: reminderData.frequency || null,
      notes: (reminderData as any).notes || null,
      completed: false,
      completedAt: null,
      createdAt: new Date(),
    };
    this.healthReminders.set(reminder.id, reminder);
    return reminder;
  }

  // Chat message operations
  async getChatMessagesByPatientId(patientId: string): Promise<ChatMessage[]> {
    return Array.from(this.chatMessages.values())
      .filter(message => message.patientId === patientId)
      .sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateA - dateB;
      });
  }

  async createChatMessage(messageData: InsertChatMessage): Promise<ChatMessage> {
    const message: ChatMessage = {
      id: randomUUID(),
      patientId: messageData.patientId,
      message: messageData.message,
      isFromPatient: messageData.isFromPatient,
      contextData: messageData.contextData || null,
      createdAt: new Date(),
    };
    this.chatMessages.set(message.id, message);
    return message;
  }

  // Educational resources
  async getEducationalResources(): Promise<EducationalResource[]> {
    return Array.from(this.educationalResourcesMap.values());
  }

  async getEducationalResourcesByCategory(category: string): Promise<EducationalResource[]> {
    return Array.from(this.educationalResourcesMap.values())
      .filter(r => r.category === category);
  }

  async getEducationalResourcesForDiagnosis(tumorType: string): Promise<EducationalResource[]> {
    const allResources = Array.from(this.educationalResourcesMap.values());
    const lowerTumorType = tumorType.toLowerCase();
    
    // Filter to show only resources matching the tumor type, support, or treatment categories
    const relevantResources = allResources.filter(r => {
      const category = r.category.toLowerCase();
      return category === lowerTumorType || category === 'support' || category === 'treatment';
    });
    
    // Sort by category (tumor-specific first, then treatment, then support)
    return relevantResources.sort((a, b) => {
      const categoryOrder = { [lowerTumorType]: 0, 'treatment': 1, 'support': 2 };
      const aOrder = categoryOrder[a.category.toLowerCase()] ?? 3;
      const bOrder = categoryOrder[b.category.toLowerCase()] ?? 3;
      return aOrder - bOrder;
    });
  }

  async reseedEducationalResources(): Promise<void> {
    this.educationalResourcesMap.clear();
    this.seedEducationalResources();
  }

  // Motivational messages
  async getRandomMotivationalMessage(): Promise<MotivationalMessage | undefined> {
    const messages = Array.from(this.motivationalMessagesMap.values());
    if (messages.length === 0) return undefined;
    return messages[Math.floor(Math.random() * messages.length)];
  }

  private seedEducationalResources() {
    const resources: EducationalResource[] = [
      // ========== GLIOMA RESOURCES ==========
      {
        id: randomUUID(),
        title: "Glioma: A Comprehensive Overview",
        description: "Expert medical information from Mayo Clinic",
        content: `Gliomas are tumors that form in the brain or spinal cord from glial cells. This resource from Mayo Clinic provides comprehensive, medically-reviewed information about diagnosis, treatment options, and what to expect during your care journey.

Topics covered:
• Types of gliomas (astrocytoma, oligodendroglioma, ependymoma)
• WHO grading system (Grades 1-4)
• Surgical approaches and outcomes
• Radiation and chemotherapy protocols
• Latest targeted therapies and immunotherapies
• Clinical trials and emerging treatments`,
        category: "glioma",
        resourceType: "external_link",
        externalUrl: "https://www.mayoclinic.org/diseases-conditions/glioma/symptoms-causes/syc-20350251",
        source: "Mayo Clinic",
        readingTime: 15,
        iconClass: "fas fa-hospital",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Living with Glioblastoma: Patient Stories",
        description: "Real patients share their journey and advice",
        content: `Hear directly from patients and families navigating glioma treatment. These authentic stories provide hope, practical advice, and connection with others who understand your experience.

In this video series:
• Patients share their diagnosis experience
• Families discuss caregiving challenges and rewards
• Survivors offer advice for newly diagnosed patients
• Discussion of maintaining quality of life during treatment`,
        category: "glioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/ZfKMq-rYtnc",
        thumbnailUrl: "https://img.youtube.com/vi/ZfKMq-rYtnc/maxresdefault.jpg",
        source: "National Brain Tumor Society",
        readingTime: 12,
        iconClass: "fas fa-play-circle",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Understanding Your Glioma Diagnosis",
        description: "Neuro-oncologist explains glioma grades and treatment",
        content: `A board-certified neuro-oncologist explains glioma diagnosis in patient-friendly terms. Learn about tumor grading, molecular markers, and how your treatment plan is developed.

Key topics:
• What the pathology report means
• IDH mutation and MGMT methylation status
• How grade affects treatment decisions
• Questions to ask your medical team`,
        category: "glioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/9L_K0ynQDys",
        thumbnailUrl: "https://img.youtube.com/vi/9L_K0ynQDys/maxresdefault.jpg",
        source: "MD Anderson Cancer Center",
        readingTime: 18,
        iconClass: "fas fa-user-md",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Glioma Treatment Options",
        description: "NIH National Cancer Institute treatment guide",
        content: `The National Cancer Institute provides evidence-based treatment information reviewed by leading oncologists. This comprehensive resource covers all standard and emerging treatment approaches for adult gliomas.

Includes information on:
• Surgery (craniotomy, awake surgery, laser ablation)
• Radiation therapy types (IMRT, proton therapy, stereotactic radiosurgery)
• Chemotherapy protocols (temozolomide, PCV regimen)
• Tumor treating fields (TTFields/Optune)
• Targeted therapy and immunotherapy options
• Clinical trial information`,
        category: "glioma",
        resourceType: "external_link",
        externalUrl: "https://www.cancer.gov/types/brain/patient/adult-brain-treatment-pdq",
        source: "National Cancer Institute",
        readingTime: 20,
        iconClass: "fas fa-book-medical",
        createdAt: new Date(),
      },

      // ========== MENINGIOMA RESOURCES ==========
      {
        id: randomUUID(),
        title: "Meningioma: Expert Overview",
        description: "Johns Hopkins neurosurgery guide to meningiomas",
        content: `Johns Hopkins Medicine provides world-class expertise on meningioma diagnosis and treatment. As one of the leading brain tumor centers, they offer comprehensive information on all aspects of meningioma care.

Learn about:
• Meningioma types and locations
• When surgery is needed vs. observation
• Surgical techniques and outcomes
• Radiation options for inoperable tumors
• Long-term monitoring and follow-up`,
        category: "meningioma",
        resourceType: "external_link",
        externalUrl: "https://www.hopkinsmedicine.org/health/conditions-and-diseases/meningioma",
        source: "Johns Hopkins Medicine",
        readingTime: 12,
        iconClass: "fas fa-hospital",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Meningioma Surgery: What to Expect",
        description: "Neurosurgeon explains the surgical process",
        content: `A fellowship-trained neurosurgeon walks you through meningioma surgery step by step. Understanding the process can help reduce anxiety and prepare you for your procedure.

Topics covered:
• Pre-operative evaluation and imaging
• Types of surgical approaches
• What happens during surgery
• Recovery timeline and expectations
• Potential risks and how they're minimized
• When repeat surgery may be needed`,
        category: "meningioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/UvXPK4W_Qic",
        thumbnailUrl: "https://img.youtube.com/vi/UvXPK4W_Qic/maxresdefault.jpg",
        source: "UCLA Health",
        readingTime: 15,
        iconClass: "fas fa-user-md",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Life After Meningioma: Survivor Stories",
        description: "Patients share recovery and return to normal life",
        content: `Connect with others who have been through meningioma treatment. These patient stories offer perspective, hope, and practical advice for recovery.

Hear about:
• Returning to work and daily activities
• Managing follow-up appointments
• Dealing with anxiety about recurrence
• Finding a "new normal" after diagnosis
• Building a support network`,
        category: "meningioma",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/8iI0gHQGlWE",
        thumbnailUrl: "https://img.youtube.com/vi/8iI0gHQGlWE/maxresdefault.jpg",
        source: "American Brain Tumor Association",
        readingTime: 10,
        iconClass: "fas fa-heart",
        createdAt: new Date(),
      },

      // ========== PITUITARY TUMOR RESOURCES ==========
      {
        id: randomUUID(),
        title: "Pituitary Tumors: Complete Guide",
        description: "UCLA Pituitary Program - leading specialists",
        content: `UCLA's Pituitary Disorders Program is one of the world's leading centers for pituitary tumor treatment. Their comprehensive patient guide covers all aspects of pituitary adenomas.

Information includes:
• Types of pituitary tumors (functioning vs. non-functioning)
• Hormone-related symptoms and testing
• Medication options (especially for prolactinomas)
• Transsphenoidal surgery explained
• Hormone replacement therapy
• Long-term endocrine care`,
        category: "pituitary",
        resourceType: "external_link",
        externalUrl: "https://www.uclahealth.org/medical-services/pituitary-program/patient-resources",
        source: "UCLA Health",
        readingTime: 15,
        iconClass: "fas fa-hospital",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Pituitary Surgery: The Transsphenoidal Approach",
        description: "Endoscopic surgery through the nose explained",
        content: `Learn about minimally invasive pituitary surgery from experienced neurosurgeons. The transsphenoidal approach allows tumor removal through the nasal passages, avoiding brain surgery.

This video explains:
• How the surgery is performed
• Why this approach is preferred
• Recovery and hospital stay
• Success rates and outcomes
• When open surgery may be needed instead`,
        category: "pituitary",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/XKxaOFhT8Go",
        thumbnailUrl: "https://img.youtube.com/vi/XKxaOFhT8Go/maxresdefault.jpg",
        source: "Barrow Neurological Institute",
        readingTime: 12,
        iconClass: "fas fa-procedures",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Living with a Pituitary Tumor",
        description: "Patient experiences and endocrine management",
        content: `Patients and endocrinologists discuss life with pituitary conditions. Learn about hormone management, medication, and maintaining quality of life.

Topics include:
• Understanding your hormone levels
• Medication schedules and side effects
• Dealing with symptoms like fatigue
• Fertility considerations
• Connecting with other patients`,
        category: "pituitary",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/u84fNt1s4EI",
        thumbnailUrl: "https://img.youtube.com/vi/u84fNt1s4EI/maxresdefault.jpg",
        source: "Pituitary Network Association",
        readingTime: 14,
        iconClass: "fas fa-play-circle",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Pituitary Network Association",
        description: "Patient support organization and resources",
        content: `The Pituitary Network Association (PNA) is the world's largest organization providing support for patients with pituitary disorders. Access patient resources, support groups, and educational materials.

Resources available:
• Patient handbook (free download)
• Online support communities
• Annual patient conference
• Physician directory
• Treatment center locator`,
        category: "pituitary",
        resourceType: "external_link",
        externalUrl: "https://pituitary.org/",
        source: "Pituitary Network Association",
        readingTime: 5,
        iconClass: "fas fa-hands-helping",
        createdAt: new Date(),
      },

      // ========== SUPPORT & GENERAL RESOURCES ==========
      {
        id: randomUUID(),
        title: "American Brain Tumor Association",
        description: "Free support services for patients and families",
        content: `ABTA provides free services to brain tumor patients and caregivers including educational publications, support programs, and a patient navigation service.

Services include:
• Free publications on all tumor types
• CareLine support: 1-800-886-ABTA
• Connections support groups
• Online community forums
• Caregiver resources
• Financial assistance information`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://www.abta.org/",
        source: "American Brain Tumor Association",
        readingTime: 5,
        iconClass: "fas fa-hands-helping",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "National Brain Tumor Society",
        description: "Research, advocacy, and patient support",
        content: `NBTS invests in research and advocates for the brain tumor community. Access patient support resources, clinical trial information, and ways to get involved.

Patient resources:
• Brain tumor information by type
• Clinical trial finder
• Support programs
• Advocacy initiatives
• Research updates`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://braintumor.org/",
        source: "National Brain Tumor Society",
        readingTime: 5,
        iconClass: "fas fa-ribbon",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Finding Clinical Trials",
        description: "NIH database of brain tumor research studies",
        content: `ClinicalTrials.gov is the official database of clinical studies. Search for brain tumor trials at institutions near you and learn about eligibility requirements.

How to use:
• Search by condition (e.g., "glioblastoma")
• Filter by location and status
• Review eligibility criteria
• Contact study coordinators
• Discuss options with your oncologist`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://clinicaltrials.gov/search?cond=Brain%20Tumor",
        source: "National Institutes of Health",
        readingTime: 10,
        iconClass: "fas fa-flask",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Caregiving for Brain Tumor Patients",
        description: "Resources and support for family caregivers",
        content: `Caring for a loved one with a brain tumor is challenging. These resources provide guidance on caregiving, self-care, and finding support.

Topics covered:
• Practical caregiving tips
• Managing medications and appointments
• Communicating with medical teams
• Caregiver burnout prevention
• Respite care options
• Hospice and palliative care information`,
        category: "support",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/fM-jBY5mYqQ",
        thumbnailUrl: "https://img.youtube.com/vi/fM-jBY5mYqQ/maxresdefault.jpg",
        source: "Cancer Support Community",
        readingTime: 16,
        iconClass: "fas fa-hand-holding-heart",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Managing Treatment Side Effects",
        description: "Memorial Sloan Kettering patient guide",
        content: `MSK's comprehensive guide to managing cancer treatment side effects, written by oncology nurses and reviewed by physicians.

Side effects covered:
• Fatigue and sleep problems
• Nausea and appetite changes
• Cognitive changes ("chemo brain")
• Hair loss
• Skin changes from radiation
• Seizure management
• Steroid side effects
• When to call your doctor`,
        category: "treatment",
        resourceType: "external_link",
        externalUrl: "https://www.mskcc.org/cancer-care/patient-education/managing-symptoms-and-side-effects",
        source: "Memorial Sloan Kettering",
        readingTime: 20,
        iconClass: "fas fa-notes-medical",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Brain Tumor Nutrition Guide",
        description: "Oncology dietitian recommendations",
        content: `Proper nutrition during brain tumor treatment can improve outcomes and quality of life. This guide from oncology nutrition specialists covers dietary recommendations during treatment.

Topics include:
• Maintaining weight and muscle mass
• Foods to combat treatment side effects
• Hydration requirements
• Supplement considerations
• Managing appetite changes
• Special diets (ketogenic diet research)`,
        category: "treatment",
        resourceType: "external_link",
        externalUrl: "https://www.cancer.net/coping-with-cancer/eating-right/food-and-cancer-risk",
        source: "Cancer.Net (ASCO)",
        readingTime: 15,
        iconClass: "fas fa-utensils",
        createdAt: new Date(),
      },

      // ========== MENTAL HEALTH & WELLNESS ==========
      {
        id: randomUUID(),
        title: "Coping with a Brain Tumor Diagnosis",
        description: "Mental health support and coping strategies",
        content: `A cancer diagnosis can be overwhelming. Learn evidence-based coping strategies from mental health professionals who specialize in oncology.

Topics covered:
• Processing the initial diagnosis
• Managing anxiety and depression
• Communicating with family and friends
• Mindfulness and relaxation techniques
• When to seek professional counseling
• Building emotional resilience`,
        category: "support",
        resourceType: "article",
        externalUrl: "https://www.cancer.org/treatment/treatments-and-side-effects/emotional-side-effects.html",
        source: "American Cancer Society",
        readingTime: 12,
        iconClass: "fas fa-brain",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Meditation for Cancer Patients",
        description: "Guided meditation and stress relief techniques",
        content: `Research shows meditation can reduce anxiety and improve quality of life during cancer treatment. This video provides gentle guided meditations specifically designed for cancer patients.

Benefits include:
• Reduced anxiety and stress
• Better sleep quality
• Pain management support
• Improved emotional well-being
• Enhanced focus and clarity`,
        category: "support",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/inpok4MKVLM",
        thumbnailUrl: "https://img.youtube.com/vi/inpok4MKVLM/maxresdefault.jpg",
        source: "The Honest Guys",
        readingTime: 20,
        iconClass: "fas fa-spa",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Cancer Support Community",
        description: "Free support groups and counseling services",
        content: `The Cancer Support Community provides free professional support services including support groups, counseling, and educational workshops.

Services available:
• Online and in-person support groups
• Individual counseling
• Healthy lifestyle programs
• Family and caregiver support
• Financial navigation assistance
• 24/7 helpline: 1-888-793-9355`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://www.cancersupportcommunity.org/",
        source: "Cancer Support Community",
        readingTime: 5,
        iconClass: "fas fa-users",
        createdAt: new Date(),
      },

      // ========== EXERCISE & PHYSICAL WELLNESS ==========
      {
        id: randomUUID(),
        title: "Exercise During Cancer Treatment",
        description: "Safe exercise guidelines for brain tumor patients",
        content: `Physical activity can improve outcomes and quality of life during cancer treatment. Learn safe exercise approaches approved by oncology rehabilitation specialists.

Guidelines include:
• Benefits of exercise during treatment
• Safe activities and intensity levels
• When to avoid exercise
• Adapting exercise to your energy levels
• Balance and coordination exercises
• Working with physical therapists`,
        category: "treatment",
        resourceType: "article",
        externalUrl: "https://www.cancer.gov/about-cancer/treatment/side-effects/physical-activity",
        source: "National Cancer Institute",
        readingTime: 10,
        iconClass: "fas fa-running",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Yoga for Cancer Patients",
        description: "Gentle yoga practices for healing and recovery",
        content: `Yoga can help manage treatment side effects and improve well-being. This video offers gentle, accessible yoga practices designed for people undergoing cancer treatment.

Benefits:
• Reduced fatigue and improved energy
• Better sleep quality
• Decreased anxiety and stress
• Improved flexibility and strength
• Enhanced body awareness
• Breathing techniques for relaxation`,
        category: "treatment",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/4pKly2JojMw",
        thumbnailUrl: "https://img.youtube.com/vi/4pKly2JojMw/maxresdefault.jpg",
        source: "Yoga With Adriene",
        readingTime: 25,
        iconClass: "fas fa-heart",
        createdAt: new Date(),
      },

      // ========== FINANCIAL & PRACTICAL RESOURCES ==========
      {
        id: randomUUID(),
        title: "Financial Assistance for Cancer Patients",
        description: "Programs to help with treatment costs",
        content: `Cancer treatment can be expensive. Learn about financial assistance programs, insurance navigation, and resources to help manage costs.

Resources covered:
• Patient assistance programs
• Co-pay assistance
• Insurance navigation help
• Disability benefits
• Travel and lodging assistance
• Prescription drug assistance`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://www.cancer.org/treatment/support-programs-and-services/patient-lodging/financial-assistance.html",
        source: "American Cancer Society",
        readingTime: 15,
        iconClass: "fas fa-dollar-sign",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Navigating Health Insurance",
        description: "Understanding your coverage and rights",
        content: `Understanding your health insurance during cancer treatment is crucial. Learn about your rights, how to appeal denials, and maximize your coverage.

Topics include:
• Understanding your policy
• Prior authorization process
• Appealing claim denials
• Out-of-pocket maximums
• Patient rights and protections
• COBRA and coverage transitions`,
        category: "support",
        resourceType: "article",
        externalUrl: "https://www.cancer.net/navigating-cancer-care/managing-your-care/health-insurance",
        source: "Cancer.Net (ASCO)",
        readingTime: 12,
        iconClass: "fas fa-file-medical",
        createdAt: new Date(),
      },

      // ========== SECOND OPINION & ADVANCED CARE ==========
      {
        id: randomUUID(),
        title: "Getting a Second Opinion",
        description: "When and how to seek additional medical perspectives",
        content: `Getting a second opinion is a common and recommended practice for brain tumor patients. Learn when and how to seek additional expert opinions.

Information includes:
• Why second opinions matter
• How to find specialists
• Preparing for appointments
• What to bring with you
• Questions to ask
• National Cancer Institute-designated centers`,
        category: "treatment",
        resourceType: "article",
        externalUrl: "https://www.cancer.gov/about-cancer/diagnosis-staging/second-opinion",
        source: "National Cancer Institute",
        readingTime: 8,
        iconClass: "fas fa-user-md",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Palliative Care Explained",
        description: "Improving quality of life during treatment",
        content: `Palliative care focuses on improving quality of life and can be provided alongside curative treatment. Understand how palliative care can help at any stage.

Topics covered:
• What palliative care is (and isn't)
• Symptom management
• Emotional and spiritual support
• Communication with medical teams
• Family support
• When to consider palliative care`,
        category: "support",
        resourceType: "video",
        videoUrl: "https://www.youtube.com/embed/5dNhcBN2kgg",
        thumbnailUrl: "https://img.youtube.com/vi/5dNhcBN2kgg/maxresdefault.jpg",
        source: "Get Palliative Care",
        readingTime: 10,
        iconClass: "fas fa-hand-holding-medical",
        createdAt: new Date(),
      },

      // ========== CHILDREN & FAMILY RESOURCES ==========
      {
        id: randomUUID(),
        title: "Talking to Children About Cancer",
        description: "Age-appropriate communication strategies",
        content: `Explaining a cancer diagnosis to children can be challenging. Learn age-appropriate ways to discuss illness and maintain family communication.

Guidance includes:
• Age-appropriate explanations
• Answering difficult questions
• Maintaining routines
• Supporting children's emotions
• School communication
• Resources for kids and teens`,
        category: "support",
        resourceType: "article",
        externalUrl: "https://www.cancer.org/treatment/children-and-cancer/when-a-family-member-has-cancer/dealing-with-diagnosis.html",
        source: "American Cancer Society",
        readingTime: 15,
        iconClass: "fas fa-child",
        createdAt: new Date(),
      },

      // ========== WORK & DAILY LIFE ==========
      {
        id: randomUUID(),
        title: "Working During Cancer Treatment",
        description: "Balancing work and treatment responsibilities",
        content: `Many patients continue working during treatment. Learn about your rights, workplace accommodations, and strategies for managing work responsibilities.

Topics covered:
• Your legal rights (FMLA, ADA)
• Communicating with employers
• Requesting accommodations
• Managing fatigue at work
• When to take medical leave
• Returning to work after treatment`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://www.cancer.net/survivorship/work-and-cancer",
        source: "Cancer.Net (ASCO)",
        readingTime: 12,
        iconClass: "fas fa-briefcase",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Driving After Brain Tumor Treatment",
        description: "Safety guidelines and legal requirements",
        content: `Driving restrictions may apply after brain tumor diagnosis or treatment. Understand the guidelines and how to safely return to driving.

Information includes:
• When driving may be restricted
• Seizure and medication considerations
• State-specific requirements
• Occupational therapy evaluation
• Vehicle modifications
• Alternative transportation resources`,
        category: "treatment",
        resourceType: "article",
        externalUrl: "https://www.abta.org/brain-tumor-information/brain-tumor-side-effects/driving/",
        source: "American Brain Tumor Association",
        readingTime: 8,
        iconClass: "fas fa-car",
        createdAt: new Date(),
      },

      // ========== SURVIVORSHIP ==========
      {
        id: randomUUID(),
        title: "Brain Tumor Survivorship",
        description: "Life after treatment completion",
        content: `Completing active treatment is a major milestone. Learn about survivorship care, long-term monitoring, and thriving after brain tumor treatment.

Topics covered:
• Survivorship care plans
• Long-term follow-up schedules
• Managing late effects of treatment
• Cognitive rehabilitation
• Returning to normal activities
• Fear of recurrence`,
        category: "support",
        resourceType: "external_link",
        externalUrl: "https://www.cancer.net/survivorship/life-after-cancer",
        source: "Cancer.Net (ASCO)",
        readingTime: 15,
        iconClass: "fas fa-star",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        title: "Cognitive Rehabilitation After Brain Tumor",
        description: "Strategies for memory and thinking challenges",
        content: `Cognitive changes are common after brain tumor treatment. Learn about cognitive rehabilitation and strategies to improve thinking and memory.

Topics include:
• Understanding cognitive changes
• Memory strategies and tools
• Attention and concentration tips
• Speech and language therapy
• Occupational therapy
• Cognitive exercises and apps`,
        category: "treatment",
        resourceType: "article",
        externalUrl: "https://www.brainandspine.org.uk/information-and-support/cognitive-rehabilitation/",
        source: "Brain & Spine Foundation",
        readingTime: 12,
        iconClass: "fas fa-puzzle-piece",
        createdAt: new Date(),
      },
    ];

    resources.forEach(resource => {
      this.educationalResourcesMap.set(resource.id, resource);
    });
  }

  private seedMotivationalMessages() {
    const messages: MotivationalMessage[] = [
      {
        id: randomUUID(),
        message: "Your strength and courage inspire everyone around you. Each day brings you closer to healing.",
        category: "encouragement",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        message: "Every small step forward is a victory worth celebrating. You're making incredible progress.",
        category: "progress",
        createdAt: new Date(),
      },
      {
        id: randomUUID(),
        message: "You are stronger than you know, braver than you feel, and more loved than you can imagine.",
        category: "strength",
        createdAt: new Date(),
      },
    ];

    messages.forEach(message => {
      this.motivationalMessagesMap.set(message.id, message);
    });
  }

  // Technician notification operations (in-memory)
  private technicianNotificationsMap: Map<string, TechnicianNotification> = new Map();

  async createTechnicianNotification(notification: InsertTechnicianNotification): Promise<TechnicianNotification> {
    const newNotification: TechnicianNotification = {
      id: randomUUID(),
      scanId: notification.scanId,
      technicianId: notification.technicianId,
      doctorId: notification.doctorId,
      message: notification.message,
      status: notification.status || 'unread',
      createdAt: new Date(),
    };
    this.technicianNotificationsMap.set(newNotification.id, newNotification);
    return newNotification;
  }

  async getTechnicianNotifications(technicianId: string): Promise<TechnicianNotification[]> {
    return Array.from(this.technicianNotificationsMap.values())
      .filter(n => n.technicianId === technicianId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  async updateTechnicianNotificationStatus(id: string, status: string): Promise<TechnicianNotification> {
    const notification = this.technicianNotificationsMap.get(id);
    if (!notification) {
      throw new Error('Notification not found');
    }
    notification.status = status;
    this.technicianNotificationsMap.set(id, notification);
    return notification;
  }

  async deleteTechnicianNotification(id: string): Promise<void> {
    this.technicianNotificationsMap.delete(id);
  }

  async getMriScanById(scanId: string): Promise<MriScan | undefined> {
    return this.mriScans.get(scanId);
  }

  // Doctor availability operations (in-memory)
  private doctorAvailabilityMap: Map<string, DoctorAvailability> = new Map();

  async getDoctorAvailability(doctorId: string): Promise<DoctorAvailability[]> {
    return Array.from(this.doctorAvailabilityMap.values())
      .filter(a => a.doctorId === doctorId && a.isActive)
      .sort((a, b) => new Date(a.availableDate).getTime() - new Date(b.availableDate).getTime());
  }

  async getDoctorAvailabilityByDate(doctorId: string, date: Date): Promise<DoctorAvailability[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    
    return Array.from(this.doctorAvailabilityMap.values())
      .filter(a => 
        a.doctorId === doctorId && 
        a.isActive &&
        new Date(a.availableDate) >= startOfDay &&
        new Date(a.availableDate) <= endOfDay
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  async createDoctorAvailability(availability: InsertDoctorAvailability): Promise<DoctorAvailability> {
    const newAvailability: DoctorAvailability = {
      id: randomUUID(),
      doctorId: availability.doctorId,
      availableDate: availability.availableDate,
      startTime: availability.startTime,
      endTime: availability.endTime,
      slotDurationMinutes: availability.slotDurationMinutes || 30,
      isActive: availability.isActive ?? true,
      createdAt: new Date(),
    };
    this.doctorAvailabilityMap.set(newAvailability.id, newAvailability);
    return newAvailability;
  }

  async updateDoctorAvailability(id: string, availability: Partial<InsertDoctorAvailability>): Promise<DoctorAvailability> {
    const existing = this.doctorAvailabilityMap.get(id);
    if (!existing) throw new Error('Availability not found');
    const updated = { ...existing, ...availability };
    this.doctorAvailabilityMap.set(id, updated);
    return updated;
  }

  async deleteDoctorAvailability(id: string): Promise<void> {
    this.doctorAvailabilityMap.delete(id);
  }

  // Appointment operations (in-memory)
  private appointmentsMap: Map<string, Appointment> = new Map();

  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    const newAppointment: Appointment = {
      id: randomUUID(),
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      appointmentDate: appointment.appointmentDate,
      endTime: appointment.endTime,
      status: appointment.status || 'pending',
      reason: appointment.reason || null,
      notes: appointment.notes || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.appointmentsMap.set(newAppointment.id, newAppointment);
    return newAppointment;
  }

  async getAppointmentsByPatientId(patientId: string): Promise<Appointment[]> {
    return Array.from(this.appointmentsMap.values())
      .filter(a => a.patientId === patientId)
      .sort((a, b) => b.appointmentDate.getTime() - a.appointmentDate.getTime());
  }

  async getAppointmentsByDoctorId(doctorId: string): Promise<Appointment[]> {
    return Array.from(this.appointmentsMap.values())
      .filter(a => a.doctorId === doctorId)
      .sort((a, b) => a.appointmentDate.getTime() - b.appointmentDate.getTime());
  }

  async getAppointmentById(id: string): Promise<Appointment | undefined> {
    return this.appointmentsMap.get(id);
  }

  async updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment> {
    const existing = this.appointmentsMap.get(id);
    if (!existing) throw new Error('Appointment not found');
    const updated = { ...existing, ...appointment, updatedAt: new Date() };
    this.appointmentsMap.set(id, updated);
    return updated;
  }

  async cancelAppointment(id: string): Promise<void> {
    const existing = this.appointmentsMap.get(id);
    if (existing) {
      existing.status = 'cancelled';
      existing.updatedAt = new Date();
      this.appointmentsMap.set(id, existing);
    }
  }

  async getBookedSlotsForDoctor(doctorId: string, date: Date): Promise<Appointment[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    
    return Array.from(this.appointmentsMap.values())
      .filter(a => 
        a.doctorId === doctorId &&
        a.appointmentDate >= startOfDay &&
        a.appointmentDate <= endOfDay &&
        a.status !== 'cancelled'
      )
      .sort((a, b) => a.appointmentDate.getTime() - b.appointmentDate.getTime());
  }

  async getAllDoctors(): Promise<User[]> {
    return Array.from(this.users.values())
      .filter(u => u.role === 'doctor');
  }
}

// Choose storage implementation based on DATABASE_URL availability
let storage: IStorage;

// Check if DATABASE_URL is set after dotenv loads
if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '') {
  console.log('[Storage] Using PostgreSQL database storage');
  storage = new DatabaseStorage();
} else {
  console.log('[Storage] DATABASE_URL not found, using in-memory storage');
  storage = new MemStorage();
}

// Initialize storage
storage.initialize().catch(console.error);

export { storage };
