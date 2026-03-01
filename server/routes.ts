import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, isDoctor, isTechnician } from "./auth";
import { insertPatientSchema, insertMriScanSchema, insertHealthReminderSchema, insertChatMessageSchema } from "@shared/schema";
import { generateAIResponse, generateStreamingAIResponse, isGeminiConfigured } from "./gemini";
import multer from "multer";
import axios from 'axios';
import path from "path";
import fs from 'fs';
import FormData from 'form-data';

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /\.(dcm|jpg|jpeg|png)$/i;
    if (allowedTypes.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only DICOM, JPEG, and PNG files are allowed.'));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  setupAuth(app);

  // Doctor requests clearer MRI (notification to technician)
  app.post('/api/doctor/request-clear-image', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const { scanId, message } = req.body;
      console.log("[Notification] Request received:", { scanId, message, doctorId });
      
      if (!scanId || !message) {
        console.log("[Notification] Missing scanId or message");
        return res.status(400).json({ message: "Scan ID and message are required" });
      }
      
      // Find scan and technician
      console.log("[Notification] Looking up scan:", scanId);
      const scan = await storage.getMriScanById(scanId);
      console.log("[Notification] Scan found:", scan ? { id: scan.id, technicianId: scan.uploadedByTechnicianId } : null);
      
      if (!scan) {
        return res.status(404).json({ message: "Scan not found" });
      }
      if (!scan.uploadedByTechnicianId) {
        return res.status(400).json({ message: "Technician not found for this scan" });
      }
      
      console.log("[Notification] Creating notification for technician:", scan.uploadedByTechnicianId);
      const notification = await storage.createTechnicianNotification({
        scanId,
        technicianId: scan.uploadedByTechnicianId,
        doctorId,
        message,
        status: 'unread',
      });
      console.log("[Notification] Notification created:", notification);
      res.json(notification);
    } catch (error) {
      console.error("[Notification] Error creating technician notification:", error);
      res.status(500).json({ message: "Failed to send notification", error: String(error) });
    }
  });

  // Technician fetches notifications
  app.get('/api/technician/notifications', isTechnician, async (req: any, res) => {
    try {
      const technicianId = req.user.id;
      const notifications = await storage.getTechnicianNotifications(technicianId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching technician notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  // Technician resolves/acknowledges a notification
  app.patch('/api/technician/notifications/:id/resolve', isTechnician, async (req: any, res) => {
    try {
      const { id } = req.params;
      const notification = await storage.updateTechnicianNotificationStatus(id, 'resolved');
      res.json(notification);
    } catch (error) {
      console.error("Error resolving notification:", error);
      res.status(500).json({ message: "Failed to resolve notification" });
    }
  });

  // Technician deletes a notification
  app.delete('/api/technician/notifications/:id', isTechnician, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.deleteTechnicianNotification(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting notification:", error);
      res.status(500).json({ message: "Failed to delete notification" });
    }
  });

  // Auth routes - now handled in auth.ts

  // Patient profile routes
  app.post('/api/patients', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patientData = insertPatientSchema.parse({
        ...req.body,
        userId,
      });

      const patient = await storage.createPatient(patientData);
      res.json(patient);
    } catch (error) {
      console.error("Error creating patient:", error);
      res.status(400).json({ message: "Invalid patient data" });
    }
  });

  app.get('/api/patients/me', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }
      
      res.json(patient);
    } catch (error) {
      console.error("Error fetching patient:", error);
      res.status(500).json({ message: "Failed to fetch patient" });
    }
  });

  // =====================================================
  // TECHNICIAN ROUTES
  // =====================================================

  // Get all patients (for technician to select)
  app.get('/api/technician/patients', isTechnician, async (req: any, res) => {
    try {
      const patientsWithUsers = await storage.getAllPatientsWithUsers();
      res.json(patientsWithUsers);
    } catch (error) {
      console.error("Error fetching patients for technician:", error);
      res.status(500).json({ message: "Failed to fetch patients" });
    }
  });

  // Get all doctors (for technician to assign)
  app.get('/api/technician/doctors', isTechnician, async (req: any, res) => {
    try {
      const doctors = await storage.getAllDoctors();
      res.json(doctors);
    } catch (error) {
      console.error("Error fetching doctors:", error);
      res.status(500).json({ message: "Failed to fetch doctors" });
    }
  });

  // Get scans uploaded by this technician
  app.get('/api/technician/scans', isTechnician, async (req: any, res) => {
    try {
      const technicianId = req.user.id;
      const scans = await storage.getScansByTechnicianId(technicianId);
      res.json(scans);
    } catch (error) {
      console.error("Error fetching technician scans:", error);
      res.status(500).json({ message: "Failed to fetch scans" });
    }
  });

  // Technician uploads MRI scan for a patient and assigns to doctor
  app.post('/api/technician/upload-scan', isTechnician, upload.single('mriFile'), async (req: any, res) => {
    try {
      const technicianId = req.user.id;
      const { patientId, doctorId, replacesScanId } = req.body;

      if (!patientId) {
        return res.status(400).json({ message: "Patient ID is required" });
      }
      if (!doctorId) {
        return res.status(400).json({ message: "Doctor ID is required" });
      }
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Verify patient exists
      const patient = await storage.getPatientById(patientId);
      if (!patient) {
        return res.status(404).json({ message: "Patient not found" });
      }

      // Verify doctor exists and is a doctor
      const doctor = await storage.getUser(doctorId);
      if (!doctor || doctor.role !== 'doctor') {
        return res.status(404).json({ message: "Doctor not found" });
      }

      let scan;
      
      // If replacing an existing scan (responding to notification), update it
      if (replacesScanId) {
        console.log(`Technician ${technicianId} replacing scan ${replacesScanId} with new image`);
        scan = await storage.updateMriScan(replacesScanId, {
          fileName: req.file.originalname,
          filePath: req.file.path,
          scanDate: new Date(),
          analysisComplete: false,
          status: 'pending_review',
          // Clear previous doctor verification
          doctorVerifiedTumorType: null,
          doctorVerifiedGrade: null,
          severityLevel: null,
          doctorNotes: null,
          verifiedAt: null,
          forwardedToPatientAt: null,
        });
      } else {
        // Create new MRI scan record with workflow fields
        scan = await storage.createMriScan({
          patientId: patientId,
          fileName: req.file.originalname,
          filePath: req.file.path,
          scanDate: new Date(),
          analysisComplete: false,
          uploadedByTechnicianId: technicianId,
          assignedDoctorId: doctorId,
          status: 'pending_review',
        });
        console.log(`Technician ${technicianId} uploaded scan ${scan.id} for patient ${patientId}, assigned to doctor ${doctorId}`);
      }

      // Call Python AI model service for prediction
      const form = new FormData();
      form.append('file', fs.createReadStream(req.file.path), req.file.originalname);

      try {
        console.log(`Calling AI service for scan id=${scan.id}`);
        const aiRes = await axios.post('http://127.0.0.1:8000/predict', form, {
          headers: form.getHeaders(),
          timeout: 30000,
        });
        const aiResults = aiRes.data;
        console.log('AI service response:', aiResults);

        // Map tumor type to proper format
        let displayTumorType = aiResults.tumorType;
        let tumorGrade = null;
        
        if (displayTumorType === 'no_tumor') {
          displayTumorType = 'No Tumor';
        } else {
          displayTumorType = displayTumorType.charAt(0).toUpperCase() + displayTumorType.slice(1);
          tumorGrade = 'Grade II'; // Default grade
        }

        await storage.updateMriScan(scan.id, {
          tumorType: displayTumorType,
          confidence: Math.round(aiResults.confidence * 100),
          tumorGrade: tumorGrade,
          analysisComplete: true,
        });
      } catch (aiErr: any) {
        console.error('AI model service error for scan', scan.id, aiErr?.message || aiErr);
        await storage.updateMriScan(scan.id, {
          analysisComplete: true,
        });
      }

      res.json(scan);
    } catch (error) {
      console.error("Error uploading MRI scan by technician:", error);
      res.status(500).json({ message: "Failed to upload MRI scan" });
    }
  });

  // =====================================================
  // DOCTOR ROUTES
  // =====================================================

  // Get pending scans assigned to this doctor
  app.get('/api/doctor/scans/pending', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const scans = await storage.getPendingScansForDoctor(doctorId);
      res.json(scans);
    } catch (error) {
      console.error("Error fetching pending scans:", error);
      res.status(500).json({ message: "Failed to fetch pending scans" });
    }
  });

  // Get verified scans for this doctor
  app.get('/api/doctor/scans/verified', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const scans = await storage.getVerifiedScansForDoctor(doctorId);
      res.json(scans);
    } catch (error) {
      console.error("Error fetching verified scans:", error);
      res.status(500).json({ message: "Failed to fetch verified scans" });
    }
  });

  app.post('/api/doctor/verify-scan', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const { scanId, verifiedTumorType, verifiedGrade, severityLevel, doctorNotes, recommendedNextScanDate } = req.body;

      if (!scanId) {
        return res.status(400).json({ message: "Scan ID is required" });
      }
      if (!verifiedTumorType) {
        return res.status(400).json({ message: "Verified tumor type is required" });
      }
      // Normalize tumor type for robust comparison
      const tumorTypeNorm = (verifiedTumorType || '').replace(/[_\s]+/g, '').toLowerCase();
      if (tumorTypeNorm !== 'notumor' && !severityLevel) {
        return res.status(400).json({ message: "Severity level is required" });
      }

      // Verify scan exists and is assigned to this doctor
      const scan = await storage.getMriScanById(scanId);
      if (!scan) {
        return res.status(404).json({ message: "Scan not found" });
      }
      if (scan.assignedDoctorId !== doctorId) {
        return res.status(403).json({ message: "This scan is not assigned to you" });
      }

      // Always forward to patient upon verification
      const updateData: any = {
        doctorVerifiedTumorType: verifiedTumorType,
        doctorVerifiedGrade: verifiedGrade || null,
        severityLevel: severityLevel,
        doctorNotes: doctorNotes || null,
        recommendedNextScanDate: recommendedNextScanDate ? new Date(recommendedNextScanDate) : null,
        verifiedAt: new Date(),
        status: 'forwarded_to_patient',
        forwardedToPatientAt: new Date(),
      };

      const updatedScan = await storage.updateMriScan(scanId, updateData);

      console.log(`Doctor ${doctorId} verified scan ${scanId} - Type: ${verifiedTumorType}, Severity: ${severityLevel}, Forwarded: true`);

      res.json(updatedScan);
    } catch (error) {
      console.error("Error verifying scan:", error);
      res.status(500).json({ message: "Failed to verify scan" });
    }
  });

  // Doctor forwards a verified scan to patient
  app.post('/api/doctor/forward-to-patient', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const { scanId } = req.body;

      if (!scanId) {
        return res.status(400).json({ message: "Scan ID is required" });
      }

      // Verify scan exists and is assigned to this doctor
      const scan = await storage.getMriScanById(scanId);
      if (!scan) {
        return res.status(404).json({ message: "Scan not found" });
      }
      if (scan.assignedDoctorId !== doctorId) {
        return res.status(403).json({ message: "This scan is not assigned to you" });
      }
      if (scan.status !== 'verified') {
        return res.status(400).json({ message: "Scan must be verified before forwarding" });
      }

      const updatedScan = await storage.updateMriScan(scanId, {
        status: 'forwarded_to_patient',
        forwardedToPatientAt: new Date(),
      });

      console.log(`Doctor ${doctorId} forwarded scan ${scanId} to patient`);

      res.json(updatedScan);
    } catch (error) {
      console.error("Error forwarding scan:", error);
      res.status(500).json({ message: "Failed to forward scan" });
    }
  });

  // Get patients assigned to this doctor
  app.get('/api/doctor/patients', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const patients = await storage.getPatientsForDoctor(doctorId);
      res.json(patients);
    } catch (error) {
      console.error("Error fetching doctor's patients:", error);
      res.status(500).json({ message: "Failed to fetch patients" });
    }
  });

  // Create medicine reminder for a patient
  app.post('/api/doctor/reminders', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const { patientId, title, type, time, frequency, notes } = req.body;

      if (!patientId || !title || !type) {
        return res.status(400).json({ message: "Patient ID, title, and type are required" });
      }

      const reminder = await storage.createDoctorReminder(doctorId, {
        patientId,
        title,
        type,
        time,
        frequency,
        notes,
      } as any);

      console.log(`Doctor ${doctorId} created reminder for patient ${patientId}: ${title}`);

      res.json(reminder);
    } catch (error) {
      console.error("Error creating doctor reminder:", error);
      res.status(500).json({ message: "Failed to create reminder" });
    }
  });

  // Get reminders sent by this doctor with patient info and acknowledgment status
  app.get('/api/doctor/sent-reminders', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const reminders = await storage.getDoctorSentReminders(doctorId);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching doctor's sent reminders:", error);
      res.status(500).json({ message: "Failed to fetch sent reminders" });
    }
  });

  // Delete a reminder sent by this doctor
  app.delete('/api/doctor/reminders/:id', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const reminderId = req.params.id;
      
      console.log(`[Delete Reminder] Doctor ${doctorId} attempting to delete reminder ${reminderId}`);

      // Verify the reminder was created by this doctor
      const reminders = await storage.getDoctorSentReminders(doctorId);
      console.log(`[Delete Reminder] Found ${reminders.length} reminders for doctor`);
      
      const reminder = reminders.find((r: any) => r.id === reminderId);
      
      if (!reminder) {
        console.log(`[Delete Reminder] Reminder ${reminderId} not found in doctor's reminders`);
        return res.status(404).json({ message: "Reminder not found or you don't have permission to delete it" });
      }

      console.log(`[Delete Reminder] Deleting reminder ${reminderId}`);
      await storage.deleteHealthReminder(reminderId);
      console.log(`[Delete Reminder] Reminder ${reminderId} deleted successfully`);
      res.json({ message: "Reminder deleted successfully" });
    } catch (error) {
      console.error("Error deleting doctor reminder:", error);
      res.status(500).json({ message: "Failed to delete reminder" });
    }
  });

  // =====================================================
  // PATIENT ROUTES (for viewing forwarded results)
  // =====================================================

  // Acknowledge a reminder (patient acknowledges they've seen a doctor-prescribed reminder)
  app.post('/api/health-reminders/:id/acknowledge', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const reminderId = req.params.id;

      // Only allow patients
      if (req.user.role !== 'user') {
        return res.status(403).json({ message: "Access denied. Patients only." });
      }

      const patient = await storage.getPatientByUserId(userId);
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      // Verify the reminder belongs to this patient
      const reminders = await storage.getHealthRemindersByPatientId(patient.id);
      const reminder = reminders.find(r => r.id === reminderId);
      
      if (!reminder) {
        return res.status(404).json({ message: "Reminder not found" });
      }

      const updatedReminder = await storage.acknowledgeReminder(reminderId);
      res.json(updatedReminder);
    } catch (error) {
      console.error("Error acknowledging reminder:", error);
      res.status(500).json({ message: "Failed to acknowledge reminder" });
    }
  });

  // Get results forwarded to this patient
  app.get('/api/patient/results', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      
      // Only allow patients
      if (req.user.role !== 'user') {
        return res.status(403).json({ message: "Access denied. Patients only." });
      }

      const patient = await storage.getPatientByUserId(userId);
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const results = await storage.getForwardedScansForPatient(patient.id);
      res.json(results);
    } catch (error) {
      console.error("Error fetching patient results:", error);
      res.status(500).json({ message: "Failed to fetch results" });
    }
  });

  // MRI scan routes
  app.post('/api/mri-scans/upload', isAuthenticated, upload.single('mriFile'), async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Create MRI scan record
      const scanData = insertMriScanSchema.parse({
        patientId: patient.id,
        fileName: req.file.originalname,
        filePath: req.file.path,
        scanDate: new Date(),
        analysisComplete: false,
      });
      const scan = await storage.createMriScan(scanData);
  console.log(`Created scan record id=${scan.id}, filePath=${scan.filePath}`);

      // Call Python AI model service for real prediction
  const form = new FormData();
  form.append('file', fs.createReadStream(req.file.path), req.file.originalname);

      try {
        console.log(`Calling AI service for scan id=${scan.id} at http://127.0.0.1:8000/predict`);
        const aiRes = await axios.post('http://127.0.0.1:8000/predict', form, {
          headers: form.getHeaders(),
          timeout: 30000,
        });
        const aiResults = aiRes.data;
        console.log('AI service response:', aiResults);

        // Map tumor type to proper format with grade
        let tumorGrade = null;
        let displayTumorType = aiResults.tumorType;
        
        // Handle 'no_tumor' -> 'No Tumor' for display
        if (displayTumorType === 'no_tumor') {
          displayTumorType = 'No Tumor';
          tumorGrade = null; // No grade for normal scans
        } else {
          // Capitalize first letter for other tumor types
          displayTumorType = displayTumorType.charAt(0).toUpperCase() + displayTumorType.slice(1);
          tumorGrade = 'Grade II'; // Default grade, can be enhanced with model output
        }

        await storage.updateMriScan(scan.id, {
          tumorType: displayTumorType,
          confidence: Math.round(aiResults.confidence * 100), // Convert to percentage
          tumorGrade: tumorGrade,
          analysisComplete: true,
        });
      } catch (aiErr: any) {
        // Extract meaningful message from axios error
        let errMsg = 'AI model service error';
        if (aiErr?.response?.data) {
          try {
            errMsg = typeof aiErr.response.data === 'string' ? aiErr.response.data : JSON.stringify(aiErr.response.data);
          } catch (e) {
            errMsg = String(aiErr.response.data);
          }
        } else if (aiErr?.message) {
          errMsg = aiErr.message;
        }
        console.error('AI model service error for scan', scan.id, errMsg);
        // Mark analysis complete
        await storage.updateMriScan(scan.id, {
          analysisComplete: true,
        });
        return res.status(502).json({ message: `Failed to analyze scan: ${errMsg}` });
      }

      res.json(scan);
    } catch (error) {
      // Log full error for debugging
      console.error("Error uploading MRI scan:", error);
      if (error && (error as any).stack) {
        console.error((error as any).stack);
      }
      const msg = (error && (error as any).message) ? (error as any).message : 'Failed to upload MRI scan';
      // Return the message to the client (useful for debugging). In production, avoid returning raw error details.
      res.status(500).json({ message: msg });
    }
  });

  app.get('/api/mri-scans', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const scans = await storage.getMriScansByPatientId(patient.id);
      res.json(scans);
    } catch (error) {
      console.error("Error fetching MRI scans:", error);
      res.status(500).json({ message: "Failed to fetch MRI scans" });
    }
  });

  // Health reminders routes
  app.get('/api/health-reminders', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const reminders = await storage.getHealthRemindersByPatientId(patient.id);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching health reminders:", error);
      res.status(500).json({ message: "Failed to fetch health reminders" });
    }
  });

  app.post('/api/health-reminders', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const reminderData = insertHealthReminderSchema.parse({
        ...req.body,
        patientId: patient.id,
      });

      const reminder = await storage.createHealthReminder(reminderData);
      res.json(reminder);
    } catch (error) {
      console.error("Error creating health reminder:", error);
      res.status(400).json({ message: "Invalid reminder data" });
    }
  });

  app.put('/api/health-reminders/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const updateData = req.body;

      // Handle completedAt - convert to Date if provided, or set to null
      const sanitizedData: any = { ...updateData };
      if ('completedAt' in sanitizedData) {
        if (sanitizedData.completedAt) {
          sanitizedData.completedAt = new Date(sanitizedData.completedAt);
        } else {
          sanitizedData.completedAt = null;
        }
      }

      const reminder = await storage.updateHealthReminder(id, sanitizedData);
      res.json(reminder);
    } catch (error) {
      console.error("Error updating health reminder:", error);
      res.status(500).json({ message: "Failed to update reminder" });
    }
  });

  app.delete('/api/health-reminders/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.deleteHealthReminder(id);
      res.json({ success: true, message: "Reminder deleted successfully" });
    } catch (error) {
      console.error("Error deleting health reminder:", error);
      res.status(500).json({ message: "Failed to delete reminder" });
    }
  });

  // Chat routes - AI chatbot is only available to patients
  app.get('/api/chat/messages', isAuthenticated, async (req: any, res) => {
    try {
      // Only allow patients (role = 'user')
      if (req.user.role !== 'user') {
        return res.status(403).json({ message: "AI assistant is only available to patients" });
      }

      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const messages = await storage.getChatMessagesByPatientId(patient.id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ message: "Failed to fetch chat messages" });
    }
  });

  app.post('/api/chat/messages', isAuthenticated, async (req: any, res) => {
    try {
      // Only allow patients (role = 'user')
      if (req.user.role !== 'user') {
        return res.status(403).json({ message: "AI assistant is only available to patients" });
      }

      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const { message } = req.body;
      console.log(`[Chat] Received message from patient ${patient.id}: "${message}"`);

      // Save patient message
      const patientMessage = await storage.createChatMessage({
        patientId: patient.id,
        message,
        isFromPatient: true,
      });

      // Get latest MRI scan for context
      const latestScan = await storage.getMriScansByPatientId(patient.id).then((scans: any[]) => 
        scans.length > 0 ? scans[scans.length - 1] : null
      );

      // Build patient context for OpenAI
      const patientContext = {
        tumorType: latestScan?.tumorType || null,
        diagnosis: patient.diagnosisHistory?.[0]?.diagnosis || null,
        age: patient.age || undefined,
      };

      console.log(`[Chat] Patient context being sent to OpenAI:`, JSON.stringify(patientContext));

      // Generate AI response using OpenAI GPT-5-mini
      console.log(`[Chat] Generating AI response with OpenAI GPT-5-mini...`);
      const aiResponse = await generateAIResponse(message, patient.id, patientContext);
      console.log(`[Chat] AI response generated (length: ${aiResponse.length}): "${aiResponse.substring(0, 150)}..."`);
      
      const aiMessage = await storage.createChatMessage({
        patientId: patient.id,
        message: aiResponse,
        isFromPatient: false,
      });

      res.json({ patientMessage, aiMessage });
    } catch (error) {
      console.error("Error creating chat message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // Streaming chat endpoint - returns Server-Sent Events
  app.post('/api/chat/stream', isAuthenticated, async (req: any, res) => {
    try {
      // Only allow patients (role = 'user')
      if (req.user.role !== 'user') {
        return res.status(403).json({ message: "AI assistant is only available to patients" });
      }

      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const { message } = req.body;
      console.log(`[Chat Stream] Received message from patient ${patient.id}: "${message}"`);

      // Save patient message first
      await storage.createChatMessage({
        patientId: patient.id,
        message,
        isFromPatient: true,
      });

      // Get latest MRI scan for context
      const latestScan = await storage.getMriScansByPatientId(patient.id).then((scans: any[]) => 
        scans.length > 0 ? scans[scans.length - 1] : null
      );

      // Build patient context for AI
      const patientContext = {
        tumorType: latestScan?.tumorType || null,
        diagnosis: (patient as any).diagnosisHistory?.[0]?.diagnosis || null,
        age: patient.age || undefined,
      };

      // Set up SSE headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      // Collect the full response while streaming
      let fullResponse = '';

      // Stream the AI response
      for await (const chunk of generateStreamingAIResponse(message, patientContext)) {
        fullResponse += chunk;
        // Send each chunk as an SSE event
        res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
      }

      // Save the complete AI response to database
      await storage.createChatMessage({
        patientId: patient.id,
        message: fullResponse,
        isFromPatient: false,
      });

      // Send end signal
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      
      console.log(`[Chat Stream] Streaming complete, saved response (${fullResponse.length} chars)`);
    } catch (error) {
      console.error("Error in streaming chat:", error);
      res.write(`data: ${JSON.stringify({ error: "Failed to generate response" })}\n\n`);
      res.end();
    }
  });

  // Educational resources route
  app.get('/api/educational-resources', async (req, res) => {
    try {
      const resources = await storage.getEducationalResources();
      res.json(resources);
    } catch (error) {
      console.error("Error fetching educational resources:", error);
      res.status(500).json({ message: "Failed to fetch educational resources" });
    }
  });

  // Reseed educational resources (admin/dev route)
  app.post('/api/educational-resources/reseed', async (req, res) => {
    try {
      await storage.reseedEducationalResources();
      res.json({ message: "Educational resources reseeded successfully" });
    } catch (error) {
      console.error("Error reseeding educational resources:", error);
      res.status(500).json({ message: "Failed to reseed educational resources" });
    }
  });

  // Educational resources by category
  app.get('/api/educational-resources/category/:category', async (req, res) => {
    try {
      const { category } = req.params;
      const resources = await storage.getEducationalResourcesByCategory(category);
      res.json(resources);
    } catch (error) {
      console.error("Error fetching educational resources by category:", error);
      res.status(500).json({ message: "Failed to fetch educational resources" });
    }
  });

  // Educational resources personalized for user's diagnosis
  app.get('/api/educational-resources/personalized', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        // If no patient profile, return general resources
        const resources = await storage.getEducationalResources();
        return res.json(resources);
      }

      // Get the patient's latest MRI scan to determine tumor type
      const scans = await storage.getMriScansByPatientId(patient.id);
      const latestScan = scans.find(s => s.tumorType);
      
      if (latestScan && latestScan.tumorType) {
        // Get resources tailored to their diagnosis
        const resources = await storage.getEducationalResourcesForDiagnosis(latestScan.tumorType);
        res.json(resources);
      } else {
        // No diagnosis yet, return general resources
        const resources = await storage.getEducationalResources();
        res.json(resources);
      }
    } catch (error) {
      console.error("Error fetching personalized educational resources:", error);
      res.status(500).json({ message: "Failed to fetch educational resources" });
    }
  });

  // Motivational messages route
  app.get('/api/motivational-message', isAuthenticated, async (req, res) => {
    try {
      const message = await storage.getRandomMotivationalMessage();
      res.json(message);
    } catch (error) {
      console.error("Error fetching motivational message:", error);
      res.status(500).json({ message: "Failed to fetch motivational message" });
    }
  });

  // Dashboard stats route
  app.get('/api/dashboard/stats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.status(404).json({ message: "Patient profile not found" });
      }

      const scans = await storage.getMriScansByPatientId(patient.id);
      const reminders = await storage.getHealthRemindersByPatientId(patient.id);
      const activeReminders = reminders.filter(r => !r.completed);
      const completedReminders = reminders.filter(r => r.completed);

      // Calculate reminder adherence rate (percentage of reminders completed)
      let reminderAdherence = 0;
      if (reminders.length > 0) {
        reminderAdherence = Math.round((completedReminders.length / reminders.length) * 100);
      }

      // Calculate days active since patient profile creation
      const patientCreatedAt = patient.createdAt ? new Date(patient.createdAt) : new Date();
      const today = new Date();
      const daysActive = Math.max(1, Math.floor((today.getTime() - patientCreatedAt.getTime()) / (1000 * 60 * 60 * 24)));

      const stats = {
        totalScans: scans.length,
        reminderAdherence: reminderAdherence,
        reminders: activeReminders.length,
        daysActive: daysActive,
      } as const;

      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // AI health-check route: verifies the Python AI service is reachable and returns its status.
  app.get('/api/ai/health', async (_req, res) => {
    try {
      const aiRes = await axios.get('http://127.0.0.1:8000/', { timeout: 2000 });
      return res.json({ ok: true, upstream: aiRes.data });
    } catch (err: any) {
      console.error('AI health check failed:', err?.message || err);
      return res.status(502).json({ ok: false, error: err?.message || 'AI service unreachable' });
    }
  });

  // Serve uploaded files for download
  app.get('/api/uploads/:filename', isAuthenticated, async (req, res) => {
    try {
      const { filename } = req.params;
      const filePath = path.join(process.cwd(), 'uploads', filename);
      
      // Security check: ensure the path is within uploads directory
      const resolvedPath = path.resolve(filePath);
      const uploadsDir = path.resolve(process.cwd(), 'uploads');
      
      if (!resolvedPath.startsWith(uploadsDir)) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Check if file exists
      if (!fs.existsSync(resolvedPath)) {
        return res.status(404).json({ message: "File not found" });
      }

      // If preview query param provided, serve inline for images so <img> can render
      const preview = req.query.preview === '1' || req.query.preview === 'true';
      if (preview) {
        const ext = path.extname(resolvedPath).toLowerCase();
        let contentType = 'application/octet-stream';
        if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
        if (ext === '.png') contentType = 'image/png';
        if (ext === '.gif') contentType = 'image/gif';

        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        return res.sendFile(resolvedPath);
      }

      // Default: force download
      res.download(resolvedPath);
    } catch (error) {
      console.error("Error downloading file:", error);
      res.status(500).json({ message: "Failed to download file" });
    }
  });

  // Secure endpoint to preview or download a scan by scan id
  app.get('/api/mri-scans/:id/preview', isAuthenticated, async (req, res) => {
    try {
      const scanId = req.params.id;
      const scan = await storage.getMriScanById(scanId);
      if (!scan) return res.status(404).json({ message: 'Scan not found' });

      // Authorization: doctor/technician can view any, patient only their own forwarded scans
      const user = req.user as any;
      if (user.role === 'user') {
        // Get patient profile
        const patient = await storage.getPatientByUserId(user.id);
        if (!patient || scan.patientId !== patient.id) {
          return res.status(403).json({ message: 'Access denied' });
        }
        // Patient can only view forwarded scans
        if (!scan.forwardedToPatientAt) {
          return res.status(403).json({ message: 'Result not forwarded to patient yet' });
        }
      }

      const filename = scan.filePath?.split(/[\\/]/).pop();
      if (!filename) return res.status(404).json({ message: 'File path missing' });
      const resolvedPath = path.resolve(process.cwd(), 'uploads', filename);
      if (!fs.existsSync(resolvedPath)) return res.status(404).json({ message: 'File not found' });

      const ext = path.extname(resolvedPath).toLowerCase();
      let contentType = 'application/octet-stream';
      if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
      if (ext === '.png') contentType = 'image/png';
      if (ext === '.gif') contentType = 'image/gif';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
      return res.sendFile(resolvedPath);
    } catch (err) {
      console.error('Preview error:', err);
      res.status(500).json({ message: 'Failed to preview scan' });
    }
  });

  app.get('/api/mri-scans/:id/download', isAuthenticated, async (req, res) => {
    try {
      const scanId = req.params.id;
      const scan = await storage.getMriScanById(scanId);
      if (!scan) return res.status(404).json({ message: 'Scan not found' });

      const user = req.user as any;
      if (user.role === 'user') {
        // Get patient profile
        const patient = await storage.getPatientByUserId(user.id);
        if (!patient || scan.patientId !== patient.id) {
          return res.status(403).json({ message: 'Access denied' });
        }
        // Patient can only download forwarded scans
        if (!scan.forwardedToPatientAt) {
          return res.status(403).json({ message: 'Result not forwarded to patient yet' });
        }
      }

      const filename = scan.filePath?.split(/[\\/]/).pop();
      if (!filename) return res.status(404).json({ message: 'File path missing' });
      const resolvedPath = path.resolve(process.cwd(), 'uploads', filename);
      if (!fs.existsSync(resolvedPath)) return res.status(404).json({ message: 'File not found' });

      return res.download(resolvedPath);
    } catch (err) {
      console.error('Download error:', err);
      res.status(500).json({ message: 'Failed to download scan' });
    }
  });

  // DEBUG: return scan filePath and resolved uploads path (protected)
  app.get('/api/debug/scan/:id', isAuthenticated, async (req, res) => {
    try {
      const scanId = req.params.id;
      const scan = await storage.getMriScanById(scanId);
      if (!scan) return res.status(404).json({ message: 'Scan not found' });

      const filename = scan.filePath?.split(/[\\/]/).pop();
      const resolvedPath = filename ? path.resolve(process.cwd(), 'uploads', filename) : null;
      const exists = resolvedPath ? fs.existsSync(resolvedPath) : false;

      return res.json({ id: scanId, filePath: scan.filePath || null, fileName: filename || null, resolvedPath, exists });
    } catch (err) {
      console.error('Debug scan error:', err);
      return res.status(500).json({ message: 'Debug failed' });
    }
  });

  // =============================================
  // APPOINTMENT BOOKING ROUTES
  // =============================================

  // Get all doctors (for patient to choose from)
  app.get('/api/doctors', isAuthenticated, async (req: any, res) => {
    try {
      const doctors = await storage.getAllDoctors();
      const doctorList = doctors.map(d => ({
        id: d.id,
        firstName: d.firstName,
        lastName: d.lastName,
        specialization: d.specialization,
      }));
      return res.json(doctorList);
    } catch (err) {
      console.error('Error fetching doctors:', err);
      return res.status(500).json({ message: 'Failed to fetch doctors' });
    }
  });

  // Doctor: Get own availability
  app.get('/api/doctor/availability', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const availability = await storage.getDoctorAvailability(doctorId);
      return res.json(availability);
    } catch (err) {
      console.error('Error fetching availability:', err);
      return res.status(500).json({ message: 'Failed to fetch availability' });
    }
  });

  // Doctor: Set availability
  app.post('/api/doctor/availability', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const { availableDate, startTime, endTime, slotDurationMinutes } = req.body;
      
      if (!availableDate || !startTime || !endTime) {
        return res.status(400).json({ message: 'Date, start time, and end time are required' });
      }

      const availability = await storage.createDoctorAvailability({
        doctorId,
        availableDate: new Date(availableDate),
        startTime,
        endTime,
        slotDurationMinutes: slotDurationMinutes || 30,
      });
      
      return res.json(availability);
    } catch (err) {
      console.error('Error creating availability:', err);
      return res.status(500).json({ message: 'Failed to create availability' });
    }
  });

  // Doctor: Delete availability
  app.delete('/api/doctor/availability/:id', isDoctor, async (req: any, res) => {
    try {
      await storage.deleteDoctorAvailability(req.params.id);
      return res.json({ message: 'Availability deleted' });
    } catch (err) {
      console.error('Error deleting availability:', err);
      return res.status(500).json({ message: 'Failed to delete availability' });
    }
  });

  // Get doctor's availability for a specific date (for patients to see available slots)
  app.get('/api/doctors/:doctorId/available-slots', isAuthenticated, async (req: any, res) => {
    try {
      const { doctorId } = req.params;
      const { date } = req.query;
      
      if (!date) {
        return res.status(400).json({ message: 'Date is required' });
      }

      const selectedDate = new Date(date as string);

      // Get doctor's availability for this specific date
      const dayAvailability = await storage.getDoctorAvailabilityByDate(doctorId, selectedDate);

      if (dayAvailability.length === 0) {
        return res.json({ slots: [], message: 'Doctor is not available on this day' });
      }

      // Get already booked appointments for this date
      const bookedAppointments = await storage.getBookedSlotsForDoctor(doctorId, selectedDate);

      // Generate time slots
      const slots: { startTime: string; endTime: string; available: boolean }[] = [];
      
      for (const availability of dayAvailability) {
        const [startHour, startMin] = availability.startTime.split(':').map(Number);
        const [endHour, endMin] = availability.endTime.split(':').map(Number);
        const slotDuration = availability.slotDurationMinutes || 30;

        let currentTime = startHour * 60 + startMin; // in minutes
        const endTimeMinutes = endHour * 60 + endMin;

        while (currentTime + slotDuration <= endTimeMinutes) {
          const slotStartHour = Math.floor(currentTime / 60);
          const slotStartMin = currentTime % 60;
          const slotEndMinutes = currentTime + slotDuration;
          const slotEndHour = Math.floor(slotEndMinutes / 60);
          const slotEndMin = slotEndMinutes % 60;

          const slotStart = `${slotStartHour.toString().padStart(2, '0')}:${slotStartMin.toString().padStart(2, '0')}`;
          const slotEnd = `${slotEndHour.toString().padStart(2, '0')}:${slotEndMin.toString().padStart(2, '0')}`;

          // Check if this slot is already booked
          const isBooked = bookedAppointments.some(apt => {
            const aptStartTime = new Date(apt.appointmentDate);
            const aptHour = aptStartTime.getHours();
            const aptMin = aptStartTime.getMinutes();
            return aptHour === slotStartHour && aptMin === slotStartMin;
          });

          slots.push({
            startTime: slotStart,
            endTime: slotEnd,
            available: !isBooked,
          });

          currentTime += slotDuration;
        }
      }

      return res.json({ slots });
    } catch (err) {
      console.error('Error fetching available slots:', err);
      return res.status(500).json({ message: 'Failed to fetch available slots' });
    }
  });

  // Patient: Book an appointment
  app.post('/api/appointments', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { doctorId, date, startTime, endTime, reason } = req.body;

      if (!doctorId || !date || !startTime || !endTime) {
        return res.status(400).json({ message: 'Doctor, date, start time, and end time are required' });
      }

      // Get patient profile
      const patient = await storage.getPatientByUserId(userId);
      if (!patient) {
        return res.status(400).json({ message: 'Patient profile not found. Please complete your profile first.' });
      }

      // Create appointment date
      const appointmentDate = new Date(date);
      const [startHour, startMin] = startTime.split(':').map(Number);
      appointmentDate.setHours(startHour, startMin, 0, 0);

      const endDateTime = new Date(date);
      const [endHour, endMin] = endTime.split(':').map(Number);
      endDateTime.setHours(endHour, endMin, 0, 0);

      // Check if slot is still available
      const bookedSlots = await storage.getBookedSlotsForDoctor(doctorId, appointmentDate);
      const isSlotTaken = bookedSlots.some(apt => {
        const aptTime = new Date(apt.appointmentDate);
        return aptTime.getHours() === startHour && aptTime.getMinutes() === startMin;
      });

      if (isSlotTaken) {
        return res.status(400).json({ message: 'This time slot has already been booked' });
      }

      const appointment = await storage.createAppointment({
        patientId: patient.id,
        doctorId,
        appointmentDate,
        endTime: endDateTime,
        reason,
        status: 'confirmed',
      });

      return res.json(appointment);
    } catch (err) {
      console.error('Error creating appointment:', err);
      return res.status(500).json({ message: 'Failed to book appointment' });
    }
  });

  // Patient: Get own appointments
  app.get('/api/patient/appointments', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const patient = await storage.getPatientByUserId(userId);
      
      if (!patient) {
        return res.json([]);
      }

      const appointments = await storage.getAppointmentsByPatientId(patient.id);
      
      // Enrich with doctor info
      const enrichedAppointments = await Promise.all(appointments.map(async (apt) => {
        const doctor = await storage.getUser(apt.doctorId);
        return {
          ...apt,
          doctor: doctor ? {
            firstName: doctor.firstName,
            lastName: doctor.lastName,
            specialization: doctor.specialization,
          } : null,
        };
      }));

      return res.json(enrichedAppointments);
    } catch (err) {
      console.error('Error fetching patient appointments:', err);
      return res.status(500).json({ message: 'Failed to fetch appointments' });
    }
  });

  // Doctor: Get own appointments
  app.get('/api/doctor/appointments', isDoctor, async (req: any, res) => {
    try {
      const doctorId = req.user.id;
      const appointments = await storage.getAppointmentsByDoctorId(doctorId);
      
      // Enrich with patient info
      const enrichedAppointments = await Promise.all(appointments.map(async (apt) => {
        const patientProfile = await storage.getPatientByUserId(apt.patientId);
        let patientUser = null;
        if (patientProfile) {
          patientUser = await storage.getUser(patientProfile.userId);
        }
        return {
          ...apt,
          patient: patientUser ? {
            firstName: patientUser.firstName,
            lastName: patientUser.lastName,
          } : null,
        };
      }));

      return res.json(enrichedAppointments);
    } catch (err) {
      console.error('Error fetching doctor appointments:', err);
      return res.status(500).json({ message: 'Failed to fetch appointments' });
    }
  });

  // Cancel an appointment
  app.patch('/api/appointments/:id/cancel', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.cancelAppointment(id);
      return res.json({ message: 'Appointment cancelled' });
    } catch (err) {
      console.error('Error cancelling appointment:', err);
      return res.status(500).json({ message: 'Failed to cancel appointment' });
    }
  });

  // Doctor: Update appointment status
  app.patch('/api/doctor/appointments/:id', isDoctor, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { status, notes } = req.body;
      
      const updated = await storage.updateAppointment(id, { status, notes });
      return res.json(updated);
    } catch (err) {
      console.error('Error updating appointment:', err);
      return res.status(500).json({ message: 'Failed to update appointment' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Helper functions
function generateMockAIAnalysis() {
  const tumorTypes = ["Glioma", "Meningioma", "Pituitary"];
  const grades = ["Grade I", "Grade II", "Grade III", "Grade IV"];
  
  const tumorType = tumorTypes[Math.floor(Math.random() * tumorTypes.length)];
  const tumorGrade = grades[Math.floor(Math.random() * grades.length)];
  const tumorSize = (Math.random() * 4 + 0.5).toFixed(1); // 0.5 to 4.5 cm
  const confidence = (Math.random() * 15 + 85).toFixed(1); // 85-100%

  return {
    tumorType,
    tumorGrade,
    tumorSize,
    confidence,
  };
}

function getGradeExplanation(grade: string): string {
  switch (grade) {
    case "Grade I":
      return "slow-growing and generally considered less aggressive";
    case "Grade II":
      return "slow-growing but may spread to nearby tissue";
    case "Grade III":
      return "faster-growing and more likely to spread";
    case "Grade IV":
      return "the fastest-growing type that requires immediate attention";
    default:
      return "being carefully monitored by your medical team";
  }
}
