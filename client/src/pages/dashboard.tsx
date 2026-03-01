import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useReminderNotifications } from "@/hooks/use-reminder-notifications";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import PatientResults from "@/components/patient-results";
import AiChatbot from "@/components/ai-chatbot";
import HealthReminders from "@/components/health-reminders";
import ProgressVisualization from "@/components/progress-visualization";
import EducationalResources from "@/components/educational-resources";
import MotivationalMessage from "@/components/motivational-message";
import PatientAppointments from "@/components/patient-appointments";
import type { MriScan, HealthReminder } from "@shared/schema";

interface DashboardStats {
  totalScans: number;
  reminderAdherence: number;
  reminders: number;
  daysActive: number;
}

interface UserWithProfile {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  hasPatientProfile?: boolean;
}

export default function Dashboard() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { toast } = useToast();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showUploadFromQuickAction, setShowUploadFromQuickAction] = useState(false);

  // Enable reminder notifications
  useReminderNotifications();

  // Update time every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    retry: false,
  });

  const { data: scans, isLoading: scansLoading } = useQuery<MriScan[]>({
    queryKey: ["/api/mri-scans"],
    retry: false,
  });

  const { data: reminders } = useQuery<HealthReminder[]>({
    queryKey: ["/api/health-reminders"],
    retry: false,
  });

  // Selected diagnosis chosen from scan results (passed to resources)
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<string | null>(null);

  // Get upcoming reminders for notifications
  const upcomingReminders = reminders?.filter(r => !r.completed && r.frequency === "daily") || [];
  const unreadNotifications = upcomingReminders.length;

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

  const handleQuickAction = (action: string) => {
    switch (action) {
      case "upload":
        // Scroll to MRI upload section and trigger upload
        const uploadSection = document.querySelector('[data-testid="button-new-scan"]');
        if (uploadSection) {
          uploadSection.scrollIntoView({ behavior: 'smooth' });
          (uploadSection as HTMLButtonElement).click();
        }
        break;
      case "reminder":
        // Scroll to reminders and open add dialog
        const reminderSection = document.querySelector('[data-testid="button-add-reminder"]');
        if (reminderSection) {
          reminderSection.scrollIntoView({ behavior: 'smooth' });
          (reminderSection as HTMLButtonElement).click();
        }
        break;
      case "chat":
        // Scroll to chatbot and focus input
        const chatInput = document.querySelector('[data-testid="input-chat-message"]');
        if (chatInput) {
          chatInput.scrollIntoView({ behavior: 'smooth' });
          (chatInput as HTMLInputElement).focus();
        }
        break;
      case "resources":
        // Scroll to educational resources
        const resourcesSection = document.querySelector('.educational-resources');
        if (resourcesSection) {
          resourcesSection.scrollIntoView({ behavior: 'smooth' });
        }
        break;
      default:
        break;
    }
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center fade-in">
          <div className="w-20 h-20 gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl pulse-glow">
            <i className="fas fa-brain text-white text-3xl"></i>
          </div>
          <h1 className="text-3xl font-bold gradient-text mb-3">OncoScope</h1>
          <p className="text-muted-foreground">Loading your health dashboard...</p>
          <div className="mt-6 flex justify-center gap-1">
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    );
  }

  const statsData = [
    {
      icon: "fas fa-file-medical",
      label: "Total Scans",
      value: statsLoading ? "..." : stats?.totalScans || 0,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-500/10",
      textColor: "text-blue-600"
    },
    {
      icon: "fas fa-check-circle",
      label: "Adherence Rate",
      value: statsLoading ? "..." : `${stats?.reminderAdherence || 0}%`,
      color: "from-teal-500 to-teal-600",
      bgColor: "bg-teal-500/10",
      textColor: "text-teal-600"
    },
    {
      icon: "fas fa-bell",
      label: "Active Reminders",
      value: statsLoading ? "..." : stats?.reminders || 0,
      color: "from-purple-500 to-purple-600",
      bgColor: "bg-purple-500/10",
      textColor: "text-purple-600"
    },
    {
      icon: "fas fa-calendar-day",
      label: "Days Active",
      value: statsLoading ? "..." : stats?.daysActive || 0,
      color: "from-pink-500 to-pink-600",
      bgColor: "bg-pink-500/10",
      textColor: "text-pink-600"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 gradient-primary rounded-xl flex items-center justify-center shadow-lg">
                <i className="fas fa-brain text-white"></i>
              </div>
              <div className="hidden sm:block">
                <h1 className="text-lg font-bold gradient-text">OncoScope</h1>
                <p className="text-xs text-muted-foreground -mt-0.5">Health Dashboard</p>
              </div>
            </div>

            {/* Right Section */}
            <div className="flex items-center space-x-2 sm:space-x-4">
              {/* Notifications */}
              <Popover>
                <PopoverTrigger asChild>
                  <button className="relative p-2.5 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted/80 transition-all">
                    <i className="fas fa-bell text-lg"></i>
                    {unreadNotifications > 0 && (
                      <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-accent text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                        {unreadNotifications > 9 ? '9+' : unreadNotifications}
                      </span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-0" align="end">
                  <div className="p-4 border-b border-border">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold">Notifications</h4>
                      <span className="text-xs text-muted-foreground">{unreadNotifications} new</span>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {upcomingReminders.length > 0 ? (
                      upcomingReminders.map((reminder) => (
                        <div key={reminder.id} className="p-3 border-b border-border/50 hover:bg-muted/50 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                              reminder.type === 'medication' ? 'bg-blue-500/10 text-blue-500' :
                              reminder.type === 'appointment' ? 'bg-purple-500/10 text-purple-500' :
                              'bg-teal-500/10 text-teal-500'
                            }`}>
                              <i className={`fas ${
                                reminder.type === 'medication' ? 'fa-pills' :
                                reminder.type === 'appointment' ? 'fa-calendar-check' :
                                'fa-heartbeat'
                              } text-sm`}></i>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{reminder.title}</p>
                              <p className="text-xs text-muted-foreground">{reminder.description}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                <i className="fas fa-clock mr-1"></i>{reminder.time}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center text-muted-foreground">
                        <i className="fas fa-bell-slash text-2xl mb-2 opacity-50"></i>
                        <p className="text-sm">No new notifications</p>
                      </div>
                    )}
                  </div>
                  <div className="p-3 border-t border-border">
                    <button 
                      onClick={() => handleQuickAction('reminder')}
                      className="w-full text-center text-sm text-primary hover:underline"
                    >
                      View all reminders
                    </button>
                  </div>
                </PopoverContent>
              </Popover>

              {/* User Profile */}
              <div className="flex items-center space-x-3 pl-2 sm:pl-4 border-l border-border">
                <div className="hidden sm:block text-right">
                  <p className="text-sm font-semibold text-foreground" data-testid="text-user-name">
                    {(user as UserWithProfile)?.firstName} {(user as UserWithProfile)?.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">Patient Dashboard</p>
                </div>
                <div className="h-10 w-10 gradient-primary rounded-xl flex items-center justify-center shadow-md">
                  <span className="text-white text-sm font-semibold">
                    {(user as UserWithProfile)?.firstName?.[0]}{(user as UserWithProfile)?.lastName?.[0]}
                  </span>
                </div>
                <button
                  onClick={logout}
                  className="p-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-all"
                  data-testid="button-logout"
                  title="Sign out"
                >
                  <i className="fas fa-sign-out-alt"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Welcome Section */}
        <div className="mb-8 fade-in-up">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">{formatDate()}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
                {getGreeting()}, <span className="gradient-text" data-testid="text-welcome-name">{(user as UserWithProfile)?.firstName}</span>
              </h2>
              <p className="text-muted-foreground mt-1">
                Here's an overview of your health journey and latest updates.
              </p>
            </div>
            <Button className="gradient-primary shadow-lg hover:shadow-xl transition-all sm:self-end" onClick={() => handleQuickAction('chat')}>
              <i className="fas fa-comments mr-2"></i>
              Talk to AI Assistant
            </Button>
          </div>
        </div>

        {/* Quick Actions Dropdown - Desktop */}
        <div className="mb-6 fade-in-up" style={{ animationDelay: '50ms' }}>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Button
              variant="outline"
              className="flex-1 sm:flex-none hover:bg-purple-500/5 hover:border-purple-500/30 transition-all"
              onClick={() => handleQuickAction('reminder')}
            >
              <i className="fas fa-bell mr-2 text-purple-500"></i>
              Add Reminder
            </Button>

            <Button
              variant="outline"
              className="flex-1 sm:flex-none hover:bg-pink-500/5 hover:border-pink-500/30 transition-all"
              onClick={() => handleQuickAction('resources')}
            >
              <i className="fas fa-book-medical mr-2 text-pink-500"></i>
              Resources
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
          {statsData.map((stat, index) => (
            <Card 
              key={index} 
              className="stat-card card-interactive border-0 shadow-lg overflow-hidden fade-in-up"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-start justify-between">
                  <div className={`p-2.5 sm:p-3 rounded-xl ${stat.bgColor}`}>
                    <i className={`${stat.icon} ${stat.textColor} text-lg sm:text-xl`}></i>
                  </div>
                  <div className={`w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br ${stat.color} rounded-full opacity-20`}></div>
                </div>
                <div className="mt-4">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">{stat.label}</p>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground mt-1" data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}>
                    {stat.value}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Left Column - 2/3 width */}
          <div className="lg:col-span-2 space-y-6 sm:space-y-8">
            {/* Patient Appointments Section */}
            <div className="fade-in-up animate-delay-50">
              <PatientAppointments />
            </div>

            {/* Patient Results Section - Verified scans from doctors */}
            <div className="fade-in-up animate-delay-100">
              <PatientResults onSelectDiagnosis={(diag) => setSelectedDiagnosis(diag)} selectedDiagnosis={selectedDiagnosis} />
            </div>

            {/* Educational Resources */}
            <div className="fade-in-up animate-delay-200">
              <EducationalResources selectedDiagnosis={selectedDiagnosis} />
            </div>
          </div>

          {/* Right Column - 1/3 width */}
          <div className="space-y-6 sm:space-y-8">
            {/* Health Reminders */}
            <div className="fade-in-up animate-delay-100">
              <HealthReminders />
            </div>

            {/* Motivational Messages */}
            <div className="fade-in-up animate-delay-200">
              <MotivationalMessage />
            </div>

            {/* AI Health Chatbot - Only available to patients */}
            <div className="fade-in-up animate-delay-300">
              <AiChatbot />
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-12 py-6 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 gradient-primary rounded-md flex items-center justify-center">
                <i className="fas fa-brain text-white text-xs"></i>
              </div>
              <span className="font-medium">OncoScope</span>
            </div>
            <p>© 2026 OncoScope. Your trusted AI healthcare companion.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
