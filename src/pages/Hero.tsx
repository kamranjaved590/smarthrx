import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Building2, Users, Clock, TrendingUp, Shield, Zap, ChevronRight, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

const Hero = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: Users,
      title: "Employee Management",
      description: "Manage your workforce efficiently with comprehensive employee profiles and analytics",
      gradient: "from-primary to-primary-glow"
    },
    {
      icon: Clock,
      title: "Smart Attendance",
      description: "AI-powered attendance tracking with facial recognition and real-time monitoring",
      gradient: "from-accent to-accent-glow"
    },
    {
      icon: TrendingUp,
      title: "Advanced Analytics",
      description: "Get insights into your workforce with powerful reporting and analytics tools",
      gradient: "from-hrx-purple to-primary"
    }
  ];

  const stats = [
    { value: "99.9%", label: "Uptime" },
    { value: "50K+", label: "Employees Managed" },
    { value: "500+", label: "Companies Trust Us" },
    { value: "24/7", label: "Support" }
  ];

  return (
    <div className="min-h-screen bg-background overflow-hidden relative">
      {/* Animated Background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-primary/20 via-transparent to-transparent rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-accent/20 via-transparent to-transparent rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-hrx-purple/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      {/* Grid Pattern Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.02)_1px,transparent_1px)] dark:bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px]" />

      {/* Header */}
      <header className="relative z-10 border-b border-border/40 backdrop-blur-xl bg-background/60">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary to-accent rounded-xl blur-lg opacity-50 group-hover:opacity-100 transition-opacity" />
              <div className="relative p-2.5 bg-gradient-to-br from-primary to-primary-glow rounded-xl shadow-lg">
                <Building2 className="h-7 w-7 text-primary-foreground" />
              </div>
            </div>
            <span className="font-bold text-2xl bg-gradient-to-r from-primary via-hrx-purple to-accent bg-clip-text text-transparent">
              SmartHRX
            </span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <Button 
              variant="outline" 
              onClick={() => navigate('/auth')}
              className="border-primary/30 hover:bg-primary/10 hover:border-primary/50 transition-all duration-300"
            >
              Sign In
            </Button>
            <Button 
              onClick={() => navigate('/auth')}
              className="bg-gradient-to-r from-primary to-primary-glow hover:opacity-90 shadow-lg shadow-primary/25 transition-all duration-300"
            >
              Get Started
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 container mx-auto px-4 pt-20 pb-32">
        <div className="max-w-5xl mx-auto text-center space-y-8">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 backdrop-blur-sm animate-fade-in">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-primary">AI-Powered HR Management Platform</span>
          </div>

          {/* Hero Title */}
          <div className="space-y-6 animate-slide-up">
            <h1 className="text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-bold tracking-tight leading-tight">
              <span className="bg-gradient-to-r from-primary via-hrx-purple to-accent bg-clip-text text-transparent animate-gradient bg-[length:200%_auto]">
                Smart HR
              </span>
              <br />
              <span className="text-foreground">Made Simple</span>
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              Streamline your workforce management with AI-powered tools for 
              <span className="text-primary font-medium"> attendance</span>, 
              <span className="text-accent font-medium"> payroll</span>, 
              <span className="text-hrx-purple font-medium"> recruitment</span>, and more.
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-4 animate-scale-in">
            <Button 
              size="lg" 
              onClick={() => navigate('/auth')}
              className="text-lg px-8 py-7 bg-gradient-to-r from-primary via-primary-glow to-primary hover:opacity-90 shadow-xl shadow-primary/30 hover:shadow-primary/50 transition-all duration-500 group"
            >
              <span>Start Free Trial</span>
              <Zap className="ml-2 h-5 w-5 group-hover:rotate-12 transition-transform" />
            </Button>
            <Button 
              size="lg" 
              variant="outline"
              onClick={() => navigate('/auth')}
              className="text-lg px-8 py-7 border-2 border-border hover:border-primary/50 hover:bg-primary/5 transition-all duration-300 group"
            >
              <span>Watch Demo</span>
              <ChevronRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
          </div>

          {/* Stats Section */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-16 max-w-4xl mx-auto">
            {stats.map((stat, index) => (
              <div 
                key={stat.label}
                className="relative group animate-fade-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative p-6 rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/30 transition-all duration-300">
                  <div className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                    {stat.value}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-24 max-w-6xl mx-auto">
          {features.map((feature, index) => (
            <div 
              key={feature.title}
              className="group relative animate-slide-up"
              style={{ animationDelay: `${index * 150}ms` }}
            >
              {/* Glow effect */}
              <div className={`absolute -inset-0.5 bg-gradient-to-r ${feature.gradient} rounded-2xl blur-xl opacity-0 group-hover:opacity-30 transition-all duration-500`} />
              
              <div className="relative h-full p-8 rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl hover:border-primary/30 transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl">
                <div className={`h-14 w-14 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-6 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className="h-7 w-7 text-primary-foreground" />
                </div>
                <h3 className="text-xl font-bold mb-3 group-hover:text-primary transition-colors">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
                
                <div className="mt-6 flex items-center text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-sm font-medium">Learn more</span>
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-2 transition-transform" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Benefits Section */}
        <div className="mt-32 max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Why Choose <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">SmartHRX</span>?
            </h2>
            <p className="text-lg text-muted-foreground">Everything you need to manage your workforce efficiently</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              "AI-powered face recognition attendance",
              "Automated payroll processing",
              "Smart leave management",
              "Real-time analytics dashboard",
              "Task assignment & tracking",
              "Secure & compliant data handling"
            ].map((benefit, index) => (
              <div 
                key={benefit}
                className="flex items-center gap-3 p-4 rounded-xl bg-card/50 border border-border/50 backdrop-blur-sm hover:border-primary/30 transition-all animate-fade-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="flex-shrink-0 h-8 w-8 rounded-lg bg-gradient-to-br from-accent to-accent-glow flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5 text-accent-foreground" />
                </div>
                <span className="font-medium">{benefit}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Trust Badge */}
        <div className="flex items-center justify-center gap-3 pt-20 text-muted-foreground animate-fade-in">
          <div className="p-2 rounded-full bg-primary/10">
            <Shield className="h-5 w-5 text-primary" />
          </div>
          <span className="text-sm font-medium">Enterprise-grade security • SOC 2 Compliant • GDPR Ready</span>
        </div>

        {/* CTA Section */}
        <div className="mt-24 relative">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-hrx-purple/20 to-accent/20 rounded-3xl blur-3xl" />
          <div className="relative p-12 md:p-16 rounded-3xl border border-border/50 bg-card/80 backdrop-blur-xl text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Transform Your HR?
            </h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Join thousands of companies already using SmartHRX to streamline their workforce management.
            </p>
            <Button 
              size="lg" 
              onClick={() => navigate('/auth')}
              className="text-lg px-10 py-7 bg-gradient-to-r from-primary via-hrx-purple to-accent hover:opacity-90 shadow-xl transition-all duration-300"
            >
              Get Started for Free
              <Sparkles className="ml-2 h-5 w-5" />
            </Button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border/40 py-8 backdrop-blur-sm bg-background/60">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© 2024 SmartHRX. All rights reserved. Built with ❤️ for modern HR teams.</p>
        </div>
      </footer>
    </div>
  );
};

export default Hero;
