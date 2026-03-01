import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { insertPatientSchema } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { InsertPatient } from "@shared/schema";

export default function Onboarding() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { logout } = useAuth();
  const queryClient = useQueryClient();

  const form = useForm({
    resolver: zodResolver(insertPatientSchema.omit({ userId: true })),
    defaultValues: {
      age: undefined,
      gender: "",
      height: "",
      weight: "",
    },
    mode: "onChange",
  });

  const createPatientMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/patients", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile Created",
        description: "Your medical profile has been created successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create your profile. Please try again.",
        variant: "destructive",
      });
      console.error("Error creating patient profile:", error);
    },
  });

  const onSubmit = async (data: any) => {
    console.log("Form submitted with data:", data);
    console.log("Form errors:", form.formState.errors);
    setIsSubmitting(true);
    try {
      await createPatientMutation.mutateAsync(data);
    } finally {
      setIsSubmitting(false);
    }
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

        {/* Profile Card */}
        <Card className="glass-card shadow-2xl border-0 overflow-hidden">
          <div className="h-1.5 gradient-primary"></div>
          <CardContent className="p-8 space-y-6">
            {/* Header */}
            <div className="text-center">
              <div className="w-14 h-14 bg-gradient-to-br from-teal-400 to-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                <i className="fas fa-user-md text-white text-xl"></i>
              </div>
              <h2 className="text-2xl font-bold text-foreground">
                Create Your Profile
              </h2>
              <p className="text-muted-foreground mt-2">
                Help us personalize your care experience
              </p>
            </div>

            {/* Progress Steps */}
            <div className="flex items-center justify-center gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white text-sm font-medium">
                  <i className="fas fa-check"></i>
                </div>
                <span className="text-sm text-muted-foreground hidden sm:inline">Account</span>
              </div>
              <div className="w-8 h-0.5 bg-green-500"></div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center text-white text-sm font-medium shadow-md">
                  2
                </div>
                <span className="text-sm font-medium text-foreground hidden sm:inline">Profile</span>
              </div>
              <div className="w-8 h-0.5 bg-muted"></div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-sm font-medium">
                  3
                </div>
                <span className="text-sm text-muted-foreground hidden sm:inline">Dashboard</span>
              </div>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="age"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground font-medium flex items-center gap-2">
                          <i className="fas fa-birthday-cake text-primary text-sm"></i>
                          Age
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="45"
                            className="h-12 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                            {...field}
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || undefined)}
                            data-testid="input-age"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground font-medium flex items-center gap-2">
                          <i className="fas fa-venus-mars text-secondary text-sm"></i>
                          Gender
                        </FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value || ""}>
                          <FormControl>
                            <SelectTrigger 
                              data-testid="select-gender"
                              className="h-12 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all"
                            >
                              <SelectValue placeholder="Select Gender" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Male">
                              <span className="flex items-center gap-2">
                                <i className="fas fa-mars text-blue-500"></i>
                                Male
                              </span>
                            </SelectItem>
                            <SelectItem value="Female">
                              <span className="flex items-center gap-2">
                                <i className="fas fa-venus text-pink-500"></i>
                                Female
                              </span>
                            </SelectItem>
                            <SelectItem value="Other">
                              <span className="flex items-center gap-2">
                                <i className="fas fa-genderless text-purple-500"></i>
                                Other
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="height"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground font-medium flex items-center gap-2">
                          <i className="fas fa-ruler-vertical text-teal-500 text-sm"></i>
                          Height (cm)
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type="text"
                              placeholder="175.5"
                              className="h-12 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all pr-12"
                              {...field}
                              value={field.value || ""}
                              data-testid="input-height"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">cm</span>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="weight"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground font-medium flex items-center gap-2">
                          <i className="fas fa-weight text-orange-500 text-sm"></i>
                          Weight (kg)
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type="text"
                              placeholder="70.5"
                              className="h-12 bg-muted/30 border-muted-foreground/20 focus:border-primary focus:ring-primary/20 transition-all pr-12"
                              {...field}
                              value={field.value || ""}
                              data-testid="input-weight"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">kg</span>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Info Box */}
                <div className="p-4 bg-primary/5 rounded-xl border border-primary/20">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                      <i className="fas fa-info-circle text-primary"></i>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">Why we need this information</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Your health metrics help our AI provide more accurate analysis and personalized recommendations for your care journey.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {Object.keys(form.formState.errors).length > 0 && (
                    <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 p-3 rounded-lg">
                      <i className="fas fa-exclamation-circle"></i>
                      Please fill in all required fields correctly
                    </div>
                  )}
                  <Button
                    type="submit"
                    className="w-full h-12 gradient-primary shadow-lg hover:shadow-xl transition-all text-base font-semibold"
                    disabled={isSubmitting || !form.formState.isValid}
                    data-testid="button-create-profile"
                  >
                    {isSubmitting ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Creating Profile...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-arrow-right mr-2"></i>
                        Continue to Dashboard
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Form>

            {/* Sign Out Link */}
            <div className="text-center pt-4 border-t border-border">
              <button
                onClick={logout}
                className="inline-flex items-center gap-2 text-muted-foreground hover:text-destructive text-sm font-medium transition-colors"
                data-testid="link-logout"
              >
                <i className="fas fa-sign-out-alt"></i>
                Sign out and start over
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Security Footer */}
        <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <i className="fas fa-shield-alt text-green-500"></i>
            <span>HIPAA Compliant</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="fas fa-lock text-blue-500"></i>
            <span>256-bit Encryption</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="fas fa-user-shield text-purple-500"></i>
            <span>Data Protected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
