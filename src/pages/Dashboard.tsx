import { useState, useEffect } from 'react';
import { Users, Clock, FileText, DollarSign, TrendingUp, Calendar, Activity, Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import AdvancedChart from '@/components/AdvancedChart';

interface DashboardStats {
  totalEmployees: number;
  presentToday: number;
  pendingRequests: number;
  monthlyPayroll: number;
  recentActivity: Array<{
    id: string;
    type: string;
    message: string;
    timestamp: string;
  }>;
}

interface UserProfile {
  company_id: string;
  first_name: string;
  last_name: string;
}

interface ChartData {
  name: string;
  value: number;
  date?: string;
}

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<DashboardStats>({
    totalEmployees: 0,
    presentToday: 0,
    pendingRequests: 0,
    monthlyPayroll: 0,
    recentActivity: []
  });
  const [chartData, setChartData] = useState({
    attendance: [] as ChartData[],
    payroll: [] as ChartData[],
    departments: [] as ChartData[],
  });

  useEffect(() => {
    fetchDashboardData();
    
    // Set up real-time subscriptions
    const channel = supabase
      .channel('dashboard-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_logs' }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leave_requests' }, () => {
        fetchDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payroll_records' }, () => {
        fetchDashboardData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchDashboardData = async () => {
    if (!user) return;

    try {
      // Get user's company and profile
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('company_id, first_name, last_name')
        .eq('user_id', user.id)
        .single();

      if (!userProfile?.company_id) return;
      
      setProfile(userProfile);

      // Get total employees
      const { data: employees } = await supabase
        .from('employees')
        .select('id')
        .eq('company_id', userProfile.company_id)
        .eq('status', 'active');

      // Get today's attendance
      const today = new Date().toISOString().split('T')[0];
      const { data: attendance } = await supabase
        .from('attendance_logs')
        .select('employee_id')
        .eq('company_id', userProfile.company_id)
        .gte('timestamp', today + 'T00:00:00')
        .eq('type', 'check_in');

      const uniquePresent = new Set(attendance?.map(a => a.employee_id) || []).size;

      // Get pending leave requests
      const { data: pendingLeaves } = await supabase
        .from('leave_requests')
        .select('id')
        .eq('company_id', userProfile.company_id)
        .eq('status', 'pending');

      // Get this month's payroll
      const currentMonth = new Date().getMonth() + 1;
      const currentYear = new Date().getFullYear();
      const { data: payroll } = await supabase
        .from('payroll_records')
        .select('net_pay')
        .eq('company_id', userProfile.company_id)
        .gte('pay_period_start', `${currentYear}-${currentMonth.toString().padStart(2, '0')}-01`);

      const totalPayroll = payroll?.reduce((sum, p) => sum + p.net_pay, 0) || 0;

      // Get recent activity
      const { data: recentAttendance } = await supabase
        .from('attendance_logs')
        .select('id, type, timestamp, employee_id')
        .eq('company_id', userProfile.company_id)
        .order('timestamp', { ascending: false })
        .limit(5);

      // Get employee names for recent activity
      const recentActivity = await Promise.all((recentAttendance || []).map(async record => {
        const { data: employee } = await supabase
          .from('employees')
          .select('user_id')
          .eq('id', record.employee_id)
          .single();

        const { data: profile } = await supabase
          .from('profiles')
          .select('first_name, last_name')
          .eq('user_id', employee?.user_id)
          .single();

        return {
          id: record.id,
          type: 'attendance',
          message: `${profile?.first_name || 'Employee'} ${profile?.last_name || ''} ${record.type.replace('_', ' ')}`,
          timestamp: record.timestamp
        };
      }));

      setStats({
        totalEmployees: employees?.length || 0,
        presentToday: uniquePresent,
        pendingRequests: pendingLeaves?.length || 0,
        monthlyPayroll: totalPayroll,
        recentActivity
      });

      // Generate chart data
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - i);
        return date.toISOString().split('T')[0];
      }).reverse();

      const attendanceChartData = await Promise.all(
        last7Days.map(async (date) => {
          const { data } = await supabase
            .from('attendance_logs')
            .select('employee_id')
            .eq('company_id', userProfile.company_id)
            .gte('timestamp', date + 'T00:00:00')
            .lt('timestamp', date + 'T23:59:59')
            .eq('type', 'check_in');
          
          return {
            name: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
            value: new Set(data?.map(d => d.employee_id) || []).size,
            date
          };
        })
      );

      // Department distribution
      const { data: deptEmployees } = await supabase
        .from('employees')
        .select(`
          department_id,
          departments(name)
        `)
        .eq('company_id', userProfile.company_id)
        .eq('status', 'active');

      const departmentMap = new Map();
      deptEmployees?.forEach((emp: any) => {
        const deptName = emp.departments?.name || 'Unassigned';
        departmentMap.set(deptName, (departmentMap.get(deptName) || 0) + 1);
      });

      const departmentChartData = Array.from(departmentMap.entries()).map(([name, value]) => ({
        name,
        value: value as number
      }));

      setChartData({
        attendance: attendanceChartData,
        payroll: [],
        departments: departmentChartData
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCardClick = (type: string) => {
    switch (type) {
      case 'employees':
        navigate('/employees');
        break;
      case 'attendance':
        navigate('/attendance');
        break;
      case 'requests':
        navigate('/leave-requests');
        break;
      case 'payroll':
        navigate('/payroll');
        break;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back, {profile?.first_name ? `${profile.first_name} ${profile.last_name}` : user?.email}. Here's what's happening in your organization.
          </p>
        </div>
        <Button
          onClick={() => navigate('/reports')}
          variant="premium"
          size="lg"
          className="shadow-2xl hover:shadow-primary/50"
        >
          <TrendingUp className="mr-2 h-5 w-5" />
          Generate Report
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 animate-fade-in">
        <Card 
          className="group cursor-pointer hover:shadow-2xl transition-all duration-300 hover:scale-[1.03] bg-gradient-to-br from-card via-card to-primary/5 border border-border/50 backdrop-blur-sm overflow-hidden relative"
          onClick={() => handleCardClick('employees')}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Total Employees</CardTitle>
            <div className="p-3 bg-gradient-to-br from-primary/20 to-primary/10 rounded-xl group-hover:scale-110 transition-transform duration-300">
              <Users className="h-5 w-5 text-primary" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-primary via-primary-glow to-accent bg-clip-text text-transparent">
              {stats.totalEmployees}
            </div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">
              Active employees
            </p>
          </CardContent>
        </Card>
        
        <Card 
          className="group cursor-pointer hover:shadow-2xl transition-all duration-300 hover:scale-[1.03] bg-gradient-to-br from-card via-card to-accent/5 border border-border/50 backdrop-blur-sm overflow-hidden relative"
          onClick={() => handleCardClick('attendance')}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-3xl group-hover:bg-accent/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Present Today</CardTitle>
            <div className="p-3 bg-gradient-to-br from-accent/20 to-accent/10 rounded-xl group-hover:scale-110 transition-transform duration-300">
              <Clock className="h-5 w-5 text-accent" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-accent via-accent-glow to-primary bg-clip-text text-transparent">
              {stats.presentToday}
            </div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">
              Checked in today
            </p>
          </CardContent>
        </Card>
        
        <Card 
          className="group cursor-pointer hover:shadow-2xl transition-all duration-300 hover:scale-[1.03] bg-gradient-to-br from-card via-card to-amber-500/5 border border-border/50 backdrop-blur-sm overflow-hidden relative"
          onClick={() => handleCardClick('requests')}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl group-hover:bg-amber-500/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Pending Requests</CardTitle>
            <div className="p-3 bg-gradient-to-br from-amber-500/20 to-amber-500/10 rounded-xl group-hover:scale-110 transition-transform duration-300">
              <FileText className="h-5 w-5 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 bg-clip-text text-transparent">
              {stats.pendingRequests}
            </div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">
              Awaiting approval
            </p>
          </CardContent>
        </Card>
        
        <Card 
          className="group cursor-pointer hover:shadow-2xl transition-all duration-300 hover:scale-[1.03] bg-gradient-to-br from-card via-card to-emerald-500/5 border border-border/50 backdrop-blur-sm overflow-hidden relative"
          onClick={() => handleCardClick('payroll')}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl group-hover:bg-emerald-500/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Monthly Payroll</CardTitle>
            <div className="p-3 bg-gradient-to-br from-emerald-500/20 to-emerald-500/10 rounded-xl group-hover:scale-110 transition-transform duration-300">
              <DollarSign className="h-5 w-5 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-emerald-600 via-emerald-500 to-green-500 bg-clip-text text-transparent">
              ${stats.monthlyPayroll.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">
              This month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Charts */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 animate-slide-up">
        <Card className="lg:col-span-2 border border-border/50 shadow-xl bg-gradient-to-br from-card to-card/80 backdrop-blur-sm">
          <CardHeader className="border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent">
            <CardTitle className="flex items-center space-x-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <span className="text-lg font-bold">Weekly Attendance Trend</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <AdvancedChart
              data={chartData.attendance}
              type="area"
              title=""
              height={250}
              dataKey="value"
              xAxisKey="name"
            />
          </CardContent>
        </Card>

        <Card className="border border-border/50 shadow-xl bg-gradient-to-br from-card to-card/80 backdrop-blur-sm">
          <CardHeader className="border-b border-border/50 bg-gradient-to-r from-accent/5 to-transparent">
            <CardTitle className="flex items-center space-x-3">
              <div className="p-2 bg-accent/10 rounded-lg">
                <Target className="h-5 w-5 text-accent" />
              </div>
              <span className="text-lg font-bold">Department Distribution</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <AdvancedChart
              data={chartData.departments}
              type="pie"
              title=""
              height={250}
              dataKey="value"
            />
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.recentActivity.length > 0 ? (
              <div className="space-y-2">
                {stats.recentActivity.map((activity) => (
                  <div key={activity.id} className="flex justify-between items-center text-sm">
                    <span>{activity.message}</span>
                    <span className="text-muted-foreground">
                      {new Date(activity.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No recent activity to show.</p>
            )}
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div 
              className="flex items-center space-x-2 cursor-pointer hover:text-primary"
              onClick={() => navigate('/employees')}
            >
              <Users className="h-4 w-4" />
              <span className="text-sm">Add Employee</span>
            </div>
            <div 
              className="flex items-center space-x-2 cursor-pointer hover:text-primary"
              onClick={() => navigate('/payroll')}
            >
              <DollarSign className="h-4 w-4" />
              <span className="text-sm">Process Payroll</span>
            </div>
            <div 
              className="flex items-center space-x-2 cursor-pointer hover:text-primary"
              onClick={() => navigate('/reports')}
            >
              <FileText className="h-4 w-4" />
              <span className="text-sm">View Reports</span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>System Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">Database</span>
              <div className="flex items-center space-x-1">
                <div className="h-2 w-2 bg-accent rounded-full"></div>
                <span className="text-xs text-muted-foreground">Online</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Real-time Updates</span>
              <div className="flex items-center space-x-1">
                <div className="h-2 w-2 bg-accent rounded-full"></div>
                <span className="text-xs text-muted-foreground">Active</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Last Sync</span>
              <span className="text-xs text-muted-foreground">Just now</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;