import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Landing() {
  const [isSignUp, setIsSignUp] = useState(false);

  const features = [
    {
      icon: "fas fa-brain",
      title: "AI-Powered Analysis",
      description: "Advanced deep learning models analyze MRI scans with over 95% accuracy",
      color: "from-blue-500 to-blue-600"
    },
    {
      icon: "fas fa-chart-line",
      title: "Progress Tracking",
      description: "Monitor your health journey with intuitive visualizations and insights",
      color: "from-teal-500 to-teal-600"
    },
    {
      icon: "fas fa-robot",
      title: "24/7 AI Assistant",
      description: "Get instant answers to your health questions anytime, anywhere",
      color: "from-purple-500 to-purple-600"
    },
    {
      icon: "fas fa-book-medical",
      title: "Educational Resources",
      description: "Access curated content from leading medical institutions",
      color: "from-pink-500 to-pink-600"
    }
  ];

  const stats = [
    { value: "95%+", label: "Detection Accuracy" },
    { value: "10k+", label: "Scans Analyzed" },
    { value: "24/7", label: "AI Support" },
    { value: "50+", label: "Medical Partners" }
  ];

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 gradient-primary rounded-xl flex items-center justify-center shadow-lg">
                <i className="fas fa-brain text-white"></i>
              </div>
              <span className="text-xl font-bold gradient-text">OncoScope</span>
            </div>
            <Button 
              onClick={() => window.location.href = "/api/login"}
              className="gradient-primary hover:opacity-90 transition-opacity shadow-lg"
            >
              Get Started
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center pt-16">
        {/* Background decorations */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/20 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-secondary/20 rounded-full blur-3xl"></div>
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-accent/10 rounded-full blur-3xl"></div>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div className="text-center lg:text-left fade-in-up">
              <div className="inline-flex items-center px-4 py-2 bg-primary/10 rounded-full text-primary text-sm font-medium mb-6">
                <i className="fas fa-sparkles mr-2"></i>
                AI-Powered Healthcare Platform
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-6 leading-tight">
                Advanced Brain Tumor
                <span className="gradient-text block">Detection & Care</span>
              </h1>
              <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto lg:mx-0">
                Empowering patients with AI-driven MRI analysis, personalized health tracking, 
                and 24/7 support throughout your healthcare journey.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Button 
                  size="lg"
                  onClick={() => window.location.href = "/api/login"}
                  className="gradient-primary hover:opacity-90 transition-all shadow-lg hover:shadow-xl text-lg px-8 py-6"
                  data-testid="button-signin"
                >
                  <i className="fas fa-arrow-right mr-2"></i>
                  Start Your Analysis
                </Button>
                <Button 
                  size="lg"
                  variant="outline"
                  onClick={() => setIsSignUp(true)}
                  className="border-2 hover:bg-muted text-lg px-8 py-6"
                  data-testid="link-signup"
                >
                  <i className="fas fa-play-circle mr-2"></i>
                  Learn More
                </Button>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mt-12 pt-8 border-t border-border">
                {stats.map((stat, index) => (
                  <div key={index} className="text-center lg:text-left fade-in-up" style={{ animationDelay: `${index * 100 + 300}ms` }}>
                    <p className="text-2xl sm:text-3xl font-bold gradient-text">{stat.value}</p>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Content - Auth Card */}
            <div className="fade-in-up animate-delay-200">
              <Card className="glass-card shadow-2xl border-0 overflow-hidden">
                <div className="h-2 gradient-primary"></div>
                <CardContent className="p-8">
                  {!isSignUp ? (
                    <div className="space-y-6">
                      <div className="text-center">
                        <div className="w-16 h-16 gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg pulse-glow">
                          <i className="fas fa-brain text-white text-2xl"></i>
                        </div>
                        <h2 className="text-2xl font-bold text-foreground">
                          Welcome Back
                        </h2>
                        <p className="text-muted-foreground mt-2">
                          Sign in to access your health dashboard
                        </p>
                      </div>

                      <div className="space-y-4">
                        <Button 
                          className="w-full gradient-primary hover:opacity-90 transition-all shadow-md hover:shadow-lg py-6 text-lg" 
                          onClick={() => window.location.href = "/api/login"}
                        >
                          <i className="fas fa-sign-in-alt mr-2"></i>
                          Sign In to Dashboard
                        </Button>

                        <div className="relative">
                          <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-border"></div>
                          </div>
                          <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-card px-2 text-muted-foreground">Secure Healthcare Platform</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <i className="fas fa-shield-alt text-green-500"></i>
                            <span>HIPAA Compliant</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <i className="fas fa-lock text-blue-500"></i>
                            <span>256-bit Encryption</span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => setIsSignUp(true)}
                        className="w-full text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                      >
                        New patient? Learn about our platform →
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="text-center">
                        <div className="w-16 h-16 gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                          <i className="fas fa-heart text-white text-2xl"></i>
                        </div>
                        <h2 className="text-2xl font-bold text-foreground">
                          Your Health, Empowered
                        </h2>
                        <p className="text-muted-foreground mt-2">
                          Join thousands of patients taking control of their care
                        </p>
                      </div>

                      <div className="space-y-3">
                        {[
                          { icon: "fas fa-brain", text: "AI-powered MRI scan analysis" },
                          { icon: "fas fa-chart-line", text: "Personalized progress tracking" },
                          { icon: "fas fa-robot", text: "24/7 AI health assistant" },
                          { icon: "fas fa-bell", text: "Smart medication reminders" },
                          { icon: "fas fa-book", text: "Curated educational resources" }
                        ].map((item, index) => (
                          <div key={index} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center shrink-0">
                              <i className={`${item.icon} text-primary text-sm`}></i>
                            </div>
                            <span className="text-sm text-foreground">{item.text}</span>
                          </div>
                        ))}
                      </div>

                      <Button 
                        className="w-full gradient-primary hover:opacity-90 transition-all shadow-md hover:shadow-lg py-6 text-lg" 
                        onClick={() => window.location.href = "/api/login"}
                        data-testid="button-get-started"
                      >
                        <i className="fas fa-rocket mr-2"></i>
                        Get Started Free
                      </Button>

                      <button
                        onClick={() => setIsSignUp(false)}
                        className="w-full text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                        data-testid="link-signin"
                      >
                        ← Already have an account? Sign in
                      </button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-foreground mb-4">
              Comprehensive Healthcare Platform
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need to manage your health journey, powered by cutting-edge AI technology
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="card-interactive border-0 shadow-lg overflow-hidden group">
                <CardContent className="p-6 text-center">
                  <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg group-hover:scale-110 transition-transform`}>
                    <i className={`${feature.icon} text-white text-xl`}></i>
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="gradient-primary rounded-3xl p-12 shadow-2xl relative overflow-hidden">
            <div className="absolute inset-0 bg-black/10"></div>
            <div className="relative">
              <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
                Ready to Take Control of Your Health?
              </h2>
              <p className="text-white/80 text-lg mb-8 max-w-xl mx-auto">
                Join thousands of patients who trust OncoScope for their brain tumor detection and care management.
              </p>
              <Button 
                size="lg"
                onClick={() => window.location.href = "/api/login"}
                className="bg-white text-primary hover:bg-white/90 shadow-lg text-lg px-8 py-6"
              >
                <i className="fas fa-arrow-right mr-2"></i>
                Get Started Today
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex items-center space-x-3">
              <div className="h-8 w-8 gradient-primary rounded-lg flex items-center justify-center">
                <i className="fas fa-brain text-white text-sm"></i>
              </div>
              <span className="font-semibold text-foreground">OncoScope</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2026 OncoScope. AI-Powered Healthcare Platform.
            </p>
            <div className="flex items-center gap-4 text-muted-foreground">
              <a href="#" className="hover:text-primary transition-colors"><i className="fab fa-twitter"></i></a>
              <a href="#" className="hover:text-primary transition-colors"><i className="fab fa-linkedin"></i></a>
              <a href="#" className="hover:text-primary transition-colors"><i className="fab fa-github"></i></a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
