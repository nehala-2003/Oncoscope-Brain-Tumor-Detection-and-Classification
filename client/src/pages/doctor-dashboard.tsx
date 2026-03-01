import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MriScan } from "@shared/schema";

interface UserWithProfile {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  specialization?: string | null;
  licenseNumber?: string | null;
  role: string;
}

interface ScanWithPatient extends MriScan {
  patient?: {
    id: string;
    age: number | null;
    gender: string | null;
    user?: {
      firstName: string | null;
      lastName: string | null;
      email: string | null;
    };
  };
}

const tumorTypes = ['No Tumor', 'Glioma', 'Meningioma', 'Pituitary'];
const tumorGrades = ['Grade I', 'Grade II', 'Grade III', 'Grade IV'];
const severityLevels = [
  { value: 'low', label: 'Low', color: 'bg-green-100 text-green-800', description: 'No immediate intervention needed' },
  { value: 'moderate', label: 'Moderate', color: 'bg-yellow-100 text-yellow-800', description: 'Requires monitoring and follow-up' },
  { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-800', description: 'Requires prompt medical attention' },
  { value: 'critical', label: 'Critical', color: 'bg-red-100 text-red-800', description: 'Immediate intervention required' },
];

export default function DoctorDashboard() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [selectedScan, setSelectedScan] = useState<ScanWithPatient | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [verifiedTumorType, setVerifiedTumorType] = useState<string>("");
  const [verifiedGrade, setVerifiedGrade] = useState<string>("");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("");
  const [doctorNotes, setDoctorNotes] = useState<string>("");
  const [recommendedNextScanDate, setRecommendedNextScanDate] = useState<string>("");
  const [activeTab, setActiveTab] = useState("pending");
  
  // Notification state for requesting clearer image
  const [showNotificationDialog, setShowNotificationDialog] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [notificationLoading, setNotificationLoading] = useState(false);

  // Availability state
  const [showAddAvailabilityDialog, setShowAddAvailabilityDialog] = useState(false);
  const [newAvailability, setNewAvailability] = useState({
    availableDate: "",
    startTime: "09:00",
    endTime: "17:00",
    slotDurationMinutes: 30,
  });

  // Patients reminder state
  const [showAddReminderDialog, setShowAddReminderDialog] = useState(false);
  const [selectedPatientForReminder, setSelectedPatientForReminder] = useState<any>(null);
  const [newReminder, setNewReminder] = useState({
    title: "",
    type: "medication",
    time: "",
    frequency: "daily",
    notes: "",
  });

  const getMinDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  // Update time every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Redirect to login if not authenticated or not a doctor
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "Please log in to access the doctor dashboard.",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
      return;
    }
    if (!isLoading && isAuthenticated && (user as UserWithProfile)?.role !== 'doctor') {
      toast({
        title: "Access Denied",
        description: "You don't have permission to access this page.",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
    }
  }, [isAuthenticated, isLoading, user, toast]);

  // Fetch scans assigned to this doctor
  const { data: pendingScans, isLoading: pendingLoading } = useQuery<ScanWithPatient[]>({
    queryKey: ["/api/doctor/scans/pending"],
    retry: false,
  });

  const { data: verifiedScans, isLoading: verifiedLoading } = useQuery<ScanWithPatient[]>({
    queryKey: ["/api/doctor/scans/verified"],
    retry: false,
  });

  // Fetch doctor's availability
  const { data: availability, isLoading: availabilityLoading } = useQuery<any[]>({
    queryKey: ["/api/doctor/availability"],
    retry: false,
  });

  // Fetch doctor's appointments
  const { data: doctorAppointments, isLoading: appointmentsLoading } = useQuery<any[]>({
    queryKey: ["/api/doctor/appointments"],
    retry: false,
  });

  // Fetch doctor's patients
  const { data: doctorPatients, isLoading: patientsLoading } = useQuery<any[]>({
    queryKey: ["/api/doctor/patients"],
    retry: false,
  });

  // Fetch reminders sent by this doctor
  const { data: sentReminders, isLoading: sentRemindersLoading } = useQuery<any[]>({
    queryKey: ["/api/doctor/sent-reminders"],
    retry: false,
  });

  // Add availability mutation
  const addAvailabilityMutation = useMutation({
    mutationFn: async (data: { availableDate: string; startTime: string; endTime: string; slotDurationMinutes: number }) => {
      const response = await fetch('/api/doctor/availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to add availability');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Availability Added", description: "Your time slot has been added." });
      setShowAddAvailabilityDialog(false);
      setNewAvailability({ availableDate: "", startTime: "09:00", endTime: "17:00", slotDurationMinutes: 30 });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/availability"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add availability", variant: "destructive" });
    },
  });

  // Delete availability mutation
  const deleteAvailabilityMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/doctor/availability/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to delete availability');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Availability Removed", description: "The time slot has been removed." });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/availability"] });
    },
  });

  // Update appointment status mutation
  const updateAppointmentMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const response = await fetch(`/api/doctor/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes }),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to update appointment');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Appointment Updated", description: "The appointment has been updated." });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/appointments"] });
    },
  });

  // Create reminder for patient mutation
  const createReminderMutation = useMutation({
    mutationFn: async (data: { patientId: string; title: string; type: string; time: string; frequency: string; notes: string }) => {
      const response = await fetch('/api/doctor/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to create reminder');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Reminder Created", description: "Medicine reminder has been sent to the patient." });
      setShowAddReminderDialog(false);
      setNewReminder({ title: "", type: "medication", time: "", frequency: "daily", notes: "" });
      setSelectedPatientForReminder(null);
      // Refresh the sent reminders list to show the new reminder with "Pending" status
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/sent-reminders"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create reminder", variant: "destructive" });
    },
  });

  // Delete reminder mutation
  const deleteReminderMutation = useMutation({
    mutationFn: async (reminderId: string) => {
      const response = await fetch(`/api/doctor/reminders/${reminderId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to delete reminder');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Reminder Deleted", description: "The reminder has been removed." });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/sent-reminders"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete reminder", variant: "destructive" });
    },
  });

  // Verify and forward mutation
  const verifyMutation = useMutation({
    mutationFn: async (data: {
      scanId: string;
      verifiedTumorType: string;
      verifiedGrade: string;
      severityLevel: string;
      doctorNotes: string;
      forwardToPatient: boolean;
      recommendedNextScanDate: string;
    }) => {
      const response = await fetch('/api/doctor/verify-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || 'Verification failed');
      }

      return response.json();
    },
    onSuccess: (_, variables) => {
      toast({
        title: variables.forwardToPatient ? "Result Forwarded" : "Scan Verified",
        description: variables.forwardToPatient 
          ? "The verified result has been sent to the patient."
          : "The scan has been verified. You can forward it to the patient later.",
      });
      setShowVerifyDialog(false);
      setSelectedScan(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/scans/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/scans/verified"] });
    },
    onError: (error) => {
      toast({
        title: "Verification Failed",
        description: (error as Error).message || "Failed to verify the scan.",
        variant: "destructive",
      });
    },
  });

  // Forward to patient mutation
  const forwardMutation = useMutation({
    mutationFn: async (scanId: string) => {
      const response = await fetch('/api/doctor/forward-to-patient', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanId }),
        credentials: 'include',
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || 'Forward failed');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Result Forwarded",
        description: "The verified result has been sent to the patient.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/scans/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/doctor/scans/verified"] });
    },
    onError: (error) => {
      toast({
        title: "Forward Failed",
        description: (error as Error).message || "Failed to forward to patient.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setVerifiedTumorType("");
    setVerifiedGrade("");
    setSelectedSeverity("");
    setDoctorNotes("");
    setRecommendedNextScanDate("");
  };

  // cleanup preview URL when dialog closes
  useEffect(() => {
    if (!showVerifyDialog && scanPreviewUrl) {
      window.URL.revokeObjectURL(scanPreviewUrl);
      setScanPreviewUrl(null);
    }
  }, [showVerifyDialog, scanPreviewUrl]);

  const openVerifyDialog = (scan: ScanWithPatient) => {
    setSelectedScan(scan);
    setVerifiedTumorType(scan.tumorType || "");
    setVerifiedGrade(scan.tumorGrade || "");
    setSelectedSeverity(scan.severityLevel || "");
    setDoctorNotes(scan.doctorNotes || "");
    setShowVerifyDialog(true);

    // fetch scan preview
    const fileName = scan.filePath?.split('/').pop() || scan.fileName;
    if (!fileName) {
      setScanPreviewUrl(null);
      return;
    }

    (async () => {
      try {
        const res = await fetch(`/api/mri-scans/${scan.id}/preview`, { credentials: 'include' });
        if (!res.ok) throw new Error('Preview fetch failed');
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        setScanPreviewUrl(url);
      } catch (err) {
        console.error('Preview load error', err);
        // fallback to server preview URL
        setScanPreviewUrl(`/api/mri-scans/${scan.id}/preview`);
      }
    })();
  };

  const openFullScan = async (fileName?: string) => {
    if (!fileName) {
      toast({ title: 'Unavailable', description: 'Scan file not found.', variant: 'destructive' });
      return;
    }
    try {
      const res = await fetch(`/api/uploads/${fileName}`, { credentials: 'include' });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Failed to fetch file: ${res.status} ${text}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const w = window.open(url, '_blank', 'noopener');
      if (!w) {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      setTimeout(() => window.URL.revokeObjectURL(url), 5000);
    } catch (err) {
      console.error('Open full scan error', err);
      const message = (err as Error).message || 'Unable to open the scan.';
      toast({ title: 'Open Failed', description: `${message} Try downloading instead.`, variant: 'destructive' });
    }
  };

  const handleVerify = (forwardToPatient: boolean) => {
    if (!selectedScan) return;
    
    if (!verifiedTumorType) {
      toast({
        title: "Tumor Type Required",
        description: "Please select or verify the tumor type.",
        variant: "destructive",
      });
      return;
    }


    if (verifiedTumorType !== 'No Tumor' && !selectedSeverity) {
      toast({
        title: "Severity Level Required",
        description: "Please select a severity level for the patient.",
        variant: "destructive",
      });
      return;
    }

    verifyMutation.mutate({
      scanId: selectedScan.id,
      verifiedTumorType,
      verifiedGrade,
      severityLevel: selectedSeverity,
      doctorNotes,
      forwardToPatient,
      recommendedNextScanDate,
    });
  };

  // Send notification to technician for unclear scan
  const handleRequestClearImage = async () => {
    if (!selectedScan) return;
    setNotificationLoading(true);
    try {
      const res = await fetch('/api/doctor/request-clear-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scanId: selectedScan.id,
          technicianId: selectedScan.uploadedByTechnicianId,
          message: notificationMessage,
        }),
        credentials: 'include',
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || 'Notification failed');
      }
      toast({
        title: 'Notification Sent',
        description: 'The technician has been notified to provide a clearer image.',
      });
      setShowNotificationDialog(false);
      setNotificationMessage("");
    } catch (err) {
      toast({
        title: 'Notification Failed',
        description: (err as Error).message || 'Failed to send notification.',
        variant: 'destructive',
      });
    } finally {
      setNotificationLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const formatDate = () => {
    return currentTime.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getSeverityBadge = (severity: string | null) => {
    const level = severityLevels.find(l => l.value === severity);
    if (!level) return null;
    return (
      <span className={`px-2 py-1 ${level.color} rounded-full text-xs font-medium`}>
        {level.label}
      </span>
    );
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center fade-in">
          <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl">
            <i className="fas fa-user-md text-white text-3xl"></i>
          </div>
          <h1 className="text-3xl font-bold text-purple-600 mb-3">OncoScope</h1>
          <p className="text-muted-foreground">Loading doctor dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <i className="fas fa-user-md text-white"></i>
              </div>
              <div className="hidden sm:block">
                <h1 className="text-lg font-bold text-purple-600">OncoScope</h1>
                <p className="text-xs text-muted-foreground -mt-0.5">Doctor Portal</p>
              </div>
            </div>

            {/* Right Section */}
            <div className="flex items-center space-x-4">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-foreground">
                  Dr. {(user as UserWithProfile)?.firstName} {(user as UserWithProfile)?.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(user as UserWithProfile)?.specialization || 'Physician'}
                </p>
              </div>
              <div className="h-10 w-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md">
                <span className="text-white text-sm font-semibold">
                  {(user as UserWithProfile)?.firstName?.[0]}{(user as UserWithProfile)?.lastName?.[0]}
                </span>
              </div>
              <button
                onClick={logout}
                className="p-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-all"
                title="Sign out"
              >
                <i className="fas fa-sign-out-alt"></i>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <p className="text-sm text-muted-foreground mb-1">{formatDate()}</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            {getGreeting()}, <span className="text-purple-600">Dr. {(user as UserWithProfile)?.firstName}</span>
          </h2>
          <p className="text-muted-foreground mt-1">
            Review and verify MRI scans submitted by technicians.
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <Card className="border-0 shadow-lg">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="p-2.5 sm:p-3 rounded-xl bg-yellow-500/10">
                  <i className="fas fa-clock text-yellow-600 text-lg sm:text-xl"></i>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Pending Review</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {pendingScans?.length || 0}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="p-2.5 sm:p-3 rounded-xl bg-blue-500/10">
                  <i className="fas fa-check-circle text-blue-600 text-lg sm:text-xl"></i>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Verified Today</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {verifiedScans?.filter(s => 
                    s.verifiedAt && new Date(s.verifiedAt).toDateString() === new Date().toDateString()
                  ).length || 0}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="p-2.5 sm:p-3 rounded-xl bg-green-500/10">
                  <i className="fas fa-paper-plane text-green-600 text-lg sm:text-xl"></i>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Forwarded</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {verifiedScans?.filter(s => s.status === 'forwarded_to_patient').length || 0}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="p-2.5 sm:p-3 rounded-xl bg-purple-500/10">
                  <i className="fas fa-calendar-alt text-purple-600 text-lg sm:text-xl"></i>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Appointments</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {doctorAppointments?.length || 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs for Pending and Verified */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="bg-muted/50 p-1 rounded-xl flex-wrap">
            <TabsTrigger value="pending" className="rounded-lg data-[state=active]:bg-purple-500 data-[state=active]:text-white">
              <i className="fas fa-clock mr-2"></i>
              Pending ({pendingScans?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="verified" className="rounded-lg data-[state=active]:bg-purple-500 data-[state=active]:text-white">
              <i className="fas fa-check-circle mr-2"></i>
              Verified ({verifiedScans?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="patients" className="rounded-lg data-[state=active]:bg-purple-500 data-[state=active]:text-white">
              <i className="fas fa-users mr-2"></i>
              Patients ({doctorPatients?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="appointments" className="rounded-lg data-[state=active]:bg-purple-500 data-[state=active]:text-white">
              <i className="fas fa-calendar-alt mr-2"></i>
              Appointments
            </TabsTrigger>
            <TabsTrigger value="reminders" className="rounded-lg data-[state=active]:bg-purple-500 data-[state=active]:text-white">
              <i className="fas fa-bell mr-2"></i>
              Reminders ({sentReminders?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="availability" className="rounded-lg data-[state=active]:bg-purple-500 data-[state=active]:text-white">
              <i className="fas fa-calendar-check mr-2"></i>
              Availability
            </TabsTrigger>
          </TabsList>

          {/* Pending Scans */}
          <TabsContent value="pending">
            <Card className="border-0 shadow-lg">
              <div className="h-1 bg-gradient-to-r from-yellow-500 to-yellow-600"></div>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2.5 bg-yellow-500/10 rounded-xl">
                    <i className="fas fa-clock text-yellow-600 text-lg"></i>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Pending Review</h3>
                    <p className="text-xs text-muted-foreground">MRI scans awaiting your verification</p>
                  </div>
                </div>

                {pendingLoading ? (
                  <div className="text-center py-8">
                    <div className="flex justify-center gap-1 mb-3">
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <p className="text-muted-foreground">Loading pending scans...</p>
                  </div>
                ) : pendingScans && pendingScans.length > 0 ? (
                  <div className="space-y-4">
                    {pendingScans.map((scan) => (
                      <div
                        key={scan.id}
                        className="p-4 bg-card rounded-xl border border-border hover:border-purple-500/30 hover:shadow-md transition-all"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${
                              scan.tumorType?.toLowerCase() === 'no tumor' 
                                ? 'bg-gradient-to-br from-green-400 to-green-600' 
                                : 'bg-gradient-to-br from-purple-400 to-purple-600'
                            }`}>
                              <i className="fas fa-brain text-white text-xl"></i>
                            </div>
                            <div>
                              <p className="font-semibold text-foreground">{scan.fileName}</p>
                              <p className="text-sm text-muted-foreground">
                                Patient: {scan.patient?.user?.firstName} {scan.patient?.user?.lastName}
                                {scan.patient?.age && ` • ${scan.patient.age} years`}
                                {scan.patient?.gender && ` • ${scan.patient.gender}`}
                              </p>
                              <p className="text-sm text-muted-foreground mt-1">
                                <i className="fas fa-calendar-alt mr-1"></i>
                                {new Date(scan.createdAt!).toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric',
                                })}
                              </p>
                              {scan.tumorType && (
                                <div className="mt-2 p-2 bg-muted/50 rounded-lg">
                                  <p className="text-sm">
                                    <span className="font-medium">AI Prediction:</span>{' '}
                                    <span className="text-purple-600 font-semibold">{scan.tumorType}</span>
                                    {scan.tumorGrade && <span className="text-muted-foreground"> • {scan.tumorGrade}</span>}
                                    {scan.confidence && (
                                      <span className="text-muted-foreground"> ({scan.confidence}% confidence)</span>
                                    )}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                          <Button
                            onClick={() => openVerifyDialog(scan)}
                            className="bg-gradient-to-r from-purple-500 to-purple-600 shadow-md hover:shadow-lg"
                          >
                            <i className="fas fa-check mr-2"></i>
                            Review
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
                    <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-check-circle text-muted-foreground text-2xl"></i>
                    </div>
                    <p className="text-foreground font-semibold mb-2">All Caught Up!</p>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                      No pending scans to review. New scans will appear here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Verified Scans */}
          <TabsContent value="verified">
            <Card className="border-0 shadow-lg">
              <div className="h-1 bg-gradient-to-r from-green-500 to-green-600"></div>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2.5 bg-green-500/10 rounded-xl">
                    <i className="fas fa-check-circle text-green-600 text-lg"></i>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Verified Scans</h3>
                    <p className="text-xs text-muted-foreground">Scans you have reviewed and verified</p>
                  </div>
                </div>

                {verifiedLoading ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Loading verified scans...</p>
                  </div>
                ) : verifiedScans && verifiedScans.length > 0 ? (
                  <div className="space-y-4">
                    {verifiedScans.map((scan) => (
                      <div
                        key={scan.id}
                        className="p-4 bg-card rounded-xl border border-border"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-green-400 to-green-600 rounded-xl flex items-center justify-center shrink-0">
                              <i className="fas fa-check text-white text-xl"></i>
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <p className="font-semibold text-foreground">{scan.fileName}</p>
                                {getSeverityBadge(scan.severityLevel)}
                                {scan.status === 'forwarded_to_patient' && (
                                  <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                                    <i className="fas fa-paper-plane mr-1"></i>Sent to Patient
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                Patient: {scan.patient?.user?.firstName} {scan.patient?.user?.lastName}
                              </p>
                              <p className="text-sm mt-1">
                                <span className="font-medium">Verified:</span>{' '}
                                <span className="text-green-600">{scan.doctorVerifiedTumorType || scan.tumorType}</span>
                                {(scan.doctorVerifiedGrade || scan.tumorGrade) && (
                                  <span className="text-muted-foreground"> • {scan.doctorVerifiedGrade || scan.tumorGrade}</span>
                                )}
                              </p>
                              {scan.doctorNotes && (
                                <p className="text-sm text-muted-foreground mt-1 italic">"{scan.doctorNotes}"</p>
                              )}
                            </div>
                          </div>
                          {scan.status !== 'forwarded_to_patient' && (
                            <Button
                              onClick={() => forwardMutation.mutate(scan.id)}
                              variant="outline"
                              className="border-green-500 text-green-600 hover:bg-green-50"
                              disabled={forwardMutation.isPending}
                            >
                              <i className="fas fa-paper-plane mr-2"></i>
                              Forward to Patient
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
                    <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-folder-open text-muted-foreground text-2xl"></i>
                    </div>
                    <p className="text-foreground font-semibold mb-2">No Verified Scans</p>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                      Scans you verify will appear here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Patients Tab */}
          <TabsContent value="patients">
            <Card className="border-0 shadow-lg">
              <div className="h-1 bg-gradient-to-r from-indigo-500 to-indigo-600"></div>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-indigo-500/10 rounded-xl">
                      <i className="fas fa-users text-indigo-600 text-lg"></i>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">Your Patients</h3>
                      <p className="text-xs text-muted-foreground">Patients with scans assigned to you</p>
                    </div>
                  </div>
                </div>

                {patientsLoading ? (
                  <div className="text-center py-8">
                    <div className="flex justify-center gap-1 mb-3">
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <p className="text-sm text-muted-foreground">Loading patients...</p>
                  </div>
                ) : doctorPatients && doctorPatients.length > 0 ? (
                  <div className="grid gap-4">
                    {doctorPatients.map((patient: any) => (
                      <div key={patient.id} className="p-4 rounded-xl bg-gradient-to-r from-muted/30 to-muted/10 border border-muted/50 hover:border-indigo-300 transition-all">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center">
                              <i className="fas fa-user text-indigo-600 text-lg"></i>
                            </div>
                            <div>
                              <h4 className="font-semibold text-foreground">
                                {patient.user?.firstName} {patient.user?.lastName}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {patient.age ? `${patient.age} years` : 'Age not specified'} • {patient.gender || 'Gender not specified'}
                              </p>
                              <p className="text-xs text-muted-foreground">{patient.user?.email}</p>
                            </div>
                          </div>
                          <Button
                            onClick={() => {
                              setSelectedPatientForReminder(patient);
                              setShowAddReminderDialog(true);
                            }}
                            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                          >
                            <i className="fas fa-pills mr-2"></i>
                            Add Reminder
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-muted rounded-full mx-auto mb-4 flex items-center justify-center">
                      <i className="fas fa-users text-muted-foreground text-2xl"></i>
                    </div>
                    <p className="font-medium text-foreground mb-1">No patients yet</p>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                      Patients will appear here once scans are assigned to you.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Appointments Tab */}
          <TabsContent value="appointments">
            <Card className="border-0 shadow-lg">
              <div className="h-1 bg-gradient-to-r from-blue-500 to-blue-600"></div>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2.5 bg-blue-500/10 rounded-xl">
                    <i className="fas fa-calendar-alt text-blue-600 text-lg"></i>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Your Appointments</h3>
                    <p className="text-xs text-muted-foreground">Upcoming and past appointments with patients</p>
                  </div>
                </div>

                {appointmentsLoading ? (
                  <div className="text-center py-8">
                    <div className="flex justify-center gap-1 mb-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <p className="text-muted-foreground">Loading appointments...</p>
                  </div>
                ) : doctorAppointments && doctorAppointments.length > 0 ? (
                  <div className="space-y-4">
                    {doctorAppointments.map((apt: any) => {
                      const aptDate = new Date(apt.appointmentDate);
                      const isPast = aptDate < new Date();
                      const statusColors: Record<string, string> = {
                        pending: 'bg-yellow-100 text-yellow-800',
                        confirmed: 'bg-green-100 text-green-800',
                        completed: 'bg-blue-100 text-blue-800',
                        cancelled: 'bg-red-100 text-red-800',
                      };
                      return (
                        <div key={apt.id} className={`p-4 rounded-xl border ${isPast && apt.status !== 'completed' ? 'bg-muted/50' : 'bg-card'}`}>
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-semibold text-foreground">
                                  {apt.patient?.firstName} {apt.patient?.lastName}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-xs ${statusColors[apt.status] || 'bg-gray-100'}`}>
                                  {apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                <i className="fas fa-calendar mr-1"></i>
                                {aptDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                <i className="fas fa-clock mr-1"></i>
                                {aptDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} - {new Date(apt.endTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                              {apt.reason && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  <i className="fas fa-clipboard mr-1"></i>
                                  {apt.reason}
                                </p>
                              )}
                            </div>
                            {apt.status === 'confirmed' && (
                              <Button
                                size="sm"
                                onClick={() => updateAppointmentMutation.mutate({ id: apt.id, status: 'completed' })}
                                className="bg-green-600 hover:bg-green-700"
                              >
                                <i className="fas fa-check mr-1"></i>
                                Mark Complete
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
                    <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-calendar-times text-muted-foreground text-2xl"></i>
                    </div>
                    <p className="text-foreground font-semibold mb-2">No Appointments</p>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                      You don't have any upcoming appointments. Set your availability so patients can book.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Reminders Tab - Shows reminders sent by this doctor with acknowledgment status */}
          <TabsContent value="reminders">
            <Card className="border-0 shadow-lg">
              <div className="h-1 bg-gradient-to-r from-indigo-500 to-purple-500"></div>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2.5 bg-indigo-500/10 rounded-xl">
                    <i className="fas fa-bell text-indigo-600 text-lg"></i>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">Sent Reminders</h3>
                    <p className="text-xs text-muted-foreground">Medicine reminders you've sent to patients</p>
                  </div>
                </div>

                {sentRemindersLoading ? (
                  <div className="text-center py-8">
                    <div className="flex justify-center gap-1 mb-3">
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <p className="text-sm text-muted-foreground">Loading reminders...</p>
                  </div>
                ) : sentReminders && sentReminders.length > 0 ? (
                  <div className="space-y-4">
                    {sentReminders.map((reminder: any) => (
                      <div
                        key={reminder.id}
                        className="p-4 rounded-xl border border-border bg-gradient-to-r from-muted/30 to-muted/10 hover:shadow-md transition-all"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center shrink-0">
                              <i className="fas fa-pills text-white"></i>
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <p className="font-semibold text-foreground">{reminder.title}</p>
                                <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                                  {reminder.type}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                <i className="fas fa-user mr-1"></i>
                                {reminder.patientUser?.firstName} {reminder.patientUser?.lastName}
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                <i className="fas fa-clock mr-1"></i>
                                {reminder.time || 'No time set'} • {reminder.frequency || 'daily'}
                              </p>
                              {reminder.notes && (
                                <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                                  <i className="fas fa-info-circle mr-1"></i>
                                  {reminder.notes}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground mt-1">
                                Created: {new Date(reminder.createdAt).toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {reminder.acknowledged ? (
                              <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 flex items-center gap-1">
                                <i className="fas fa-check-circle"></i>
                                Acknowledged
                              </span>
                            ) : (
                              <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 flex items-center gap-1">
                                <i className="fas fa-clock"></i>
                                Pending
                              </span>
                            )}
                            {reminder.acknowledgedAt && (
                              <p className="text-xs text-green-600 dark:text-green-400">
                                {new Date(reminder.acknowledgedAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            )}
                            {reminder.completed && (
                              <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 flex items-center gap-1">
                                <i className="fas fa-check"></i>
                                Completed
                              </span>
                            )}
                            <button
                              onClick={() => {
                                if (window.confirm('Are you sure you want to delete this reminder?')) {
                                  deleteReminderMutation.mutate(reminder.id);
                                }
                              }}
                              disabled={deleteReminderMutation.isPending}
                              className="mt-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900 dark:text-red-200 dark:hover:bg-red-800 flex items-center gap-1 transition-colors"
                              title="Delete this reminder"
                            >
                              <i className="fas fa-trash"></i>
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
                    <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-bell-slash text-muted-foreground text-2xl"></i>
                    </div>
                    <p className="text-foreground font-semibold mb-2">No Reminders Sent</p>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                      You haven't sent any medicine reminders yet. Go to the Patients tab to add reminders.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Availability Tab */}
          <TabsContent value="availability">
            <Card className="border-0 shadow-lg">
              <div className="h-1 bg-gradient-to-r from-teal-500 to-teal-600"></div>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-teal-500/10 rounded-xl">
                      <i className="fas fa-calendar-check text-teal-600 text-lg"></i>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">Your Availability</h3>
                      <p className="text-xs text-muted-foreground">Set your available time slots for appointments</p>
                    </div>
                  </div>
                  <Button onClick={() => setShowAddAvailabilityDialog(true)} className="bg-teal-600 hover:bg-teal-700">
                    <i className="fas fa-plus mr-2"></i>
                    Add Time Slot
                  </Button>
                </div>

                {availabilityLoading ? (
                  <div className="text-center py-8">
                    <div className="flex justify-center gap-1 mb-3">
                      <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <p className="text-muted-foreground">Loading availability...</p>
                  </div>
                ) : availability && availability.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {availability.map((slot: any) => {
                      const slotDate = new Date(slot.availableDate);
                      const isPast = slotDate < new Date();
                      return (
                        <div key={slot.id} className={`p-4 rounded-xl border ${isPast ? 'bg-gray-100 border-gray-200' : 'bg-teal-50 border-teal-200'}`}>
                          <div className="flex items-start justify-between">
                            <div>
                              <p className={`font-semibold ${isPast ? 'text-gray-500' : 'text-teal-800'}`}>
                                {slotDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                              </p>
                              <p className={isPast ? 'text-gray-500' : 'text-teal-700'}>
                                {slot.startTime} - {slot.endTime}
                              </p>
                              <p className={`text-sm ${isPast ? 'text-gray-400' : 'text-teal-600'}`}>
                                {slot.slotDurationMinutes} min slots
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={() => deleteAvailabilityMutation.mutate(slot.id)}
                            >
                              <i className="fas fa-trash"></i>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
                    <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-clock text-muted-foreground text-2xl"></i>
                    </div>
                    <p className="text-foreground font-semibold mb-2">No Availability Set</p>
                    <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                      Add your available time slots so patients can book appointments with you.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Add Availability Dialog */}
      <Dialog open={showAddAvailabilityDialog} onOpenChange={setShowAddAvailabilityDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <i className="fas fa-calendar-plus text-teal-600"></i>
              Add Available Time Slot
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={newAvailability.availableDate}
                min={getMinDate()}
                onChange={(e) => setNewAvailability({ ...newAvailability, availableDate: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input
                  type="time"
                  value={newAvailability.startTime}
                  onChange={(e) => setNewAvailability({ ...newAvailability, startTime: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input
                  type="time"
                  value={newAvailability.endTime}
                  onChange={(e) => setNewAvailability({ ...newAvailability, endTime: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Slot Duration (minutes)</Label>
              <Select
                value={newAvailability.slotDurationMinutes.toString()}
                onValueChange={(v) => setNewAvailability({ ...newAvailability, slotDurationMinutes: parseInt(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddAvailabilityDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => addAvailabilityMutation.mutate(newAvailability)}
              disabled={!newAvailability.availableDate || addAvailabilityMutation.isPending}
              className="bg-teal-600 hover:bg-teal-700"
            >
              {addAvailabilityMutation.isPending ? 'Adding...' : 'Add Availability'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Verify Dialog */}
      <Dialog open={showVerifyDialog} onOpenChange={setShowVerifyDialog}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <i className="fas fa-stethoscope text-purple-600"></i>
              Verify MRI Scan
            </DialogTitle>
          </DialogHeader>

          {selectedScan && (
            <div className="space-y-6 py-4">
              {/* Patient Info */}
              <div className="p-4 bg-muted/50 rounded-xl">
                <h4 className="font-semibold text-foreground mb-2">Patient Information</h4>
                <p className="text-sm text-muted-foreground">
                  <strong>Name:</strong> {selectedScan.patient?.user?.firstName} {selectedScan.patient?.user?.lastName}
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong>Age:</strong> {selectedScan.patient?.age || 'N/A'} • 
                  <strong> Gender:</strong> {selectedScan.patient?.gender || 'N/A'}
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong>Scan File:</strong> {selectedScan.fileName}
                </p>
              </div>

              {/* Scan Preview */}
              {scanPreviewUrl && (
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex flex-col items-center">
                    <div className="overflow-auto w-full flex justify-center" style={{ maxHeight: '50vh' }}>
                      <img
                        src={scanPreviewUrl}
                        alt="Scan preview"
                        className="max-h-[350px] w-auto rounded-md object-contain"
                        style={{ transform: `scale(${zoom})`, transition: 'transform 120ms ease' }}
                        draggable={false}
                      />
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setZoom(z => Math.min(z + 0.25, 3)); }}>
                        <i className="fas fa-search-plus"></i>
                      </Button>
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setZoom(z => Math.max(z - 0.25, 0.5)); }}>
                        <i className="fas fa-search-minus"></i>
                      </Button>
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setZoom(1); }}>
                        Reset
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* AI Prediction */}
              <div className="p-4 bg-purple-50 rounded-xl border border-purple-200">
                <h4 className="font-semibold text-purple-800 mb-2">
                  <i className="fas fa-microchip mr-2"></i>
                  AI Prediction
                </h4>
                <p className="text-purple-700">
                  <strong>Tumor Type:</strong> {selectedScan.tumorType || 'Not detected'}
                </p>
                {selectedScan.tumorGrade && (
                  <p className="text-purple-700">
                    <strong>Grade:</strong> {selectedScan.tumorGrade}
                  </p>
                )}
                {selectedScan.confidence && (
                  <p className="text-purple-700">
                    <strong>Confidence:</strong> {selectedScan.confidence}%
                  </p>
                )}
              </div>

              {/* Doctor Verification */}
              <div className="space-y-4">
                <h4 className="font-semibold text-foreground">Your Verification</h4>

                {/* Tumor Type */}
                <div className="space-y-2">
                  <Label>Verified Tumor Type</Label>
                  <Select value={verifiedTumorType} onValueChange={setVerifiedTumorType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select tumor type" />
                    </SelectTrigger>
                    <SelectContent>
                      {tumorTypes.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Grade */}
                {verifiedTumorType && verifiedTumorType !== 'No Tumor' && (
                  <div className="space-y-2">
                    <Label>Tumor Grade</Label>
                    <Select value={verifiedGrade} onValueChange={setVerifiedGrade}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select grade" />
                      </SelectTrigger>
                      <SelectContent>
                        {tumorGrades.map((grade) => (
                          <SelectItem key={grade} value={grade}>{grade}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Severity Level - only show if tumor type is not 'No Tumor' */}
                {verifiedTumorType && verifiedTumorType !== 'No Tumor' && (
                  <div className="space-y-2">
                    <Label>Severity Level</Label>
                    <Select value={selectedSeverity} onValueChange={setSelectedSeverity}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select severity level" />
                      </SelectTrigger>
                      <SelectContent>
                        {severityLevels.map((level) => (
                          <SelectItem key={level.value} value={level.value}>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded ${level.color} text-xs`}>{level.label}</span>
                              <span className="text-xs text-muted-foreground">{level.description}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Doctor Notes */}
                <div className="space-y-2">
                  <Label>Notes for Patient (Optional)</Label>
                  <Textarea
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    placeholder="Add any notes or recommendations for the patient..."
                    rows={3}
                  />
                </div>

                {/* Recommended Next Scan Date */}
                <div className="space-y-2">
                  <Label>Recommended Next Scan Date (Optional)</Label>
                  <Input
                    type="date"
                    value={recommendedNextScanDate}
                    onChange={(e) => setRecommendedNextScanDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">Recommend when the patient should have their next MRI scan</p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowVerifyDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => handleVerify(false)}
              disabled={verifyMutation.isPending}
              className="border-blue-500 text-blue-600 hover:bg-blue-50"
            >
              <i className="fas fa-check mr-2"></i>
              Verify Only
            </Button>
            <Button
              onClick={() => handleVerify(true)}
              disabled={verifyMutation.isPending}
              className="bg-gradient-to-r from-green-500 to-green-600"
            >
              <i className="fas fa-paper-plane mr-2"></i>
              Verify & Forward
            </Button>
            <Button
              variant="destructive"
              onClick={() => setShowNotificationDialog(true)}
              disabled={notificationLoading}
              className="ml-auto"
            >
              <i className="fas fa-exclamation-triangle mr-2"></i>
              Request Clearer Image
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Clearer Image Dialog */}
      <Dialog open={showNotificationDialog} onOpenChange={setShowNotificationDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Clearer MRI Image</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-muted-foreground text-sm">This will notify the technician to upload a clearer MRI scan for this patient. Optionally, add a message for the technician.</p>
            <Textarea
              value={notificationMessage}
              onChange={e => setNotificationMessage(e.target.value)}
              placeholder="Optional message to technician..."
              rows={3}
              className="resize-none"
            />
          </div>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowNotificationDialog(false)} disabled={notificationLoading}>
              Cancel
            </Button>
            <Button onClick={handleRequestClearImage} disabled={notificationLoading} className="bg-gradient-to-r from-red-500 to-orange-500 text-white">
              {notificationLoading ? 'Sending...' : 'Send Notification'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Medicine Reminder Dialog */}
      <Dialog open={showAddReminderDialog} onOpenChange={setShowAddReminderDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <i className="fas fa-pills text-indigo-600"></i>
              Add Medicine Reminder
            </DialogTitle>
          </DialogHeader>
          {selectedPatientForReminder && (
            <div className="p-3 bg-muted/50 rounded-lg mb-4">
              <p className="text-sm font-medium">
                Patient: {selectedPatientForReminder.user?.firstName} {selectedPatientForReminder.user?.lastName}
              </p>
              <p className="text-xs text-muted-foreground">{selectedPatientForReminder.user?.email}</p>
            </div>
          )}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Medicine / Reminder Title *</Label>
              <Input
                placeholder="e.g., Temozolomide 150mg"
                value={newReminder.title}
                onChange={(e) => setNewReminder({ ...newReminder, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Type *</Label>
              <Select value={newReminder.type} onValueChange={(v) => setNewReminder({ ...newReminder, type: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="medication">Medication</SelectItem>
                  <SelectItem value="hydration">Hydration</SelectItem>
                  <SelectItem value="diet">Diet</SelectItem>
                  <SelectItem value="rest">Rest</SelectItem>
                  <SelectItem value="exercise">Exercise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Time</Label>
                <Input
                  type="time"
                  value={newReminder.time}
                  onChange={(e) => setNewReminder({ ...newReminder, time: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Frequency</Label>
                <Select value={newReminder.frequency} onValueChange={(v) => setNewReminder({ ...newReminder, frequency: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="as_needed">As Needed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Instructions / Notes</Label>
              <Textarea
                placeholder="e.g., Take with food, avoid alcohol..."
                value={newReminder.notes}
                onChange={(e) => setNewReminder({ ...newReminder, notes: e.target.value })}
                rows={3}
                className="resize-none"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-2 mt-4">
            <Button variant="outline" onClick={() => {
              setShowAddReminderDialog(false);
              setNewReminder({ title: "", type: "medication", time: "", frequency: "daily", notes: "" });
              setSelectedPatientForReminder(null);
            }}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedPatientForReminder && newReminder.title) {
                  createReminderMutation.mutate({
                    patientId: selectedPatientForReminder.id,
                    ...newReminder,
                  });
                }
              }}
              disabled={!newReminder.title || createReminderMutation.isPending}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
            >
              {createReminderMutation.isPending ? 'Creating...' : 'Create Reminder'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer className="mt-12 py-6 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 bg-gradient-to-br from-purple-500 to-purple-600 rounded-md flex items-center justify-center">
                <i className="fas fa-user-md text-white text-xs"></i>
              </div>
              <span className="font-medium">OncoScope Doctor</span>
            </div>
            <p>© 2026 OncoScope. Doctor Portal.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
