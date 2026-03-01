import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { pool } from "./db";
import { User } from "@shared/schema";

declare global {
  namespace Express {
    interface User {
      id: string;
      username: string;
      email: string;
      password: string;
      firstName?: string | null;
      lastName?: string | null;
      role: string; // 'user', 'doctor', 'technician'
      specialization?: string | null; // For doctors
      licenseNumber?: string | null; // For doctors
      department?: string | null; // For technicians
      employeeId?: string | null; // For technicians
      createdAt?: Date | null;
      updatedAt?: Date | null;
    }
  }
}

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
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

export function setupAuth(app: Express): void {
  // Create PostgreSQL session store if DATABASE_URL is available
  const PgSession = connectPgSimple(session);
  
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "oncoscope-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      maxAge: 7 * 24 * 60 * 60 * 1000, // 1 week
    },
  };

  // Use PostgreSQL session store if database is configured
  if (process.env.DATABASE_URL) {
    sessionSettings.store = new PgSession({
      pool,
      tableName: 'sessions',
      createTableIfMissing: true,
    });
    console.log('[Auth] Using PostgreSQL session store');
  } else {
    console.log('[Auth] Using in-memory session store');
  }

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user || !(await comparePasswords(password, user.password))) {
          return done(null, false);
        }
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.serializeUser((user: Express.User, done) => done(null, user.id));
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      if (!user) {
        // User not found in database - session is stale, return false to clear it
        return done(null, false);
      }
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const existingUser = await storage.getUserByUsername(req.body.username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }

      const existingEmail = await storage.getUserByEmail(req.body.email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already exists" });
      }

      const user = await storage.createUser({
        ...req.body,
        password: await hashPassword(req.body.password),
      });

      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json({
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role || 'user',
          specialization: user.specialization,
          licenseNumber: user.licenseNumber,
          department: user.department,
          employeeId: user.employeeId,
        });
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/login", async (req, res, next) => {
    const expectedRole = req.body.role; // 'user', 'doctor', or 'technician'
    
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        return res.status(500).json({ message: "Login failed" });
      }
      
      if (!user) {
        // Get the role name for the error message
        const roleNames: Record<string, string> = {
          user: 'Patient',
          doctor: 'Doctor',
          technician: 'Technician'
        };
        const roleName = roleNames[expectedRole] || 'User';
        return res.status(401).json({ message: `Invalid ${roleName} credentials` });
      }
      
      // Check if the user's role matches the expected role from the login form
      if (expectedRole && user.role !== expectedRole) {
        const roleNames: Record<string, string> = {
          user: 'Patient',
          doctor: 'Doctor',
          technician: 'Technician'
        };
        const expectedRoleName = roleNames[expectedRole] || 'User';
        const actualRoleName = roleNames[user.role] || 'User';
        return res.status(401).json({ 
          message: `Invalid ${expectedRoleName} credentials. This account is registered as a ${actualRoleName}.` 
        });
      }
      
      req.login(user, (loginErr) => {
        if (loginErr) {
          return res.status(500).json({ message: "Login failed" });
        }
        
        res.status(200).json({
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role || 'user',
          specialization: user.specialization,
          licenseNumber: user.licenseNumber,
          department: user.department,
          employeeId: user.employeeId,
        });
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    try {
      const user = req.user as User;
      const patient = await storage.getPatientByUserId(user.id);
      
      res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role || 'user',
        specialization: user.specialization,
        licenseNumber: user.licenseNumber,
        department: user.department,
        employeeId: user.employeeId,
        hasPatientProfile: !!patient,
        patient: patient || null,
      });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}

export const isAuthenticated = (req: any, res: any, next: any) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};

// Role-based authorization middleware
export const isDoctor = (req: any, res: any, next: any) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ message: "Access denied. Doctor role required." });
  }
  next();
};

export const isTechnician = (req: any, res: any, next: any) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  if (req.user.role !== 'technician') {
    return res.status(403).json({ message: "Access denied. Technician role required." });
  }
  next();
};

export const isDoctorOrTechnician = (req: any, res: any, next: any) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  if (req.user.role !== 'doctor' && req.user.role !== 'technician') {
    return res.status(403).json({ message: "Access denied. Staff role required." });
  }
  next();
};

export { hashPassword, comparePasswords };