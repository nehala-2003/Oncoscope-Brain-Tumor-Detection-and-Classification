import { useState, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatMessage } from "@shared/schema";

export default function AiChatbot() {
  const [inputMessage, setInputMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: messages, isLoading } = useQuery<ChatMessage[]>({
    queryKey: ["/api/chat/messages"],
    retry: false,
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);

  const sendStreamingMessage = async (message: string) => {
    if (!message.trim() || isStreaming) return;
    
    setIsStreaming(true);
    setStreamingMessage("");
    setInputMessage("");
    
    // Optimistically add user message to the UI
    queryClient.setQueryData(["/api/chat/messages"], (old: ChatMessage[] | undefined) => {
      const newMessage: ChatMessage = {
        id: `temp-${Date.now()}`,
        patientId: "",
        message: message.trim(),
        isFromPatient: true,
        createdAt: new Date(),
        contextData: null,
      };
      return [...(old || []), newMessage];
    });

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("No response body");
      }

      let accumulatedMessage = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.error) {
                toast({
                  title: "Error",
                  description: data.error,
                  variant: "destructive",
                });
                break;
              }
              
              if (data.done) {
                // Streaming complete, refresh messages from server
                queryClient.invalidateQueries({ queryKey: ["/api/chat/messages"] });
                setStreamingMessage("");
                break;
              }
              
              if (data.content) {
                accumulatedMessage += data.content;
                setStreamingMessage(accumulatedMessage);
              }
            } catch (e) {
              // Skip invalid JSON lines
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
      // Refresh messages to get actual state
      queryClient.invalidateQueries({ queryKey: ["/api/chat/messages"] });
    } finally {
      setIsStreaming(false);
      setStreamingMessage("");
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    sendStreamingMessage(inputMessage);
  };

  const handleQuickQuestion = (question: string) => {
    sendStreamingMessage(question);
  };

  const formatTime = (date: string | Date | null) => {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <Card className="border-0 shadow-lg overflow-hidden">
      {/* Header */}
      <div className="p-4 gradient-primary">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
            <i className="fas fa-robot text-white"></i>
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-white">AI Health Assistant</h3>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
              <p className="text-xs text-white/80">Online • Powered by AI</p>
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="h-72 p-4 overflow-y-auto space-y-4 bg-gradient-to-b from-muted/30 to-background" data-testid="chat-messages">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="flex justify-center gap-1 mb-2">
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <p className="text-sm text-muted-foreground">Loading messages...</p>
            </div>
          </div>
        ) : messages && messages.length > 0 ? (
          <>
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`flex items-end gap-2 fade-in-up ${
                  message.isFromPatient ? "flex-row-reverse" : ""
                }`}
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`message-${message.id}`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  message.isFromPatient 
                    ? "gradient-primary" 
                    : "bg-secondary"
                }`}>
                  {message.isFromPatient ? (
                    <span className="text-white text-xs font-semibold">You</span>
                  ) : (
                    <i className="fas fa-robot text-white text-xs"></i>
                  )}
                </div>
                <div className={`max-w-[80%] ${message.isFromPatient ? "text-right" : ""}`}>
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm ${
                      message.isFromPatient
                        ? "gradient-primary text-white rounded-br-md"
                        : "bg-card border border-border rounded-bl-md shadow-sm"
                    }`}
                    data-testid={`message-content-${message.id}`}
                  >
                    {message.message}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 px-1" data-testid={`message-time-${message.id}`}>
                    {formatTime(message.createdAt)}
                  </p>
                </div>
              </div>
            ))}
            
            {/* Streaming message from AI */}
            {isStreaming && streamingMessage && (
              <div className="flex items-end gap-2 fade-in-up">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-secondary">
                  <i className="fas fa-robot text-white text-xs"></i>
                </div>
                <div className="max-w-[80%]">
                  <div className="px-4 py-2.5 rounded-2xl text-sm bg-card border border-border rounded-bl-md shadow-sm">
                    {streamingMessage}
                    <span className="inline-block w-1.5 h-4 bg-primary ml-1 animate-pulse"></span>
                  </div>
                </div>
              </div>
            )}
            
            {/* Typing indicator when waiting for stream to start */}
            {isStreaming && !streamingMessage && (
              <div className="flex items-end gap-2 fade-in-up">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-secondary">
                  <i className="fas fa-robot text-white text-xs"></i>
                </div>
                <div className="max-w-[80%]">
                  <div className="px-4 py-2.5 rounded-2xl text-sm bg-card border border-border rounded-bl-md shadow-sm">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
              <i className="fas fa-robot text-white text-xl"></i>
            </div>
            <p className="font-semibold text-foreground mb-1">Hello! I'm your Health Assistant</p>
            <p className="text-sm text-muted-foreground max-w-[200px]">
              Ask me anything about your diagnosis, treatment, or general health questions.
            </p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Questions */}
      <div className="px-4 py-2 border-t border-border bg-muted/30">
        <div className="flex flex-wrap gap-2">
          {[
            { text: "Explain my diagnosis", icon: "fas fa-stethoscope" },
            { text: "Side effects help", icon: "fas fa-pills" },
            { text: "Lifestyle tips", icon: "fas fa-heart" }
          ].map((item, index) => (
            <button
              key={index}
              onClick={() => handleQuickQuestion(item.text === "Explain my diagnosis" ? "Explain my diagnosis" : item.text === "Side effects help" ? "What are common side effects?" : "Give me lifestyle tips")}
              className="inline-flex items-center gap-1.5 text-xs bg-card text-muted-foreground px-3 py-1.5 rounded-full border border-border hover:border-primary hover:text-primary hover:bg-primary/5 transition-all"
              disabled={isStreaming}
            >
              <i className={item.icon}></i>
              {item.text}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border bg-card">
        <form onSubmit={handleSendMessage} className="flex gap-2">
          <Input
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Type your health question..."
            className="flex-1 rounded-xl border-2 focus:border-primary transition-colors"
            disabled={isStreaming}
            data-testid="input-chat-message"
          />
          <Button
            type="submit"
            disabled={!inputMessage.trim() || isStreaming}
            className="gradient-primary rounded-xl px-4 shadow-md hover:shadow-lg transition-all"
            data-testid="button-send-message"
          >
            {isStreaming ? (
              <i className="fas fa-spinner fa-spin"></i>
            ) : (
              <i className="fas fa-paper-plane"></i>
            )}
          </Button>
        </form>
      </div>
    </Card>
  );
}
