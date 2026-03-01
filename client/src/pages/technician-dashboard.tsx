import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { MriScan, Patient, User } from "@shared/schema";

interface UserWithProfile {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  department?: string | null;
  employeeId?: string | null;
  role: string;
}

interface PatientWithUser extends Patient {
  user?: {
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  };
}

export default function TechnicianDashboard() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<string>("");
  const [selectedDoctor, setSelectedDoctor] = useState<string>("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [respondingToNotificationId, setRespondingToNotificationId] = useState<string | null>(null);
  const [replacingScanId, setReplacingScanId] = useState<string | null>(null);

  // Update time every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Redirect to login if not authenticated or not a technician
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "Please log in to access the technician dashboard.",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
      return;
    }
    if (!isLoading && isAuthenticated && (user as UserWithProfile)?.role !== 'technician') {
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

  // Fetch all patients
  const { data: patients, isLoading: patientsLoading } = useQuery<PatientWithUser[]>({
    queryKey: ["/api/technician/patients"],
    retry: false,
  });

  // Fetch all doctors
  const { data: doctors, isLoading: doctorsLoading } = useQuery<User[]>({
    queryKey: ["/api/technician/doctors"],
    retry: false,
  });

  // Fetch scans uploaded by this technician
  const { data: scans, isLoading: scansLoading } = useQuery<MriScan[]>({
    queryKey: ["/api/technician/scans"],
    retry: false,
  });

  // Fetch notifications from doctors
  const { data: notifications, isLoading: notificationsLoading } = useQuery<{
    id: string;
    scanId: string;
    technicianId: string;
    doctorId: string;
    message: string;
    status: string;
    createdAt: string;
  }[]>({
    queryKey: ["/api/technician/notifications"],
    retry: false,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Handle responding to a notification by uploading a new image
  const handleRespondToNotification = (notification: { id: string; scanId: string; doctorId: string }) => {
    // Find the scan to get the patient ID
    const scan = scans?.find(s => s.id === notification.scanId);
    setRespondingToNotificationId(notification.id);
    setReplacingScanId(notification.scanId); // Track which scan to replace
    if (scan) {
      setSelectedPatient(scan.patientId);
      setSelectedDoctor(notification.doctorId);
      setShowUploadDialog(true);
    } else {
      toast({
        title: "Error",
        description: "Could not find the original scan. Please select patient manually.",
        variant: "destructive",
      });
      setShowUploadDialog(true);
    }
  };

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch('/api/technician/upload-scan', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Upload failed with status ${response.status}`);
      }

      return response.json();
    },
    onSuccess: async () => {
      // Mark notification as resolved if responding to one
      if (respondingToNotificationId) {
        try {
          await fetch(`/api/technician/notifications/${respondingToNotificationId}/resolve`, {
            method: 'PATCH',
            credentials: 'include',
          });
        } catch (err) {
          console.error('Failed to resolve notification:', err);
        }
      }
      
      toast({
        title: "Upload Successful",
        description: "MRI scan uploaded and sent to doctor for review.",
      });
      setShowUploadDialog(false);
      setUploadProgress(0);
      setSelectedPatient("");
      setSelectedDoctor("");
      setRespondingToNotificationId(null);
      setReplacingScanId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/technician/scans"] });
      queryClient.invalidateQueries({ queryKey: ["/api/technician/notifications"] });
    },
    onError: (error) => {
      toast({
        title: "Upload Failed",
        description: (error as Error).message || "Failed to upload MRI scan.",
        variant: "destructive",
      });
      setUploadProgress(0);
    },
  });

  // Delete notification handler
  const handleDeleteNotification = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/technician/notifications/${notificationId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Failed to delete notification');
      }
      queryClient.invalidateQueries({ queryKey: ["/api/technician/notifications"] });
      toast({
        title: "Notification Deleted",
        description: "The notification has been removed.",
      });
    } catch (err) {
      toast({
        title: "Delete Failed",
        description: "Could not delete the notification.",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!selectedPatient) {
      toast({
        title: "Patient Required",
        description: "Please select a patient before uploading.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedDoctor) {
      toast({
        title: "Doctor Required",
        description: "Please select a doctor to assign for review.",
        variant: "destructive",
      });
      return;
    }

    // Validate file type
    const allowedTypes = /\.(dcm|jpg|jpeg|png)$/i;
    if (!allowedTypes.test(file.name)) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a DICOM, JPEG, or PNG file.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (50MB)
    if (file.size > 50 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please upload a file smaller than 50MB.",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append('mriFile', file);
    formData.append('patientId', selectedPatient);
    formData.append('doctorId', selectedDoctor);
    
    // If replacing an existing scan (responding to notification), include the scan ID
    if (replacingScanId) {
      formData.append('replacesScanId', replacingScanId);
    }

    // Simulate upload progress
    setUploadProgress(0);
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 200);

    uploadMutation.mutate(formData);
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

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case 'pending_review':
        return <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">Pending Review</span>;
      case 'verified':
        return <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">Verified by Doctor</span>;
      case 'forwarded_to_patient':
        return <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">Sent to Patient</span>;
      default:
        return <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs font-medium">Unknown</span>;
    }
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center fade-in">
          <div className="w-20 h-20 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl">
            <i className="fas fa-flask text-white text-3xl"></i>
          </div>
          <h1 className="text-3xl font-bold text-cyan-600 mb-3">OncoScope</h1>
          <p className="text-muted-foreground">Loading technician dashboard...</p>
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
              <div className="h-10 w-10 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-lg">
                <i className="fas fa-flask text-white"></i>
              </div>
              <div className="hidden sm:block">
                <h1 className="text-lg font-bold text-cyan-600">OncoScope</h1>
                <p className="text-xs text-muted-foreground -mt-0.5">Technician Portal</p>
              </div>
            </div>

            {/* Right Section */}
            <div className="flex items-center space-x-4">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-foreground">
                  {(user as UserWithProfile)?.firstName} {(user as UserWithProfile)?.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(user as UserWithProfile)?.department || 'Technician'}
                </p>
              </div>
              <div className="h-10 w-10 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-xl flex items-center justify-center shadow-md">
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
            {getGreeting()}, <span className="text-cyan-600">{(user as UserWithProfile)?.firstName}</span>
          </h2>
          <p className="text-muted-foreground mt-1">
            Upload MRI scans for patients and assign to doctors for review.
          </p>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          <Card className="border-0 shadow-lg">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="p-2.5 sm:p-3 rounded-xl bg-cyan-500/10">
                  <i className="fas fa-upload text-cyan-600 text-lg sm:text-xl"></i>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Today's Uploads</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {scans?.filter(s => new Date(s.createdAt!).toDateString() === new Date().toDateString()).length || 0}
                </p>
              </div>
            </CardContent>
          </Card>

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
                  {scans?.filter(s => s.status === 'pending_review').length || 0}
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
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Verified</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {scans?.filter(s => s.status === 'verified' || s.status === 'forwarded_to_patient').length || 0}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className={`border-0 shadow-lg ${(notifications?.filter(n => n.status === 'unread').length || 0) > 0 ? 'ring-2 ring-red-500' : ''}`}>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="p-2.5 sm:p-3 rounded-xl bg-red-500/10">
                  <i className="fas fa-bell text-red-600 text-lg sm:text-xl"></i>
                </div>
                {(notifications?.filter(n => n.status === 'unread').length || 0) > 0 && (
                  <span className="animate-pulse w-3 h-3 bg-red-500 rounded-full"></span>
                )}
              </div>
              <div className="mt-4">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground">Notifications</p>
                <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1">
                  {notifications?.filter(n => n.status === 'unread').length || 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Upload Button */}
        <div className="mb-6">
          <Button
            onClick={() => setShowUploadDialog(true)}
            className="bg-gradient-to-r from-cyan-500 to-cyan-600 shadow-lg hover:shadow-xl transition-all"
          >
            <i className="fas fa-upload mr-2"></i>
            Upload New MRI Scan
          </Button>
        </div>

        {/* Recent Uploads */}
        <Card className="border-0 shadow-lg">
          <div className="h-1 bg-gradient-to-r from-cyan-500 to-cyan-600"></div>
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-cyan-500/10 rounded-xl">
                <i className="fas fa-history text-cyan-600 text-lg"></i>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">Recent Uploads</h3>
                <p className="text-xs text-muted-foreground">MRI scans you've uploaded</p>
              </div>
            </div>

            {scansLoading ? (
              <div className="text-center py-8">
                <div className="flex justify-center gap-1 mb-3">
                  <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <p className="text-muted-foreground">Loading scans...</p>
              </div>
            ) : scans && scans.length > 0 ? (
              <div className="space-y-4">
                {scans.map((scan) => (
                  <div
                    key={scan.id}
                    className="p-4 bg-card rounded-xl border border-border hover:border-cyan-500/30 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-cyan-400 to-cyan-600 rounded-xl flex items-center justify-center shrink-0">
                          <i className="fas fa-brain text-white"></i>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{scan.fileName}</p>
                          <p className="text-sm text-muted-foreground">
                            <i className="fas fa-calendar-alt mr-1"></i>
                            {new Date(scan.createdAt!).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                          {scan.tumorType && (
                            <p className="text-sm mt-1">
                              <span className="font-medium text-foreground">AI Prediction:</span>{' '}
                              <span className="text-cyan-600">{scan.tumorType}</span>
                              {scan.confidence && (
                                <span className="text-muted-foreground"> ({scan.confidence}% confidence)</span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {getStatusBadge(scan.status)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
                <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-upload text-muted-foreground text-2xl"></i>
                </div>
                <p className="text-foreground font-semibold mb-2">No Uploads Yet</p>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                  Click the upload button above to upload your first MRI scan for a patient.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notifications from Doctors */}
        {notifications && notifications.length > 0 && (
          <Card className="border-0 shadow-lg mt-6">
            <div className="h-1 bg-gradient-to-r from-red-500 to-orange-500"></div>
            <CardContent className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 bg-red-500/10 rounded-xl">
                  <i className="fas fa-bell text-red-600 text-lg"></i>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">Doctor Notifications</h3>
                  <p className="text-xs text-muted-foreground">Requests for clearer MRI images</p>
                </div>
              </div>

              <div className="space-y-3">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 rounded-xl border ${notification.status === 'unread' ? 'bg-red-50 border-red-200' : 'bg-muted/30 border-transparent'}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${notification.status === 'unread' ? 'bg-red-500' : 'bg-gray-400'}`}>
                          <i className="fas fa-user-md text-white text-sm"></i>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">
                            {notification.status === 'unread' && (
                              <span className="inline-block w-2 h-2 bg-red-500 rounded-full mr-2"></span>
                            )}
                            Clearer Image Requested
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {notification.message}
                          </p>
                          <p className="text-xs text-muted-foreground mt-2">
                            <i className="fas fa-clock mr-1"></i>
                            {new Date(notification.createdAt).toLocaleString()}
                          </p>
                          {notification.status === 'unread' && (
                            <Button
                              size="sm"
                              onClick={() => handleRespondToNotification(notification)}
                              className="mt-3 bg-gradient-to-r from-cyan-500 to-cyan-600"
                            >
                              <i className="fas fa-upload mr-2"></i>
                              Upload New Image
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className={`px-2 py-1 text-xs rounded-full ${notification.status === 'unread' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                          {notification.status}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteNotification(notification.id)}
                          className="text-gray-400 hover:text-red-500 hover:bg-red-50"
                        >
                          <i className="fas fa-trash text-sm"></i>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <i className="fas fa-upload text-cyan-600"></i>
              Upload MRI Scan
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Patient Selection */}
            <div className="space-y-2">
              <Label htmlFor="patient">Select Patient</Label>
              <Select value={selectedPatient} onValueChange={setSelectedPatient}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a patient" />
                </SelectTrigger>
                <SelectContent>
                  {patientsLoading ? (
                    <SelectItem value="loading" disabled>Loading patients...</SelectItem>
                  ) : patients && patients.length > 0 ? (
                    patients.map((patient) => (
                      <SelectItem key={patient.id} value={patient.id}>
                        {patient.user?.firstName} {patient.user?.lastName} - {patient.user?.email}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>No patients found</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Doctor Selection */}
            <div className="space-y-2">
              <Label htmlFor="doctor">Assign to Doctor</Label>
              <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a doctor for review" />
                </SelectTrigger>
                <SelectContent>
                  {doctorsLoading ? (
                    <SelectItem value="loading" disabled>Loading doctors...</SelectItem>
                  ) : doctors && doctors.length > 0 ? (
                    doctors.map((doctor) => (
                      <SelectItem key={doctor.id} value={doctor.id}>
                        Dr. {doctor.firstName} {doctor.lastName} - {doctor.specialization}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>No doctors found</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* File Upload */}
            <div className="space-y-2">
              <Label>MRI Scan File</Label>
              <div className="p-6 border-2 border-dashed border-cyan-500/30 rounded-xl bg-gradient-to-br from-cyan-500/5 to-cyan-600/5 hover:border-cyan-500/50 transition-colors">
                <div className="text-center">
                  <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <i className="fas fa-cloud-upload-alt text-white"></i>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    DICOM, JPEG, PNG (Max 50MB)
                  </p>
                  
                  {uploadMutation.isPending && (
                    <div className="mb-4 max-w-xs mx-auto">
                      <div className="relative w-full bg-muted rounded-full h-3 overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-cyan-500 to-cyan-600 rounded-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        ></div>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">
                        Uploading... {uploadProgress}%
                      </p>
                    </div>
                  )}
                  
                  <input
                    type="file"
                    id="techMriFile"
                    className="hidden"
                    accept=".dcm,.jpg,.jpeg,.png"
                    onChange={handleFileUpload}
                    disabled={uploadMutation.isPending}
                  />
                  <Button
                    onClick={() => document.getElementById('techMriFile')?.click()}
                    variant="outline"
                    className="border-2 hover:border-cyan-500 hover:bg-cyan-500/5"
                    disabled={uploadMutation.isPending || !selectedPatient || !selectedDoctor}
                  >
                    <i className="fas fa-folder-open mr-2"></i>
                    Choose File
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUploadDialog(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer className="mt-12 py-6 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-md flex items-center justify-center">
                <i className="fas fa-flask text-white text-xs"></i>
              </div>
              <span className="font-medium">OncoScope Technician</span>
            </div>
            <p>© 2026 OncoScope. Technician Portal.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
