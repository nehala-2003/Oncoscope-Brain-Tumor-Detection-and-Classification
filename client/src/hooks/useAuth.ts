import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";
import { useCallback } from "react";

export function useAuth() {
  const queryClient = useQueryClient();
  
  const { data: user, isLoading } = useQuery({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: false,
    staleTime: 0, // Always fetch fresh data
    refetchOnMount: true,
  });

  const logout = useCallback(async () => {
    try {
      const response = await fetch("/api/logout", {
        method: "POST",
        credentials: "include",
      });
      
      if (response.ok) {
        // Clear all cached queries
        queryClient.clear();
        // Redirect to login page
        window.location.href = "/";
      }
    } catch (error) {
      console.error("Logout failed:", error);
      // Even if the request fails, clear local state and redirect
      queryClient.clear();
      window.location.href = "/";
    }
  }, [queryClient]);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout,
  };
}
