import { useState, useEffect } from 'react';
import { FileText, Download, Calendar, Users, DollarSign, Clock, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface ReportData {
  employees: any[];
  attendance: any[];
  leaves: any[];
  payroll: any[];
}

const Reports = () => {
  const [reportData, setReportData] = useState<ReportData>({
    employees: [],
    attendance: [],
    leaves: [],
    payroll: []
  });
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  });
  const { user } = useAuth();

  useEffect(() => {
    generateReports();
  }, [dateRange]);

  const generateReports = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.company_id) return;

      // Fetch employees
      const { data: employees } = await supabase
        .from('employees')
        .select(`
          *,
          profiles!inner(first_name, last_name, email)
        `)
        .eq('company_id', profile.company_id);

      // Fetch attendance data
      const { data: attendance } = await supabase
        .from('attendance_logs')
        .select(`
          *,
          employees!inner(
            employee_id,
            profiles!inner(first_name, last_name)
          )
        `)
        .eq('company_id', profile.company_id)
        .gte('timestamp', dateRange.startDate + 'T00:00:00')
        .lte('timestamp', dateRange.endDate + 'T23:59:59');

      // Fetch leave requests
      const { data: leaves } = await supabase
        .from('leave_requests')
        .select(`
          *,
          employees!inner(
            employee_id,
            profiles!inner(first_name, last_name)
          )
        `)
        .eq('company_id', profile.company_id)
        .gte('start_date', dateRange.startDate)
        .lte('end_date', dateRange.endDate);

      // Fetch payroll data
      const { data: payroll } = await supabase
        .from('payroll_records')
        .select(`
          *,
          employees!inner(
            employee_id,
            profiles!inner(first_name, last_name)
          )
        `)
        .eq('company_id', profile.company_id)
        .gte('pay_period_start', dateRange.startDate)
        .lte('pay_period_end', dateRange.endDate);

      setReportData({
        employees: employees || [],
        attendance: attendance || [],
        leaves: leaves || [],
        payroll: payroll || []
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = (data: any[], filename: string) => {
    if (data.length === 0) {
      toast({
        title: 'No Data',
        description: 'No data available to export.',
        variant: 'destructive',
      });
      return;
    }

    const headers = Object.keys(data[0]).join(',');
    const csvContent = [
      headers,
      ...data.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}_${dateRange.startDate}_to_${dateRange.endDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    toast({
      title: 'Success',
      description: 'Report exported successfully.',
    });
  };

  const getAttendanceSummary = () => {
    const totalDays = reportData.attendance.length;
    const uniqueEmployees = new Set(reportData.attendance.map(a => a.employee_id)).size;
    const avgAttendance = uniqueEmployees > 0 ? totalDays / uniqueEmployees : 0;
    
    return { totalDays, uniqueEmployees, avgAttendance: avgAttendance.toFixed(1) };
  };

  const getPayrollSummary = () => {
    const totalPayroll = reportData.payroll.reduce((sum, p) => sum + p.net_pay, 0);
    const avgSalary = reportData.payroll.length > 0 ? totalPayroll / reportData.payroll.length : 0;
    
    return { 
      totalPayroll: totalPayroll.toFixed(2), 
      avgSalary: avgSalary.toFixed(2),
      totalRecords: reportData.payroll.length 
    };
  };

  const attendanceSummary = getAttendanceSummary();
  const payrollSummary = getPayrollSummary();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground">
            Generate comprehensive reports for your HR operations.
          </p>
        </div>
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Filter className="h-5 w-5" />
            <span>Report Filters</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={dateRange.startDate}
                onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={dateRange.endDate}
                onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
              />
            </div>
            <Button onClick={generateReports} disabled={loading}>
              {loading ? 'Generating...' : 'Generate Reports'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-4 w-4 text-primary" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Total Employees</p>
                <p className="text-2xl font-bold">{reportData.employees.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Clock className="h-4 w-4 text-blue-500" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Avg Attendance</p>
                <p className="text-2xl font-bold">{attendanceSummary.avgAttendance}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-4 w-4 text-amber-500" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Leave Requests</p>
                <p className="text-2xl font-bold">{reportData.leaves.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <DollarSign className="h-4 w-4 text-accent" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Total Payroll</p>
                <p className="text-2xl font-bold">${payrollSummary.totalPayroll}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="employees" className="space-y-6">
        <TabsList>
          <TabsTrigger value="employees">Employees</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="leaves">Leave Requests</TabsTrigger>
          <TabsTrigger value="payroll">Payroll</TabsTrigger>
        </TabsList>

        <TabsContent value="employees">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Employee Report</CardTitle>
              <Button
                onClick={() => exportToCSV(reportData.employees, 'employees_report')}
                variant="outline"
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Position</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Hire Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.employees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>{employee.employee_id}</TableCell>
                      <TableCell>
                        {employee.profiles?.first_name} {employee.profiles?.last_name}
                      </TableCell>
                      <TableCell>{employee.position}</TableCell>
                      <TableCell className="capitalize">{employee.status}</TableCell>
                      <TableCell>{new Date(employee.hire_date).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Attendance Report</CardTitle>
              <Button
                onClick={() => exportToCSV(reportData.attendance, 'attendance_report')}
                variant="outline"
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Location</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.attendance.slice(0, 50).map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{new Date(record.timestamp).toLocaleDateString()}</TableCell>
                      <TableCell>
                        {record.employees?.profiles?.first_name} {record.employees?.profiles?.last_name}
                      </TableCell>
                      <TableCell className="capitalize">{record.type.replace('_', ' ')}</TableCell>
                      <TableCell>{new Date(record.timestamp).toLocaleTimeString()}</TableCell>
                      <TableCell>{record.location || 'N/A'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leaves">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Leave Requests Report</CardTitle>
              <Button
                onClick={() => exportToCSV(reportData.leaves, 'leaves_report')}
                variant="outline"
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.leaves.map((leave) => (
                    <TableRow key={leave.id}>
                      <TableCell>
                        {leave.employees?.profiles?.first_name} {leave.employees?.profiles?.last_name}
                      </TableCell>
                      <TableCell className="capitalize">{leave.type}</TableCell>
                      <TableCell>{new Date(leave.start_date).toLocaleDateString()}</TableCell>
                      <TableCell>{new Date(leave.end_date).toLocaleDateString()}</TableCell>
                      <TableCell>{leave.days_requested}</TableCell>
                      <TableCell className="capitalize">{leave.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payroll">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Payroll Report</CardTitle>
              <Button
                onClick={() => exportToCSV(reportData.payroll, 'payroll_report')}
                variant="outline"
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Basic Salary</TableHead>
                    <TableHead>Gross Pay</TableHead>
                    <TableHead>Net Pay</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportData.payroll.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        {record.employees?.profiles?.first_name} {record.employees?.profiles?.last_name}
                      </TableCell>
                      <TableCell>
                        {new Date(record.pay_period_start).toLocaleDateString()} - {new Date(record.pay_period_end).toLocaleDateString()}
                      </TableCell>
                      <TableCell>${record.basic_salary}</TableCell>
                      <TableCell>${record.gross_pay}</TableCell>
                      <TableCell>${record.net_pay}</TableCell>
                      <TableCell>{record.paid_at ? 'Paid' : 'Pending'}</TableCell>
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

export default Reports;