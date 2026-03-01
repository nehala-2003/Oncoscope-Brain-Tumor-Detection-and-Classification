import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { MotivationalMessage } from "@shared/schema";

export default function MotivationalMessage() {
  const queryClient = useQueryClient();

  const { data: message, isLoading } = useQuery<MotivationalMessage>({
    queryKey: ["/api/motivational-message"],
    retry: false,
  });

  const getNewMessageMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/motivational-message", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch new message");
      return response.json();
    },
    onSuccess: (newMessage) => {
      queryClient.setQueryData(["/api/motivational-message"], newMessage);
    },
  });

  const handleGetNewMessage = () => {
    getNewMessageMutation.mutate();
  };

  return (
    <Card className="border-0 shadow-lg overflow-hidden relative">
      {/* Decorative background */}
      <div className="absolute inset-0 bg-gradient-to-br from-accent/10 via-primary/5 to-secondary/10 pointer-events-none"></div>
      <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-primary/10 rounded-full blur-3xl pointer-events-none"></div>
      
      <CardContent className="p-6 relative">
        <div className="text-center">
          <div className="w-14 h-14 bg-gradient-to-br from-accent to-pink-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg float">
            <i className="fas fa-heart text-white text-xl"></i>
          </div>
          
          <h3 className="text-lg font-semibold text-foreground mb-1">Daily Inspiration</h3>
          <p className="text-xs text-muted-foreground mb-4">A message of hope for your journey</p>
          
          {isLoading ? (
            <div className="py-4">
              <div className="flex justify-center gap-1 mb-2">
                <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          ) : message ? (
            <>
              <div className="relative py-4">
                <i className="fas fa-quote-left absolute top-0 left-0 text-accent/20 text-3xl"></i>
                <p className="text-foreground italic px-6 text-center leading-relaxed" data-testid="motivational-message">
                  {message.message}
                </p>
                <i className="fas fa-quote-right absolute bottom-0 right-0 text-accent/20 text-3xl"></i>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGetNewMessage}
                disabled={getNewMessageMutation.isPending}
                className="mt-2 hover:bg-accent/10 hover:text-accent transition-all"
                data-testid="button-new-message"
              >
                {getNewMessageMutation.isPending ? (
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                ) : (
                  <i className="fas fa-sync-alt mr-2"></i>
                )}
                New Inspiration
              </Button>
            </>
          ) : (
            <div>
              <div className="relative py-4">
                <i className="fas fa-quote-left absolute top-0 left-0 text-accent/20 text-3xl"></i>
                <p className="text-foreground italic px-6 text-center leading-relaxed">
                  Your strength and courage inspire everyone around you. Each day brings you closer to healing.
                </p>
                <i className="fas fa-quote-right absolute bottom-0 right-0 text-accent/20 text-3xl"></i>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGetNewMessage}
                disabled={getNewMessageMutation.isPending}
                className="mt-2 hover:bg-accent/10 hover:text-accent transition-all"
                data-testid="button-get-message"
              >
                <i className="fas fa-heart mr-2"></i>
                Get Inspiration
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
