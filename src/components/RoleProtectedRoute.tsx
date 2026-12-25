import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface RoleProtectedRouteProps {
  children: ReactNode;
  allowedRoles: string[]; // e.g., ['hr_manager','company_admin','super_admin']
  fallbackPath?: string;  // where to redirect if role not allowed
}

export const RoleProtectedRoute = ({ children, allowedRoles, fallbackPath = "/" }: RoleProtectedRouteProps) => {
  const { user, loading } = useAuth();
  const [role, setRole] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const fetchRole = async () => {
      if (!user) {
        setChecking(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .maybeSingle();
        if (error) throw error;
        setRole(data?.role || 'employee');
      } catch (e) {
        console.error('RoleProtectedRoute role fetch error:', e);
        setRole('employee');
      } finally {
        setChecking(false);
      }
    };
    fetchRole();
  }, [user]);

  if (loading || checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location }} />;
  }

  if (!role || !allowedRoles.includes(role)) {
    return <Navigate to={fallbackPath} replace />;
  }

  return <>{children}</>;
};
