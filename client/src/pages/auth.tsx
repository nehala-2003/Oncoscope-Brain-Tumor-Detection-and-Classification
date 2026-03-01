import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { insertUserSchema, loginSchema, insertDoctorSchema, insertTechnicianSchema } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import type { InsertUser, LoginData, InsertDoctor, InsertTechnician } from "@shared/schema";
import { z } from "zod";

type UserRole = 'user' | 'doctor' | 'technician';

// Storage keys for remember me feature
const STORAGE_KEYS = {
  USERNAME: 'oncoscope_remembered_username',
  PASSWORD: 'oncoscope_remembered_password',
  REMEMBER: 'oncoscope_remember_me',
};

export default function Auth() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('user');
  const [rememberMe, setRememberMe] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const loginForm = useForm<LoginData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  // Load saved credentials on mount
  useEffect(() => {
    const savedRemember = localStorage.getItem(STORAGE_KEYS.REMEMBER) === 'true';
    if (savedRemember) {
      const savedUsername = localStorage.getItem(STORAGE_KEYS.USERNAME) || '';
      const savedPassword = localStorage.getItem(STORAGE_KEYS.PASSWORD) || '';
      setRememberMe(true);
      loginForm.setValue('username', savedUsername);
      loginForm.setValue('password', savedPassword);
    }
  }, [loginForm]);

  const registerForm = useForm<InsertUser>({
    resolver: zodResolver(insertUserSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      role: "user",
    },
  });

  const doctorRegisterForm = useForm<InsertDoctor>({
    resolver: zodResolver(insertDoctorSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      role: "doctor",
      specialization: "",
      licenseNumber: "",
    },
  });

  const technicianRegisterForm = useForm<InsertTechnician>({
    resolver: zodResolver(insertTechnicianSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      firstName: "",
      lastName: "",
      role: "technician",
      department: "",
      employeeId: "",
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (data: LoginData) => {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        // Return error object instead of throwing to avoid Vite overlay
        return Promise.reject({ message: errorData.message || "Invalid username or password." });
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      const roleNames: Record<string, string> = {
        user: 'Patient',
        doctor: 'Doctor',
        technician: 'Technician'
      };
      toast({
        title: "Welcome back!",
        description: `Logged in as ${roleNames[data.role] || 'User'}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (error: any) => {
      toast({
        title: "Login failed",
        description: error.message || "Invalid username or password.",
        variant: "destructive",
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: InsertUser | InsertDoctor | InsertTechnician) => {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        // Return error object instead of throwing to avoid Vite overlay
        return Promise.reject({ message: errorData.message || "Failed to create account. Please try again." });
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      const roleNames: Record<string, string> = {
        user: 'Patient',
        doctor: 'Doctor',
        technician: 'Technician'
      };
      toast({
        title: "Account created!",
        description: `Your ${roleNames[data.role] || 'User'} account has been created successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (error: any) => {
      toast({
        title: "Registration failed",
        description: error.message || "Failed to create account. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onLogin = async (data: LoginData) => {
    setIsSubmitting(true);
    try {
      // Include the selected role to validate login against correct role
      await loginMutation.mutateAsync({ ...data, role: selectedRole });
      
      // Save or clear credentials based on remember me checkbox
      if (rememberMe) {
        localStorage.setItem(STORAGE_KEYS.USERNAME, data.username);
        localStorage.setItem(STORAGE_KEYS.PASSWORD, data.password);
        localStorage.setItem(STORAGE_KEYS.REMEMBER, 'true');
      } else {
        localStorage.removeItem(STORAGE_KEYS.USERNAME);
        localStorage.removeItem(STORAGE_KEYS.PASSWORD);
        localStorage.removeItem(STORAGE_KEYS.REMEMBER);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const onRegister = async (data: InsertUser) => {
    setIsSubmitting(true);
    try {
      await registerMutation.mutateAsync({ ...data, role: 'user' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const onDoctorRegister = async (data: InsertDoctor) => {
    setIsSubmitting(true);
    try {
      await registerMutation.mutateAsync(data);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onTechnicianRegister = async (data: InsertTechnician) => {
    setIsSubmitting(true);
    try {
      await registerMutation.mutateAsync(data);
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleConfig = {
    user: {
      icon: "fas fa-user",
      title: "Patient",
      color: "from-blue-500 to-cyan-500",
      bgColor: "bg-blue-500/10",
      textColor: "text-blue-500",
      description: "Access your health dashboard and AI analysis",
    },
    doctor: {
      icon: "fas fa-user-md",
      title: "Doctor",
      color: "from-emerald-500 to-teal-500",
      bgColor: "bg-emerald-500/10",
      textColor: "text-emerald-500",
      description: "Review patient scans and provide consultations",
    },
    technician: {
      icon: "fas fa-microscope",
      title: "Technician",
      color: "from-purple-500 to-pink-500",
      bgColor: "bg-purple-500/10",
      textColor: "text-purple-500",
      description: "Upload and manage MRI scans",
    },
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Animated Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-blue-50/50 to-teal-50/30"></div>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-secondary/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/3 left-1/4 w-64 h-64 bg-accent/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="relative max-w-lg w-full space-y-8 p-4 fade-in-up">
        {/* Logo & Branding */}
        <div className="text-center">
          <div className="mx-auto h-20 w-20 gradient-primary rounded-2xl flex items-center justify-center shadow-2xl pulse-glow">
            <i className="fas fa-brain text-white text-3xl"></i>
          </div>
          <h1 className="mt-6 text-4xl font-bold gradient-text tracking-tight">OncoScope</h1>
          <p className="mt-2 text-muted-foreground">
            AI-Powered Brain Tumor Detection & Patient Support
          </p>
        </div>

        {/* Role Selection */}
        <div className="flex justify-center gap-3">
          {(Object.keys(roleConfig) as UserRole[]).map((role) => (
            <button
              key={role}
              onClick={() => setSelectedRole(role)}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl transition-all duration-300 border-2 ${
                selectedRole === role
                  ? `${roleConfig[role].bgColor} border-current ${roleConfig[role].textColor} shadow-lg scale-105`
                  : 'border-transparent bg-white/50 hover:bg-white/80 text-muted-foreground hover:text-foreground'
              }`}
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                selectedRole === role ? `bg-gradient-to-r ${roleConfig[role].color} text-white` : 'bg-muted'
              }`}>
                <i className={`${roleConfig[role].icon} text-lg`}></i>
              </div>
              <span className="text-sm font-semibold">{roleConfig[role].title}</span>
            </button>
          ))}
        </div>

        {/* Auth Card */}
        <Card className="glass-card shadow-2xl border-0 overflow-hidden">
          <div className={`h-1.5 bg-gradient-to-r ${roleConfig[selectedRole].color}`}></div>
          <CardContent className="p-8">
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6 p-1 bg-muted/50 rounded-xl h-auto">
                <TabsTrigger 
                  value="login" 
                  data-testid="tab-login"
                  className="rounded-lg py-3 text-foreground font-semibold data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                >
                  <i className="fas fa-sign-in-alt mr-2"></i>
                  Sign In
                </TabsTrigger>
                <TabsTrigger 
                  value="register" 
                  data-testid="tab-register"
                  className="rounded-lg py-3 text-foreground font-semibold data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:shadow-md transition-all"
                >
                  <i className="fas fa-user-plus mr-2"></i>
                  Create Account
                </TabsTrigger>
              </TabsList>
              
              {/* Login Tab */}
              <TabsContent value="login" className="space-y-6 fade-in">
                <div className="text-center">
                  <div className={`w-12 h-12 ${roleConfig[selectedRole].bgColor} rounded-xl flex items-center justify-center mx-auto mb-3`}>
                    <i className={`${roleConfig[selectedRole].icon} ${roleConfig[selectedRole].textColor} text-lg`}></i>
                  </div>
                  <h2 className="text-xl font-bold text-foreground">
                    {roleConfig[selectedRole].title} Login
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {roleConfig[selectedRole].description}
                  </p>
                </div>

                <Form {...loginForm}>
                  <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-5">
                    <FormField
                      control={loginForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground font-medium">Username</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                <i className="fas fa-user"></i>
                              </span>
                              <Input
                                placeholder="Enter your username"
                                className="pl-10 h-12 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                {...field}
                                data-testid="input-login-username"
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={loginForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground font-medium">Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                <i className="fas fa-lock"></i>
                              </span>
                              <Input
                                type="password"
                                placeholder="Enter your password"
                                className="pl-10 h-12 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                {...field}
                                data-testid="input-login-password"
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Remember Me Checkbox */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="remember-me"
                          checked={rememberMe}
                          onCheckedChange={(checked) => setRememberMe(checked === true)}
                          className="border-muted-foreground/30 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                        />
                        <label
                          htmlFor="remember-me"
                          className="text-sm font-medium text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                        >
                          Remember me
                        </label>
                      </div>
                      <button
                        type="button"
                        className="text-sm text-primary hover:underline font-medium"
                        onClick={() => toast({
                          title: "Password Reset",
                          description: "Please contact your administrator to reset your password.",
                        })}
                      >
                        Forgot password?
                      </button>
                    </div>

                    <Button
                      type="submit"
                      className={`w-full h-12 bg-gradient-to-r ${roleConfig[selectedRole].color} shadow-lg hover:shadow-xl transition-all text-base font-semibold text-white`}
                      disabled={isSubmitting}
                      data-testid="button-login"
                    >
                      {isSubmitting ? (
                        <>
                          <i className="fas fa-spinner fa-spin mr-2"></i>
                          Signing in...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-arrow-right mr-2"></i>
                          Sign In as {roleConfig[selectedRole].title}
                        </>
                      )}
                    </Button>
                  </form>
                </Form>

                {/* Security Badge */}
                <div className="flex items-center justify-center gap-4 pt-4 border-t border-border">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <i className="fas fa-shield-alt text-green-500"></i>
                    <span>HIPAA Compliant</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <i className="fas fa-lock text-blue-500"></i>
                    <span>256-bit Encryption</span>
                  </div>
                </div>
              </TabsContent>

              {/* Register Tab */}
              <TabsContent value="register" className="space-y-6 fade-in">
                <div className="text-center">
                  <div className={`w-12 h-12 ${roleConfig[selectedRole].bgColor} rounded-xl flex items-center justify-center mx-auto mb-3`}>
                    <i className={`${roleConfig[selectedRole].icon} ${roleConfig[selectedRole].textColor} text-lg`}></i>
                  </div>
                  <h2 className="text-xl font-bold text-foreground">
                    Create {roleConfig[selectedRole].title} Account
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {roleConfig[selectedRole].description}
                  </p>
                </div>

                {/* User Registration Form */}
                {selectedRole === 'user' && (
                  <Form {...registerForm}>
                    <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={registerForm.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">First Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="John"
                                  className="h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={registerForm.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">Last Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Doe"
                                  className="h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={registerForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Username</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-at"></i>
                                </span>
                                <Input
                                  placeholder="Choose a username"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={registerForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Email</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-envelope"></i>
                                </span>
                                <Input
                                  type="email"
                                  placeholder="your@email.com"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={registerForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-key"></i>
                                </span>
                                <Input
                                  type="password"
                                  placeholder="Choose a strong password"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className={`w-full h-12 bg-gradient-to-r ${roleConfig[selectedRole].color} shadow-lg hover:shadow-xl transition-all text-base font-semibold text-white`}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <>
                            <i className="fas fa-spinner fa-spin mr-2"></i>
                            Creating Account...
                          </>
                        ) : (
                          <>
                            <i className="fas fa-rocket mr-2"></i>
                            Create Patient Account
                          </>
                        )}
                      </Button>
                    </form>
                  </Form>
                )}

                {/* Doctor Registration Form */}
                {selectedRole === 'doctor' && (
                  <Form {...doctorRegisterForm}>
                    <form onSubmit={doctorRegisterForm.handleSubmit(onDoctorRegister)} className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={doctorRegisterForm.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">First Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Dr. John"
                                  className="h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={doctorRegisterForm.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">Last Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Smith"
                                  className="h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={doctorRegisterForm.control}
                          name="specialization"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">Specialization</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <i className="fas fa-stethoscope"></i>
                                  </span>
                                  <Input
                                    placeholder="Neurologist"
                                    className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={doctorRegisterForm.control}
                          name="licenseNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">License Number</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <i className="fas fa-id-card"></i>
                                  </span>
                                  <Input
                                    placeholder="MD12345"
                                    className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={doctorRegisterForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Username</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-at"></i>
                                </span>
                                <Input
                                  placeholder="Choose a username"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={doctorRegisterForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Email</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-envelope"></i>
                                </span>
                                <Input
                                  type="email"
                                  placeholder="doctor@hospital.com"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={doctorRegisterForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-key"></i>
                                </span>
                                <Input
                                  type="password"
                                  placeholder="Choose a strong password"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className={`w-full h-12 bg-gradient-to-r ${roleConfig[selectedRole].color} shadow-lg hover:shadow-xl transition-all text-base font-semibold text-white`}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <>
                            <i className="fas fa-spinner fa-spin mr-2"></i>
                            Creating Account...
                          </>
                        ) : (
                          <>
                            <i className="fas fa-user-md mr-2"></i>
                            Create Doctor Account
                          </>
                        )}
                      </Button>
                    </form>
                  </Form>
                )}

                {/* Technician Registration Form */}
                {selectedRole === 'technician' && (
                  <Form {...technicianRegisterForm}>
                    <form onSubmit={technicianRegisterForm.handleSubmit(onTechnicianRegister)} className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={technicianRegisterForm.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">First Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Jane"
                                  className="h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={technicianRegisterForm.control}
                          name="lastName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">Last Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Doe"
                                  className="h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                          control={technicianRegisterForm.control}
                          name="department"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">Department</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <i className="fas fa-building"></i>
                                  </span>
                                  <Input
                                    placeholder="Radiology"
                                    className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={technicianRegisterForm.control}
                          name="employeeId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-foreground font-medium">Employee ID</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    <i className="fas fa-id-badge"></i>
                                  </span>
                                  <Input
                                    placeholder="EMP12345"
                                    className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <FormField
                        control={technicianRegisterForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Username</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-at"></i>
                                </span>
                                <Input
                                  placeholder="Choose a username"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={technicianRegisterForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Email</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-envelope"></i>
                                </span>
                                <Input
                                  type="email"
                                  placeholder="tech@hospital.com"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={technicianRegisterForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-foreground font-medium">Password</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                  <i className="fas fa-key"></i>
                                </span>
                                <Input
                                  type="password"
                                  placeholder="Choose a strong password"
                                  className="pl-10 h-11 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                                  {...field}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className={`w-full h-12 bg-gradient-to-r ${roleConfig[selectedRole].color} shadow-lg hover:shadow-xl transition-all text-base font-semibold text-white`}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <>
                            <i className="fas fa-spinner fa-spin mr-2"></i>
                            Creating Account...
                          </>
                        ) : (
                          <>
                            <i className="fas fa-microscope mr-2"></i>
                            Create Technician Account
                          </>
                        )}
                      </Button>
                    </form>
                  </Form>
                )}

                {/* Benefits */}
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-border">
                  {selectedRole === 'user' && (
                    <>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-green-500"></i>
                        <span>AI Analysis</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-green-500"></i>
                        <span>24/7 Support</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-green-500"></i>
                        <span>Progress Tracking</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-green-500"></i>
                        <span>Smart Reminders</span>
                      </div>
                    </>
                  )}
                  {selectedRole === 'doctor' && (
                    <>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-emerald-500"></i>
                        <span>Patient Management</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-emerald-500"></i>
                        <span>Scan Reviews</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-emerald-500"></i>
                        <span>AI Assistance</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-emerald-500"></i>
                        <span>Case Notes</span>
                      </div>
                    </>
                  )}
                  {selectedRole === 'technician' && (
                    <>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-purple-500"></i>
                        <span>Scan Upload</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-purple-500"></i>
                        <span>Queue Management</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-purple-500"></i>
                        <span>Quality Control</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <i className="fas fa-check-circle text-purple-500"></i>
                        <span>Analytics</span>
                      </div>
                    </>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          By continuing, you agree to our{" "}
          <a href="#" className="text-primary hover:underline">Terms of Service</a>
          {" "}and{" "}
          <a href="#" className="text-primary hover:underline">Privacy Policy</a>
        </p>
      </div>
    </div>
  );
}