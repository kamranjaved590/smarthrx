import { useState, useEffect } from 'react';
import { Clock, Calendar, User, Building2, CheckCircle, TrendingUp, Award, Brain, FileText, BarChart3, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CompanyEnrollment from '@/components/CompanyEnrollment';
import AIAttendanceManager from '@/components/AIAttendanceManager';
import AdvancedChart, { ChartData } from '@/components/AdvancedChart';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface EmployeeProfile {
  company_id: string | null;
  first_name: string;
  last_name: string;
}

interface TodayAttendance {
  check_in?: string;
  check_out?: string;
  total_hours: number;
  status: 'checked_in' | 'checked_out' | 'not_started';
}

interface AttendanceHistory {
  date: string;
  check_in: string;
  check_out: string;
  hours: number;
  status: string;
}

interface LeaveBalance {
  type: string;
  total: number;
  used: number;
  remaining: number;
}

const EmployeeDashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [todayAttendance, setTodayAttendance] = useState<TodayAttendance>({
    total_hours: 0,
    status: 'not_started'
  });
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceHistory[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<ChartData[]>([]);
  const [monthlyAttendance, setMonthlyAttendance] = useState<ChartData[]>([]);
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalance[]>([]);
  const [recentLeaveRequests, setRecentLeaveRequests] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchEmployeeData();
  }, [user]);

  useEffect(() => {
    if (profile?.company_id) {
      fetchAttendanceHistory();
      fetchLeaveData();
    }
  }, [profile]);

  const fetchEmployeeData = async () => {
    if (!user) return;

    try {
      // Get user profile
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('company_id, first_name, last_name')
        .eq('user_id', user.id)
        .single();

      setProfile(userProfile);

      // If user has a company, fetch today's attendance
      if (userProfile?.company_id) {
        await fetchTodayAttendance(userProfile.company_id);
      }
    } catch (error) {
      console.error('Error fetching employee data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTodayAttendance = async (companyId: string) => {
    try {
      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user?.id)
        .single();

      if (!employee) return;

      const today = new Date().toISOString().split('T')[0];
      const { data: logs } = await supabase
        .from('attendance_logs')
        .select('*')
        .eq('company_id', companyId)
        .eq('employee_id', employee.id)
        .gte('timestamp', today + 'T00:00:00')
        .order('timestamp', { ascending: false });

      if (logs && logs.length > 0) {
        const checkIn = logs.find(log => log.type === 'check_in');
        const checkOut = logs.find(log => log.type === 'check_out');

        let totalHours = 0;
        if (checkIn && checkOut) {
          const diff = new Date(checkOut.timestamp).getTime() - new Date(checkIn.timestamp).getTime();
          totalHours = diff / (1000 * 60 * 60);
        }

        setTodayAttendance({
          check_in: checkIn?.timestamp,
          check_out: checkOut?.timestamp,
          total_hours: totalHours,
          status: checkOut ? 'checked_out' : checkIn ? 'checked_in' : 'not_started'
        });
      }
    } catch (error) {
      console.error('Error fetching attendance:', error);
    }
  };

  const fetchAttendanceHistory = async () => {
    if (!user || !profile?.company_id) return;

    try {
      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!employee) return;

      // Get last 30 days of attendance
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: logs } = await supabase
        .from('attendance_logs')
        .select('*')
        .eq('employee_id', employee.id)
        .gte('timestamp', thirtyDaysAgo.toISOString())
        .order('timestamp', { ascending: false });

      if (logs) {
        // Process attendance logs into daily records
        const dailyRecords: { [key: string]: AttendanceHistory } = {};
        
        logs.forEach(log => {
          const date = new Date(log.timestamp).toISOString().split('T')[0];
          if (!dailyRecords[date]) {
            dailyRecords[date] = {
              date,
              check_in: '',
              check_out: '',
              hours: 0,
              status: 'incomplete'
            };
          }

          if (log.type === 'check_in') {
            dailyRecords[date].check_in = log.timestamp;
          } else if (log.type === 'check_out') {
            dailyRecords[date].check_out = log.timestamp;
          }
        });

        // Calculate hours for each day
        Object.values(dailyRecords).forEach(record => {
          if (record.check_in && record.check_out) {
            const diff = new Date(record.check_out).getTime() - new Date(record.check_in).getTime();
            record.hours = diff / (1000 * 60 * 60);
            record.status = 'complete';
          }
        });

        const history = Object.values(dailyRecords).sort((a, b) => 
          new Date(b.date).getTime() - new Date(a.date).getTime()
        );
        
        setAttendanceHistory(history);

        // Prepare weekly hours chart data
        const last7Days = history.slice(0, 7).reverse();
        const weeklyData: ChartData[] = last7Days.map(day => ({
          name: new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' }),
          value: parseFloat(day.hours.toFixed(1)),
          date: day.date
        }));
        setWeeklyHours(weeklyData);

        // Prepare monthly attendance chart data
        const monthlyData: ChartData[] = [
          { name: 'Present', value: history.filter(h => h.status === 'complete').length },
          { name: 'Incomplete', value: history.filter(h => h.status === 'incomplete').length },
        ];
        setMonthlyAttendance(monthlyData);
      }
    } catch (error) {
      console.error('Error fetching attendance history:', error);
    }
  };

  const fetchLeaveData = async () => {
    if (!user || !profile?.company_id) return;

    try {
      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!employee) return;

      // Fetch leave requests
      const { data: leaves } = await supabase
        .from('leave_requests')
        .select('*')
        .eq('employee_id', employee.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (leaves) {
        setRecentLeaveRequests(leaves);

        // Calculate leave balance (example data - you can customize based on your policy)
        const annualUsed = leaves.filter(l => l.type === 'annual' && l.status === 'approved')
          .reduce((sum, l) => sum + l.days_requested, 0);
        const sickUsed = leaves.filter(l => l.type === 'sick' && l.status === 'approved')
          .reduce((sum, l) => sum + l.days_requested, 0);

        setLeaveBalance([
          { type: 'Annual Leave', total: 20, used: annualUsed, remaining: 20 - annualUsed },
          { type: 'Sick Leave', total: 10, used: sickUsed, remaining: 10 - sickUsed },
          { type: 'Personal Leave', total: 5, used: 0, remaining: 5 },
        ]);
      }
    } catch (error) {
      console.error('Error fetching leave data:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Show enrollment if no company
  if (!profile?.company_id) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome, {profile?.first_name}!</h1>
          <p className="text-muted-foreground">
            To get started, please enroll in your company.
          </p>
        </div>
        <CompanyEnrollment onEnrollmentComplete={fetchEmployeeData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome, {profile.first_name} {profile.last_name}!
        </h1>
        <p className="text-muted-foreground">
          Your comprehensive employee dashboard with AI-powered insights
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-6 md:grid-cols-4 animate-fade-in">
        <Card className="group overflow-hidden relative bg-gradient-to-br from-card via-card to-primary/5 border border-border/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Today's Status</CardTitle>
            <div className="p-2 bg-primary/10 rounded-lg">
              <Clock className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-2xl font-bold">
              {todayAttendance.status === 'checked_in' && (
                <Badge className="bg-gradient-to-r from-accent to-accent-glow text-accent-foreground text-sm px-3 py-1">Checked In</Badge>
              )}
              {todayAttendance.status === 'checked_out' && (
                <Badge className="bg-muted text-muted-foreground text-sm px-3 py-1">Checked Out</Badge>
              )}
              {todayAttendance.status === 'not_started' && (
                <Badge variant="outline" className="text-sm px-3 py-1 border-2">Not Started</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">
              {todayAttendance.check_in 
                ? new Date(todayAttendance.check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                : '--:--'
              }
            </p>
          </CardContent>
        </Card>

        <Card className="group overflow-hidden relative bg-gradient-to-br from-card via-card to-accent/5 border border-border/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-accent/10 rounded-full blur-2xl group-hover:bg-accent/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Today's Hours</CardTitle>
            <div className="p-2 bg-accent/10 rounded-lg">
              <TrendingUp className="h-4 w-4 text-accent" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-accent to-primary bg-clip-text text-transparent">
              {todayAttendance.total_hours > 0 
                ? `${todayAttendance.total_hours.toFixed(1)}h`
                : '0h'
              }
            </div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">
              Working hours today
            </p>
          </CardContent>
        </Card>

        <Card className="group overflow-hidden relative bg-gradient-to-br from-card via-card to-blue-500/5 border border-border/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">This Week</CardTitle>
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <BarChart3 className="h-4 w-4 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-primary bg-clip-text text-transparent">
              {weeklyHours.reduce((sum, day) => sum + day.value, 0).toFixed(1)}h
            </div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">
              Total weekly hours
            </p>
          </CardContent>
        </Card>

        <Card className="group overflow-hidden relative bg-gradient-to-br from-card via-card to-amber-500/5 border border-border/50 backdrop-blur-sm hover:shadow-xl transition-all duration-300">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-all duration-300"></div>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 relative z-10">
            <CardTitle className="text-sm font-semibold text-foreground/80">Leave Balance</CardTitle>
            <div className="p-2 bg-amber-500/10 rounded-lg">
              <Award className="h-4 w-4 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            <div className="text-3xl font-bold bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
              {leaveBalance[0]?.remaining || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-2 font-medium">
              Annual leave days
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for different sections */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1 rounded-xl border border-border/50">
          <TabsTrigger value="overview" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Overview</TabsTrigger>
          <TabsTrigger value="ai-attendance" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">AI Attendance</TabsTrigger>
          <TabsTrigger value="analytics" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Analytics</TabsTrigger>
          <TabsTrigger value="leave" className="rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Leave & Balance</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Recent Attendance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Recent Attendance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {attendanceHistory.slice(0, 5).map((record, index) => (
                    <div key={index} className="flex justify-between items-center p-3 bg-muted rounded-lg">
                      <div>
                        <p className="font-medium">{new Date(record.date).toLocaleDateString()}</p>
                        <p className="text-sm text-muted-foreground">
                          {record.check_in ? new Date(record.check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--:--'} - 
                          {record.check_out ? new Date(record.check_out).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                        </p>
                      </div>
                      <Badge variant={record.status === 'complete' ? 'default' : 'secondary'}>
                        {record.hours > 0 ? `${record.hours.toFixed(1)}h` : 'Incomplete'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  className="w-full justify-start" 
                  variant="outline"
                  onClick={() => setActiveTab('ai-attendance')}
                >
                  <Brain className="mr-2 h-4 w-4" />
                  AI Attendance Check-in
                </Button>
                <Button 
                  className="w-full justify-start" 
                  variant="outline"
                  onClick={() => setActiveTab('leave')}
                >
                  <FileText className="mr-2 h-4 w-4" />
                  Request Leave
                </Button>
                <Button 
                  className="w-full justify-start" 
                  variant="outline"
                  onClick={() => setActiveTab('analytics')}
                >
                  <BarChart3 className="mr-2 h-4 w-4" />
                  View Analytics
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Weekly Performance Chart */}
          {weeklyHours.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Weekly Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <AdvancedChart
                  data={weeklyHours}
                  type="bar"
                  title="Hours Worked This Week"
                  height={250}
                  dataKey="value"
                  xAxisKey="name"
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* AI Attendance Tab */}
        <TabsContent value="ai-attendance">
          <AIAttendanceManager />
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Weekly Hours Chart */}
            {weeklyHours.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Weekly Hours Trend</CardTitle>
                </CardHeader>
                <CardContent>
                  <AdvancedChart
                    data={weeklyHours}
                    type="line"
                    title=""
                    height={300}
                    dataKey="value"
                    xAxisKey="name"
                  />
                </CardContent>
              </Card>
            )}

            {/* Monthly Attendance Distribution */}
            {monthlyAttendance.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Attendance Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <AdvancedChart
                    data={monthlyAttendance}
                    type="pie"
                    title=""
                    height={300}
                    dataKey="value"
                  />
                </CardContent>
              </Card>
            )}
          </div>

          {/* Detailed Attendance History */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance History</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceHistory.slice(0, 10).map((record, index) => (
                    <TableRow key={index}>
                      <TableCell>{new Date(record.date).toLocaleDateString()}</TableCell>
                      <TableCell>
                        {record.check_in ? new Date(record.check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                      </TableCell>
                      <TableCell>
                        {record.check_out ? new Date(record.check_out).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                      </TableCell>
                      <TableCell>{record.hours > 0 ? `${record.hours.toFixed(1)}h` : '--'}</TableCell>
                      <TableCell>
                        <Badge variant={record.status === 'complete' ? 'default' : 'secondary'}>
                          {record.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Leave & Balance Tab */}
        <TabsContent value="leave" className="space-y-4">
          {/* Leave Balance Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            {leaveBalance.map((balance, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-base">{balance.type}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total</span>
                      <span className="font-medium">{balance.total} days</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Used</span>
                      <span className="font-medium">{balance.used} days</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Remaining</span>
                      <span className="font-bold text-primary">{balance.remaining} days</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2 mt-2">
                      <div 
                        className="bg-primary h-2 rounded-full" 
                        style={{ width: `${(balance.remaining / balance.total) * 100}%` }}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Recent Leave Requests */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Leave Requests</CardTitle>
              <Button size="sm" onClick={() => window.location.href = '/leave-requests'}>
                <Plus className="mr-2 h-4 w-4" />
                New Request
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentLeaveRequests.map((leave) => (
                    <TableRow key={leave.id}>
                      <TableCell className="capitalize">{leave.type.replace('_', ' ')}</TableCell>
                      <TableCell>
                        {new Date(leave.start_date).toLocaleDateString()} - {new Date(leave.end_date).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{leave.days_requested} days</TableCell>
                      <TableCell>
                        <Badge 
                          variant={
                            leave.status === 'approved' ? 'default' : 
                            leave.status === 'rejected' ? 'destructive' : 
                            'secondary'
                          }
                        >
                          {leave.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EmployeeDashboard;
