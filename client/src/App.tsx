import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import Auth from "@/pages/auth";
import Dashboard from "@/pages/dashboard";
import DoctorDashboard from "@/pages/doctor-dashboard";
import TechnicianDashboard from "@/pages/technician-dashboard";
import Onboarding from "@/pages/onboarding";
import NotFound from "@/pages/not-found";

interface UserWithRole {
  id: string;
  role: string;
  hasPatientProfile?: boolean;
}

function Router() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-brain text-white text-2xl"></i>
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">Oncoscope</h1>
          <p className="text-muted-foreground">Loading your health dashboard...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - show login page
  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Auth} />
        <Route component={Auth} />
      </Switch>
    );
  }

  const userRole = (user as UserWithRole)?.role;

  // Route based on user role
  switch (userRole) {
    case 'doctor':
      // Doctors go directly to doctor dashboard
      return (
        <Switch>
          <Route path="/" component={DoctorDashboard} />
          <Route path="/doctor" component={DoctorDashboard} />
          <Route component={DoctorDashboard} />
        </Switch>
      );
    
    case 'technician':
      // Technicians go directly to technician dashboard
      return (
        <Switch>
          <Route path="/" component={TechnicianDashboard} />
          <Route path="/technician" component={TechnicianDashboard} />
          <Route component={TechnicianDashboard} />
        </Switch>
      );
    
    case 'user':
    default:
      // Patients (users) need onboarding first if no profile
      if (!(user as UserWithRole)?.hasPatientProfile) {
        return (
          <Switch>
            <Route path="/" component={Onboarding} />
            <Route component={Onboarding} />
          </Switch>
        );
      }
      
      // Authenticated patient with profile - show patient dashboard
      return (
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/patient" component={Dashboard} />
          <Route component={Dashboard} />
        </Switch>
      );
  }
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
