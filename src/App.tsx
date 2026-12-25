import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useState } from "react";
import AIAssistant from "@/components/AIAssistant";
import Index from "./pages/Index";
import Hero from "./pages/Hero";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import Employees from "./pages/Employees";
import Attendance from "./pages/Attendance";
import Tasks from "./pages/Tasks";
import LeaveRequests from "./pages/LeaveRequests";
import Payroll from "./pages/Payroll";
import Recruitment from "./pages/Recruitment";
import CompanySettings from "./pages/CompanySettings";
import Reports from "./pages/Reports";
import AIAttendanceManager from "@/components/AIAttendanceManager";
import EmployeeTasks from "@/components/EmployeeTasks";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => {
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/hero" element={<Hero />} />
            <Route path="/auth" element={<Auth />} />
          <Route path="/dashboard" element={
            <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
              <DashboardLayout>
                <Dashboard />
              </DashboardLayout>
            </RoleProtectedRoute>
          } />
          <Route path="/employee-dashboard" element={
            <RoleProtectedRoute allowedRoles={['employee']} fallbackPath="/dashboard">
              <DashboardLayout>
                <EmployeeDashboard />
              </DashboardLayout>
            </RoleProtectedRoute>
          } />
    <Route path="/employees" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <Employees />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/attendance" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <Attendance />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/tasks" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <Tasks />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/employee-tasks" element={
              <RoleProtectedRoute allowedRoles={['employee']} fallbackPath="/dashboard">
                <DashboardLayout>
                  <EmployeeTasks />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/ai-attendance" element={
              <ProtectedRoute>
                <DashboardLayout>
                  <AIAttendanceManager />
                </DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/leave-requests" element={
              <ProtectedRoute>
                <DashboardLayout>
                  <LeaveRequests />
                </DashboardLayout>
              </ProtectedRoute>
            } />
            <Route path="/payroll" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <Payroll />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/recruitment" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <Recruitment />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/company-settings" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <CompanySettings />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="/reports" element={
              <RoleProtectedRoute allowedRoles={['hr_manager','company_admin','super_admin']} fallbackPath="/employee-dashboard">
                <DashboardLayout>
                  <Reports />
                </DashboardLayout>
              </RoleProtectedRoute>
            } />
            <Route path="*" element={<NotFound />} />
          </Routes>
          
          {/* AI Assistant - Available on all protected routes */}
          <AIAssistant 
            isOpen={isAIAssistantOpen} 
            onToggle={() => setIsAIAssistantOpen(!isAIAssistantOpen)} 
          />
          
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
