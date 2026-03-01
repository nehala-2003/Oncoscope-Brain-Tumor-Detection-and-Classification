import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HealthReminder } from "@shared/schema";

// Form schema without patientId (server adds it)
const reminderFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  type: z.string().min(1, "Type is required"),
  time: z.string().optional(),
  frequency: z.string().optional(),
});

type ReminderFormData = z.infer<typeof reminderFormSchema>;

export default function HealthReminders() {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingReminder, setEditingReminder] = useState<HealthReminder | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied'
  );
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Check notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      
      if (permission === 'granted') {
        toast({
          title: "Notifications Enabled",
          description: "You'll receive alerts when reminders are due.",
        });
      }
    }
  };

  const { data: reminders, isLoading } = useQuery<HealthReminder[]>({
    queryKey: ["/api/health-reminders"],
    retry: false,
  });

  const form = useForm<ReminderFormData>({
    resolver: zodResolver(reminderFormSchema),
    defaultValues: {
      title: "",
      type: "medication",
      time: "",
      frequency: "daily",
    },
  });

  // Reset form when editing reminder changes
  useEffect(() => {
    if (editingReminder) {
      form.reset({
        title: editingReminder.title,
        type: editingReminder.type,
        time: editingReminder.time || "",  // Keep as 12-hour format
        frequency: editingReminder.frequency || "daily",
      });
    } else {
      form.reset({
        title: "",
        type: "medication",
        time: "",
        frequency: "daily",
      });
    }
  }, [editingReminder, form]);

  const createReminderMutation = useMutation({
    mutationFn: async (data: ReminderFormData) => {
      if (editingReminder) {
        // Update existing reminder
        const response = await apiRequest("PUT", `/api/health-reminders/${editingReminder.id}`, data);
        return response.json();
      } else {
        // Create new reminder
        const response = await apiRequest("POST", "/api/health-reminders", data);
        return response.json();
      }
    },
    onSuccess: () => {
      toast({
        title: editingReminder ? "Reminder Updated" : "Reminder Added",
        description: editingReminder 
          ? "Your reminder has been updated successfully."
          : "Your health reminder has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/health-reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      setShowAddDialog(false);
      setEditingReminder(null);
      form.reset();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: editingReminder ? "Failed to update reminder." : "Failed to create reminder. Please try again.",
        variant: "destructive",
      });
      console.error("Reminder creation error:", error);
    },
  });

  const updateReminderMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<HealthReminder> }) => {
      const response = await apiRequest("PUT", `/api/health-reminders/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/health-reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update reminder.",
        variant: "destructive",
      });
      console.error("Reminder update error:", error);
    },
  });

  // Acknowledge reminder mutation (for doctor-prescribed reminders)
  const acknowledgeReminderMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/health-reminders/${id}/acknowledge`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Reminder Acknowledged",
        description: "Your doctor will be notified that you've seen this reminder.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/health-reminders"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to acknowledge reminder.",
        variant: "destructive",
      });
      console.error("Reminder acknowledge error:", error);
    },
  });

  const deleteReminderMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/health-reminders/${id}`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Reminder Deleted",
        description: "Your reminder has been deleted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/health-reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete reminder.",
        variant: "destructive",
      });
      console.error("Reminder delete error:", error);
    },
  });

  const onSubmit = (data: ReminderFormData) => {
    createReminderMutation.mutate(data);
  };

  const toggleCompletion = (reminder: HealthReminder) => {
    const isCompleting = !reminder.completed;
    const isDoctorReminder = !!(reminder as any).doctorId;
    const isNotAcknowledged = !(reminder as any).acknowledged;
    
    // If completing a doctor-prescribed reminder that hasn't been acknowledged, acknowledge it too
    if (isCompleting && isDoctorReminder && isNotAcknowledged) {
      // First acknowledge, then complete
      acknowledgeReminderMutation.mutate(reminder.id, {
        onSuccess: () => {
          updateReminderMutation.mutate({
            id: reminder.id,
            data: {
              completed: true,
              completedAt: new Date().toISOString(),
            },
          });
        },
      });
    } else {
      updateReminderMutation.mutate({
        id: reminder.id,
        data: {
          completed: !reminder.completed,
          completedAt: !reminder.completed ? new Date().toISOString() : null,
        },
      });
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "medication":
        return "fas fa-pills";
      case "hydration":
        return "fas fa-tint";
      case "diet":
        return "fas fa-apple-alt";
      case "rest":
        return "fas fa-bed";
      case "exercise":
        return "fas fa-dumbbell";
      default:
        return "fas fa-bell";
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "medication":
        return "bg-primary/10 text-primary";
      case "hydration":
        return "bg-blue-100 text-blue-600";
      case "diet":
        return "bg-green-100 text-green-600";
      case "rest":
        return "bg-purple-500/10 text-purple-600";
      case "exercise":
        return "bg-orange-500/10 text-orange-600";
      default:
        return "bg-gray-500/10 text-gray-600";
    }
  };

  const getTypeGradient = (type: string) => {
    switch (type) {
      case "medication":
        return "from-blue-500 to-blue-600";
      case "hydration":
        return "from-cyan-400 to-cyan-600";
      case "diet":
        return "from-green-400 to-green-600";
      case "rest":
        return "from-purple-400 to-purple-600";
      case "exercise":
        return "from-orange-400 to-orange-600";
      default:
        return "from-gray-400 to-gray-600";
    }
  };

  const todayReminders = reminders?.filter(r => r.frequency === "daily") || [];
  const activeRemindersCount = todayReminders.filter(r => !r.completed).length;

  return (
    <Card className="border-0 shadow-lg overflow-hidden">
      <div className="h-1 gradient-primary"></div>
      <CardContent className="p-6">
        {/* Notification Permission Banner */}
        {notificationPermission !== 'granted' && todayReminders.length > 0 && (
          <div className="mb-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-400 rounded-lg">
            <div className="flex items-start gap-3">
              <i className="fas fa-bell text-yellow-600 dark:text-yellow-400 mt-0.5"></i>
              <div className="flex-1">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                  Enable Reminder Notifications
                </p>
                <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-1">
                  Get pop-up alerts with sound when your reminders are due
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={requestNotificationPermission}
                className="bg-white dark:bg-gray-800 border-yellow-400 hover:bg-yellow-50 text-yellow-800 dark:text-yellow-200"
              >
                <i className="fas fa-bell mr-1.5"></i>
                Enable
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-500/10 rounded-xl">
              <i className="fas fa-bell text-purple-600 text-lg"></i>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">Today's Reminders</h3>
              <p className="text-xs text-muted-foreground">{activeRemindersCount} active</p>
            </div>
          </div>
          <Dialog open={showAddDialog} onOpenChange={(open) => {
            setShowAddDialog(open);
            if (!open) {
              setEditingReminder(null);
              form.reset();
            }
          }}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="border-2 hover:border-primary hover:bg-primary/5"
                data-testid="button-add-reminder"
                onClick={() => setEditingReminder(null)}
              >
                <i className="fas fa-plus mr-1.5"></i>Add
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <i className="fas fa-bell text-primary"></i>
                  {editingReminder ? "Edit Health Reminder" : "Add Health Reminder"}
                </DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl>
                          <Input placeholder="Take medication" className="border-2" {...field} value={field.value || ""} data-testid="input-reminder-title" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="border-2" data-testid="select-reminder-type">
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="medication"><i className="fas fa-pills mr-2 text-primary"></i>Medication</SelectItem>
                            <SelectItem value="hydration"><i className="fas fa-tint mr-2 text-cyan-500"></i>Hydration</SelectItem>
                            <SelectItem value="diet"><i className="fas fa-apple-alt mr-2 text-green-500"></i>Diet</SelectItem>
                            <SelectItem value="rest"><i className="fas fa-bed mr-2 text-purple-500"></i>Rest</SelectItem>
                            <SelectItem value="exercise"><i className="fas fa-dumbbell mr-2 text-orange-500"></i>Exercise</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="time"
                    render={({ field }) => {
                      // Convert stored 12-hour format to 24-hour for display
                      const convertTo24Hour = (time12h: string): string => {
                        if (!time12h) return '';
                        try {
                          const match = time12h.match(/(\d+):(\d+)\s*(AM|PM)/i);
                          if (!match) return '';
                          
                          let hours = parseInt(match[1]);
                          const minutes = match[2];
                          const period = match[3].toUpperCase();
                          
                          if (period === 'PM' && hours !== 12) hours += 12;
                          if (period === 'AM' && hours === 12) hours = 0;
                          
                          return `${hours.toString().padStart(2, '0')}:${minutes}`;
                        } catch (e) {
                          return '';
                        }
                      };

                      return (
                        <FormItem>
                          <FormLabel>Time</FormLabel>
                          <FormControl>
                            <Input 
                              type="time" 
                              className="border-2" 
                              value={convertTo24Hour(field.value || "")}
                              data-testid="input-reminder-time"
                              onChange={(e) => {
                                // Convert 24h format to 12h format with AM/PM for storage
                                const value = e.target.value;
                                if (!value) {
                                  field.onChange('');
                                  return;
                                }
                                const [hours, minutes] = value.split(':');
                                const hour = parseInt(hours);
                                const ampm = hour >= 12 ? 'PM' : 'AM';
                                const hour12 = hour % 12 || 12;
                                field.onChange(`${hour12}:${minutes} ${ampm}`);
                              }}
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground mt-1">
                            You'll receive a notification at this time
                          </p>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />

                  <FormField
                    control={form.control}
                    name="frequency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Frequency</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value || ""}>
                          <FormControl>
                            <SelectTrigger className="border-2" data-testid="select-reminder-frequency">
                              <SelectValue placeholder="Select frequency" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="weekly">Weekly</SelectItem>
                            <SelectItem value="as_needed">As Needed</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    className="w-full gradient-primary shadow-md hover:shadow-lg transition-all"
                    disabled={createReminderMutation.isPending}
                    data-testid="button-save-reminder"
                  >
                    {createReminderMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        {editingReminder ? "Updating..." : "Adding..."}
                      </>
                    ) : (
                      <>
                        <i className={`fas ${editingReminder ? 'fa-save' : 'fa-plus'} mr-2`}></i>
                        {editingReminder ? "Update Reminder" : "Add Reminder"}
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          ) : todayReminders.length > 0 ? (
            todayReminders.map((reminder, index) => (
              <div
                key={reminder.id}
                className={`group flex items-center gap-3 p-4 rounded-xl border ${
                  (reminder as any).doctorId 
                    ? 'border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/20 dark:border-indigo-800' 
                    : 'border-border hover:border-primary/30'
                } hover:shadow-md transition-all duration-300 ${
                  reminder.completed ? 'bg-muted/30' : ''
                }`}
                style={{ animationDelay: `${index * 100}ms` }}
                data-testid={`reminder-${reminder.id}`}
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${getTypeGradient(reminder.type)} flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
                  <i className={`${getTypeIcon(reminder.type)} text-white text-sm`}></i>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className={`text-sm font-medium ${reminder.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`} data-testid={`reminder-title-${reminder.id}`}>
                      {reminder.title}
                    </p>
                    {(reminder as any).doctorId && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
                        <i className="fas fa-user-md mr-1 text-[10px]"></i>
                        Doctor
                      </span>
                    )}
                    {(reminder as any).doctorId && (reminder as any).acknowledged && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                        <i className="fas fa-check mr-1 text-[10px]"></i>
                        Acknowledged
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground" data-testid={`reminder-time-${reminder.id}`}>
                    <i className="fas fa-clock mr-1"></i>
                    {reminder.time || 'No time set'}
                  </p>
                  {(reminder as any).notes && (
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                      <i className="fas fa-info-circle mr-1"></i>
                      {(reminder as any).notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {/* Doctor-prescribed reminders: Only show Acknowledge button */}
                  {(reminder as any).doctorId && (
                    <>
                      {!(reminder as any).acknowledged ? (
                        <button
                          onClick={() => acknowledgeReminderMutation.mutate(reminder.id)}
                          className="px-3 py-1.5 rounded-lg flex items-center justify-center transition-all bg-indigo-100 text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-900 dark:text-indigo-200 dark:hover:bg-indigo-800 text-xs font-medium"
                          disabled={acknowledgeReminderMutation.isPending}
                          title="Acknowledge this reminder from your doctor"
                        >
                          <i className="fas fa-thumbs-up mr-1.5"></i>
                          Acknowledge
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-lg bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200 text-xs font-medium flex items-center">
                          <i className="fas fa-check-circle mr-1.5"></i>
                          Acknowledged
                        </span>
                      )}
                    </>
                  )}
                  {/* Patient's own reminders: Show edit, delete, and complete buttons */}
                  {!(reminder as any).doctorId && (
                    <>
                      <button
                        onClick={() => {
                          setEditingReminder(reminder);
                          setShowAddDialog(true);
                        }}
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-all border-2 border-muted-foreground/30 text-muted-foreground hover:border-blue-500 hover:text-blue-500 hover:bg-blue-50"
                        title="Edit reminder"
                      >
                        <i className="fas fa-edit text-xs"></i>
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm('Are you sure you want to delete this reminder?')) {
                            deleteReminderMutation.mutate(reminder.id);
                          }
                        }}
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-all border-2 border-muted-foreground/30 text-muted-foreground hover:border-red-500 hover:text-red-500 hover:bg-red-50"
                        disabled={deleteReminderMutation.isPending}
                        title="Delete reminder"
                      >
                        <i className="fas fa-trash text-xs"></i>
                      </button>
                      <button
                        onClick={() => toggleCompletion(reminder)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                          reminder.completed
                            ? "bg-green-500 text-white shadow-md ring-2 ring-green-500/30"
                            : "border-2 border-muted-foreground/30 text-muted-foreground hover:border-green-500 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-500/10"
                        }`}
                        disabled={updateReminderMutation.isPending}
                        data-testid={`button-toggle-${reminder.id}`}
                        title={reminder.completed ? "Mark as incomplete" : "Mark as complete"}
                      >
                        <i className={`fas ${reminder.completed ? 'fa-check' : 'fa-circle'} ${reminder.completed ? 'text-sm' : 'text-[8px]'}`}></i>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-10 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
              <div className="w-14 h-14 bg-purple-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-bell text-purple-500 text-xl"></i>
              </div>
              <p className="text-foreground font-semibold mb-1">No Reminders Set</p>
              <p className="text-sm text-muted-foreground mb-4 max-w-[200px] mx-auto">
                Add health reminders to stay on track with your care plan
              </p>
              <Button
                onClick={() => setShowAddDialog(true)}
                size="sm"
                className="gradient-primary shadow-md"
                data-testid="button-add-first-reminder"
              >
                <i className="fas fa-plus mr-1.5"></i>
                Add Your First Reminder
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
