import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import type { HealthReminder } from '@shared/schema';

// Notification sound - a pleasant bell chime
const notificationSound = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLYiTcIGWi77eefTRAMUKfj8LZjHAY4ktfyy3ksBSR3x/DdkEAKFF606+uoVRQKRp/g8r1sIQUrgc7y2Ik3CBlou+3nn00QDFC');

export function useReminderNotifications() {
  const { toast } = useToast();
  const notifiedReminders = useRef<Set<string>>(new Set());
  const lastCheckTime = useRef<string>('');

  const { data: reminders } = useQuery<HealthReminder[]>({
    queryKey: ['/api/health-reminders'],
    refetchInterval: 30000, // Check every 30 seconds
  });

  // Request notification permission on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!reminders || reminders.length === 0) return;

    const checkReminders = () => {
      const now = new Date();
      const currentTime = formatTime(now);
      const currentMinute = `${now.getHours()}:${now.getMinutes()}`;

      // Only check once per minute
      if (lastCheckTime.current === currentMinute) {
        return;
      }
      lastCheckTime.current = currentMinute;

      // Filter active reminders for today
      const activeReminders = reminders.filter(
        (reminder) => !reminder.completed && reminder.time && reminder.frequency === 'daily'
      );

      activeReminders.forEach((reminder) => {
        const reminderTime = parseReminderTime(reminder.time!);
        
        if (!reminderTime) return;

        // Check if reminder time matches current time (within the same minute)
        if (reminderTime === currentTime) {
          const notificationKey = `${reminder.id}-${currentTime}`;
          
          // Don't notify if already notified for this reminder at this time today
          if (notifiedReminders.current.has(notificationKey)) {
            return;
          }

          // Mark as notified
          notifiedReminders.current.add(notificationKey);

          // Show notification
          showNotification(reminder);
        }
      });

      // Clear old notifications from memory (keep only today's)
      if (notifiedReminders.current.size > 100) {
        notifiedReminders.current.clear();
      }
    };

    // Check immediately
    checkReminders();

    // Set up interval to check every 10 seconds
    const interval = setInterval(checkReminders, 10000);

    return () => clearInterval(interval);
  }, [reminders, toast]);

  const showNotification = (reminder: HealthReminder) => {
    const title = `⏰ Health Reminder`;
    const body = `${getReminderIcon(reminder.type)} ${reminder.title}`;
    const time = reminder.time || 'Now';

    // Play notification sound
    try {
      notificationSound.currentTime = 0;
      notificationSound.play().catch(() => {
        // Silently fail if audio can't play
      });
    } catch (error) {
      // Ignore audio errors
    }

    // Try browser notification first
    if ('Notification' in window && Notification.permission === 'granted') {
      const notification = new Notification(title, {
        body: `${body}\n🕐 ${time}`,
        icon: '/favicon.ico',
        tag: reminder.id, // Prevent duplicate notifications
        requireInteraction: true, // Keep notification visible until dismissed
        silent: false,
      });

      // Auto-close after 10 seconds
      setTimeout(() => notification.close(), 10000);

      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    }

    // Always show toast as well (more reliable)
    toast({
      title: (
        <div className="flex items-center gap-2">
          <span className="text-2xl">⏰</span>
          <span>Health Reminder</span>
        </div>
      ),
      description: (
        <div className="space-y-2">
          <p className="text-base font-medium">{body}</p>
          <p className="text-sm text-muted-foreground">
            <i className="fas fa-clock mr-1"></i>
            {time}
          </p>
        </div>
      ),
      duration: 10000, // Show for 10 seconds
    });
  };

  const formatTime = (date: Date): string => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 || 12;
    return `${hours12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const parseReminderTime = (timeStr: string): string | null => {
    try {
      // Handle various time formats: "9:00 AM", "09:00", "9:00", "09:00 AM", etc.
      const normalized = timeStr.trim().toUpperCase();
      
      // Check if time has AM/PM
      const hasAmPm = normalized.includes('AM') || normalized.includes('PM');
      const isPM = normalized.includes('PM');
      
      // Extract hours and minutes
      const timeOnly = normalized.replace(/[AP]M/g, '').trim();
      const [hoursStr, minutesStr] = timeOnly.split(':');
      
      let hours = parseInt(hoursStr, 10);
      const minutes = parseInt(minutesStr || '0', 10);

      if (isNaN(hours) || isNaN(minutes)) {
        return null;
      }

      // Convert to 12-hour format
      if (hasAmPm) {
        if (isPM && hours !== 12) {
          hours += 12;
        } else if (!isPM && hours === 12) {
          hours = 0;
        }
      }

      // Convert back to 12-hour format for comparison
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const hours12 = hours % 12 || 12;
      return `${hours12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
    } catch (error) {
      console.error('Error parsing time:', timeStr, error);
      return null;
    }
  };

  const getReminderIcon = (type: string): string => {
    switch (type) {
      case 'medication':
        return '💊';
      case 'hydration':
        return '💧';
      case 'diet':
        return '🍎';
      case 'rest':
        return '😴';
      case 'exercise':
        return '🏃';
      default:
        return '🔔';
    }
  };

  return null;
}
