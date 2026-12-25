import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

const Index = () => {
  const { user } = useAuth();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUserRole = async () => {
      if (user) {
        try {
          const { data, error } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', user.id)
            .maybeSingle();

          if (error) throw error;
          setUserRole(data?.role || 'employee');
        } catch (error) {
          console.error('Error fetching user role:', error);
          setUserRole('employee');
        }
      }
      setLoading(false);
    };

    checkUserRole();
  }, [user]);

  if (loading && user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect based on user role
  if (user && userRole) {
    const isAdmin = ['hr_manager', 'company_admin', 'super_admin'].includes(userRole);
    return <Navigate to={isAdmin ? "/dashboard" : "/employee-dashboard"} replace />;
  }

  // Redirect to hero page for non-authenticated users
  return <Navigate to="/hero" replace />;
};

export default Index;
