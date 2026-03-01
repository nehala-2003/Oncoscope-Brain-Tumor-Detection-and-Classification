import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

interface Doctor {
  id: string;
  firstName: string;
  lastName: string;
  specialization: string;
}

interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
}

interface Appointment {
  id: string;
  appointmentDate: string;
  endTime: string;
  status: string;
  reason: string | null;
  doctor: {
    firstName: string;
    lastName: string;
    specialization: string;
  } | null;
}

export default function PatientAppointments() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [showBookingDialog, setShowBookingDialog] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [reason, setReason] = useState("");

  // Fetch all doctors
  const { data: doctors, isLoading: doctorsLoading } = useQuery<Doctor[]>({
    queryKey: ["/api/doctors"],
    retry: false,
  });

  // Fetch patient's appointments
  const { data: appointments, isLoading: appointmentsLoading } = useQuery<Appointment[]>({
    queryKey: ["/api/patient/appointments"],
    retry: false,
  });

  // Fetch available slots when doctor and date are selected
  const { data: slotsData, isLoading: slotsLoading, refetch: refetchSlots } = useQuery<{ slots: TimeSlot[] }>({
    queryKey: ["/api/doctors", selectedDoctor, "available-slots", selectedDate],
    queryFn: async () => {
      if (!selectedDoctor || !selectedDate) return { slots: [] };
      const response = await fetch(`/api/doctors/${selectedDoctor}/available-slots?date=${selectedDate}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch slots');
      return response.json();
    },
    enabled: !!selectedDoctor && !!selectedDate,
    retry: false,
  });

  // Book appointment mutation
  const bookMutation = useMutation({
    mutationFn: async (data: { doctorId: string; date: string; startTime: string; endTime: string; reason: string }) => {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to book appointment');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Appointment Booked!", description: "Your appointment has been confirmed." });
      setShowBookingDialog(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["/api/patient/appointments"] });
    },
    onError: (error: Error) => {
      toast({ title: "Booking Failed", description: error.message, variant: "destructive" });
    },
  });

  // Cancel appointment mutation
  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/appointments/${id}/cancel`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to cancel appointment');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Appointment Cancelled", description: "Your appointment has been cancelled." });
      queryClient.invalidateQueries({ queryKey: ["/api/patient/appointments"] });
    },
  });

  const resetForm = () => {
    setSelectedDoctor("");
    setSelectedDate("");
    setSelectedSlot(null);
    setReason("");
  };

  const handleBookAppointment = () => {
    if (!selectedDoctor || !selectedDate || !selectedSlot) {
      toast({ title: "Error", description: "Please select a doctor, date, and time slot", variant: "destructive" });
      return;
    }

    bookMutation.mutate({
      doctorId: selectedDoctor,
      date: selectedDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      reason,
    });
  };

  const getMinDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    confirmed: 'bg-green-100 text-green-800 border-green-200',
    completed: 'bg-blue-100 text-blue-800 border-blue-200',
    cancelled: 'bg-red-100 text-red-800 border-red-200',
  };

  // Separate upcoming and past appointments
  const upcomingAppointments = appointments?.filter(apt => 
    new Date(apt.appointmentDate) >= new Date() && apt.status !== 'cancelled'
  ) || [];
  
  const pastAppointments = appointments?.filter(apt => 
    new Date(apt.appointmentDate) < new Date() || apt.status === 'cancelled'
  ) || [];

  return (
    <Card className="border-0 shadow-lg">
      <div className="h-1 bg-gradient-to-r from-blue-500 to-purple-500"></div>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-500/10 rounded-xl">
              <i className="fas fa-calendar-alt text-blue-600 text-lg"></i>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">My Appointments</h3>
              <p className="text-xs text-muted-foreground">Book and manage your doctor appointments</p>
            </div>
          </div>
          <Button onClick={() => setShowBookingDialog(true)} className="bg-blue-600 hover:bg-blue-700">
            <i className="fas fa-plus mr-2"></i>
            Book Appointment
          </Button>
        </div>

        {/* Upcoming Appointments */}
        {upcomingAppointments.length > 0 && (
          <div className="mb-6">
            <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
              <i className="fas fa-clock text-green-600"></i>
              Upcoming Appointments
            </h4>
            <div className="space-y-3">
              {upcomingAppointments.map((apt) => {
                const aptDate = new Date(apt.appointmentDate);
                return (
                  <div key={apt.id} className={`p-4 rounded-xl border ${statusColors[apt.status]}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold">
                            Dr. {apt.doctor?.firstName} {apt.doctor?.lastName}
                          </span>
                          {apt.doctor?.specialization && (
                            <span className="text-sm text-muted-foreground">
                              ({apt.doctor.specialization})
                            </span>
                          )}
                        </div>
                        <p className="text-sm">
                          <i className="fas fa-calendar mr-1"></i>
                          {aptDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                        </p>
                        <p className="text-sm">
                          <i className="fas fa-clock mr-1"></i>
                          {aptDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} - {new Date(apt.endTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        {apt.reason && (
                          <p className="text-sm mt-1">
                            <i className="fas fa-clipboard mr-1"></i>
                            {apt.reason}
                          </p>
                        )}
                      </div>
                      {apt.status === 'confirmed' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 hover:bg-red-50"
                          onClick={() => cancelMutation.mutate(apt.id)}
                          disabled={cancelMutation.isPending}
                        >
                          <i className="fas fa-times mr-1"></i>
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Past Appointments */}
        {pastAppointments.length > 0 && (
          <div>
            <h4 className="font-semibold text-muted-foreground mb-3 flex items-center gap-2">
              <i className="fas fa-history text-gray-400"></i>
              Past Appointments
            </h4>
            <div className="space-y-2">
              {pastAppointments.slice(0, 5).map((apt) => {
                const aptDate = new Date(apt.appointmentDate);
                return (
                  <div key={apt.id} className="p-3 rounded-lg bg-muted/50 text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-medium">
                          Dr. {apt.doctor?.firstName} {apt.doctor?.lastName}
                        </span>
                        <span className="text-sm ml-2">
                          {aptDate.toLocaleDateString()}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-xs ${statusColors[apt.status]}`}>
                        {apt.status.charAt(0).toUpperCase() + apt.status.slice(1)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* No appointments message */}
        {(!appointments || appointments.length === 0) && !appointmentsLoading && (
          <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-muted-foreground/20">
            <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
              <i className="fas fa-calendar-plus text-muted-foreground text-2xl"></i>
            </div>
            <p className="text-foreground font-semibold mb-2">No Appointments Yet</p>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-4">
              Book an appointment with a doctor to discuss your results or get a consultation.
            </p>
            <Button onClick={() => setShowBookingDialog(true)} className="bg-blue-600 hover:bg-blue-700">
              <i className="fas fa-plus mr-2"></i>
              Book Your First Appointment
            </Button>
          </div>
        )}

        {appointmentsLoading && (
          <div className="text-center py-8">
            <div className="flex justify-center gap-1 mb-3">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
            <p className="text-muted-foreground">Loading appointments...</p>
          </div>
        )}
      </CardContent>

      {/* Booking Dialog */}
      <Dialog open={showBookingDialog} onOpenChange={setShowBookingDialog}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <i className="fas fa-calendar-plus text-blue-600"></i>
              Book an Appointment
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Select Doctor */}
            <div className="space-y-2">
              <Label>Select Doctor</Label>
              <Select value={selectedDoctor} onValueChange={(v) => { setSelectedDoctor(v); setSelectedSlot(null); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a doctor..." />
                </SelectTrigger>
                <SelectContent>
                  {doctors?.map((doc) => (
                    <SelectItem key={doc.id} value={doc.id}>
                      Dr. {doc.firstName} {doc.lastName} - {doc.specialization}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Select Date */}
            <div className="space-y-2">
              <Label>Select Date</Label>
              <Input
                type="date"
                value={selectedDate}
                min={getMinDate()}
                onChange={(e) => { setSelectedDate(e.target.value); setSelectedSlot(null); }}
              />
            </div>

            {/* Available Time Slots */}
            {selectedDoctor && selectedDate && (
              <div className="space-y-2">
                <Label>Available Time Slots</Label>
                {slotsLoading ? (
                  <div className="text-center py-4">
                    <i className="fas fa-spinner fa-spin text-blue-600"></i>
                    <p className="text-sm text-muted-foreground mt-1">Loading available slots...</p>
                  </div>
                ) : slotsData?.slots && slotsData.slots.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                    {slotsData.slots.map((slot, idx) => (
                      <Button
                        key={idx}
                        variant={selectedSlot?.startTime === slot.startTime ? "default" : "outline"}
                        size="sm"
                        disabled={!slot.available}
                        className={`${
                          !slot.available 
                            ? 'opacity-50 cursor-not-allowed line-through' 
                            : selectedSlot?.startTime === slot.startTime 
                              ? 'bg-blue-600 text-white' 
                              : 'hover:bg-blue-50 hover:border-blue-300'
                        }`}
                        onClick={() => setSelectedSlot(slot)}
                      >
                        {slot.startTime}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 bg-muted/50 rounded-lg">
                    <i className="fas fa-calendar-times text-muted-foreground text-xl mb-2"></i>
                    <p className="text-sm text-muted-foreground">No available slots on this day</p>
                    <p className="text-xs text-muted-foreground">Try selecting a different date</p>
                  </div>
                )}
              </div>
            )}

            {/* Selected Slot Display */}
            {selectedSlot && (
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-800">
                  <i className="fas fa-check-circle mr-2"></i>
                  Selected: <strong>{selectedSlot.startTime} - {selectedSlot.endTime}</strong>
                </p>
              </div>
            )}

            {/* Reason for Visit */}
            <div className="space-y-2">
              <Label>Reason for Visit (Optional)</Label>
              <Textarea
                placeholder="Describe the reason for your appointment..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowBookingDialog(false); resetForm(); }}>
              Cancel
            </Button>
            <Button
              onClick={handleBookAppointment}
              disabled={!selectedDoctor || !selectedDate || !selectedSlot || bookMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {bookMutation.isPending ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  Booking...
                </>
              ) : (
                <>
                  <i className="fas fa-check mr-2"></i>
                  Confirm Booking
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
