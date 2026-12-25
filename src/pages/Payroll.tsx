import { useState, useEffect } from 'react';
import { Plus, Download, DollarSign, Calculator, FileText, TrendingUp, Calendar, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface PayrollRecord {
  id: string;
  pay_period_start: string;
  pay_period_end: string;
  basic_salary: number;
  overtime_hours: number;
  overtime_rate: number;
  bonuses: number;
  deductions: number;
  tax_deduction: number;
  gross_pay: number;
  net_pay: number;
  paid_at?: string;
  payslip_url?: string;
  created_at: string;
  employees: {
    employee_id: string;
    position: string;
    profiles: {
      first_name: string;
      last_name: string;
    };
  };
}

interface Employee {
  id: string;
  employee_id: string;
  salary: number;
  profiles: {
    first_name: string;
    last_name: string;
  };
}

const Payroll = () => {
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [userRole, setUserRole] = useState<string | null>(null);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    employee_id: '',
    pay_period_start: '',
    pay_period_end: '',
    basic_salary: '',
    overtime_hours: '0',
    overtime_rate: '0',
    bonuses: '0',
    deductions: '0',
    tax_rate: '20', // percentage
  });

  useEffect(() => {
    fetchUserRole();
  }, [user]);

  useEffect(() => {
    if (userRole !== null) {
      fetchPayrollRecords();
      if (userRole === 'hr_manager' || userRole === 'company_admin' || userRole === 'super_admin') {
        fetchEmployees();
      }
    }
  }, [selectedPeriod, selectedYear, userRole]);

  const fetchUserRole = async () => {
    if (!user) return;

    try {
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (roleError) throw roleError;
      setUserRole(roleData?.role || 'employee');

      // If employee, get their employee ID
      if (roleData?.role === 'employee') {
        const { data: employeeData, error: employeeError } = await supabase
          .from('employees')
          .select('id')
          .eq('user_id', user.id)
          .single();

        if (employeeError) throw employeeError;
        setCurrentEmployeeId(employeeData?.id);
      }
    } catch (error: any) {
      console.error('Error fetching user role:', error);
      setUserRole('employee');
    }
  };

  const fetchPayrollRecords = async () => {
    try {
      const startDate = `${selectedYear}-${selectedPeriod.toString().padStart(2, '0')}-01`;
      // Calculate the actual last day of the month
      const lastDayOfMonth = new Date(selectedYear, selectedPeriod, 0).getDate();
      const endDate = `${selectedYear}-${selectedPeriod.toString().padStart(2, '0')}-${lastDayOfMonth.toString().padStart(2, '0')}`;

      // Build query based on user role
      let query = supabase
        .from('payroll_records')
        .select('*')
        .gte('pay_period_start', startDate)
        .lte('pay_period_end', endDate);

      // If employee, only fetch their records
      if (userRole === 'employee' && currentEmployeeId) {
        query = query.eq('employee_id', currentEmployeeId);
      }

      const { data: payrollData, error: payrollError } = await query.order('created_at', { ascending: false });

      if (payrollError) throw payrollError;

      // Get all employees data
      const { data: employeesData, error: employeesError } = await supabase
        .from('employees')
        .select('id, employee_id, position, user_id');

      if (employeesError) throw employeesError;

      // Get all profiles data
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name');

      if (profilesError) throw profilesError;

      // Join the data manually
      const recordsWithEmployees = (payrollData || []).map(record => {
        const employee = employeesData?.find(emp => emp.id === record.employee_id);
        const profile = employee ? profilesData?.find(prof => prof.user_id === employee.user_id) : null;

        return {
          ...record,
          employees: {
            employee_id: employee?.employee_id || 'N/A',
            position: employee?.position || 'N/A',
            profiles: {
              first_name: profile?.first_name || 'Unknown',
              last_name: profile?.last_name || 'Employee'
            }
          }
        };
      });

      setPayrollRecords(recordsWithEmployees);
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

  const fetchEmployees = async () => {
    try {
      // Get employees data
      const { data: employeesData, error: employeesError } = await supabase
        .from('employees')
        .select('id, employee_id, salary, user_id')
        .eq('status', 'active')
        .order('employee_id');

      if (employeesError) throw employeesError;

      // Get all profiles data
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, first_name, last_name');

      if (profilesError) throw profilesError;

      // Join the data manually
      const employeesWithProfiles = (employeesData || []).map(employee => {
        const profile = profilesData?.find(prof => prof.user_id === employee.user_id);
        return {
          ...employee,
          profiles: {
            first_name: profile?.first_name || 'Unknown',
            last_name: profile?.last_name || 'Employee'
          }
        };
      });

      setEmployees(employeesWithProfiles);
    } catch (error: any) {
      console.error('Error fetching employees:', error);
    }
  };

  const calculatePayroll = () => {
    const basicSalary = parseFloat(formData.basic_salary) || 0;
    const overtimeHours = parseFloat(formData.overtime_hours) || 0;
    const overtimeRate = parseFloat(formData.overtime_rate) || 0;
    const bonuses = parseFloat(formData.bonuses) || 0;
    const deductions = parseFloat(formData.deductions) || 0;
    const taxRate = parseFloat(formData.tax_rate) || 0;

    const overtimePay = overtimeHours * overtimeRate;
    const grossPay = basicSalary + overtimePay + bonuses;
    const taxDeduction = (grossPay * taxRate) / 100;
    const netPay = grossPay - taxDeduction - deductions;

    return {
      grossPay: grossPay.toFixed(2),
      taxDeduction: taxDeduction.toFixed(2),
      netPay: netPay.toFixed(2),
    };
  };

  const handleEmployeeSelect = (employeeId: string) => {
    const employee = employees.find(emp => emp.id === employeeId);
    if (employee) {
      setFormData({
        ...formData,
        employee_id: employeeId,
        basic_salary: employee.salary?.toString() || '0',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      // Get user's company_id
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user.id)
        .single();

      if (profileError || !profile?.company_id) {
        toast({
          title: 'Error',
          description: 'Unable to find your company information.',
          variant: 'destructive',
        });
        return;
      }

      const calculations = calculatePayroll();

      const { data: newRecord, error } = await supabase
        .from('payroll_records')
        .insert({
          company_id: profile.company_id,
          employee_id: formData.employee_id,
          pay_period_start: formData.pay_period_start,
          pay_period_end: formData.pay_period_end,
          basic_salary: parseFloat(formData.basic_salary),
          overtime_hours: parseFloat(formData.overtime_hours),
          overtime_rate: parseFloat(formData.overtime_rate),
          bonuses: parseFloat(formData.bonuses),
          deductions: parseFloat(formData.deductions),
          tax_deduction: parseFloat(calculations.taxDeduction),
          gross_pay: parseFloat(calculations.grossPay),
          net_pay: parseFloat(calculations.netPay),
        })
        .select()
        .single();

      if (error) throw error;

      // Get employee details for notification
      const { data: employeeData, error: empError } = await supabase
        .from('employees')
        .select('user_id')
        .eq('id', formData.employee_id)
        .single();

      if (!empError && employeeData) {
        // Create notification for the employee
        await supabase
          .from('notifications')
          .insert({
            company_id: profile.company_id,
            user_id: employeeData.user_id,
            type: 'payroll',
            title: 'Payroll Processed',
            message: `Your payroll for ${new Date(formData.pay_period_start).toLocaleDateString()} - ${new Date(formData.pay_period_end).toLocaleDateString()} has been processed. Net pay: ${formatCurrency(parseFloat(calculations.netPay))}`,
            related_id: newRecord.id,
          });
      }

      toast({
        title: 'Success',
        description: 'Payroll record created and employee notified.',
      });

      setShowAddDialog(false);
      resetForm();
      fetchPayrollRecords();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleMarkAsPaid = async (recordId: string) => {
    try {
      // First get the record details
      const { data: record, error: recordError } = await supabase
        .from('payroll_records')
        .select('employee_id, net_pay, pay_period_start, pay_period_end, company_id')
        .eq('id', recordId)
        .single();

      if (recordError) throw recordError;

      // Update the record
      const { error } = await supabase
        .from('payroll_records')
        .update({ paid_at: new Date().toISOString() })
        .eq('id', recordId);

      if (error) throw error;

      // Get employee details for notification
      const { data: employeeData, error: empError } = await supabase
        .from('employees')
        .select('user_id')
        .eq('id', record.employee_id)
        .single();

      if (!empError && employeeData) {
        // Create notification for the employee
        await supabase
          .from('notifications')
          .insert({
            company_id: record.company_id,
            user_id: employeeData.user_id,
            type: 'payroll',
            title: 'Payroll Payment Received',
            message: `Your payroll payment of ${formatCurrency(record.net_pay)} for ${new Date(record.pay_period_start).toLocaleDateString()} - ${new Date(record.pay_period_end).toLocaleDateString()} has been marked as paid.`,
            related_id: recordId,
          });
      }

      toast({
        title: 'Success',
        description: 'Payroll marked as paid and employee notified.',
      });

      fetchPayrollRecords();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const resetForm = () => {
    setFormData({
      employee_id: '',
      pay_period_start: '',
      pay_period_end: '',
      basic_salary: '',
      overtime_hours: '0',
      overtime_rate: '0',
      bonuses: '0',
      deductions: '0',
      tax_rate: '20',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const getTotalPayroll = () => {
    return payrollRecords.reduce((total, record) => total + record.net_pay, 0);
  };

  const getPaidPayroll = () => {
    return payrollRecords
      .filter(record => record.paid_at)
      .reduce((total, record) => total + record.net_pay, 0);
  };

  const getPendingPayroll = () => {
    return payrollRecords
      .filter(record => !record.paid_at)
      .reduce((total, record) => total + record.net_pay, 0);
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  if (loading || userRole === null) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Employee View
  if (userRole === 'employee') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">My Payroll</h1>
            <p className="text-muted-foreground">
              View your salary history and payslips.
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedPeriod.toString()} onValueChange={(value) => setSelectedPeriod(parseInt(value))}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthNames.map((month, index) => (
                  <SelectItem key={index} value={(index + 1).toString()}>
                    {month}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2023, 2024, 2025].map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Employee Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-l-4 border-l-primary">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Total Earnings</p>
                  <p className="text-3xl font-bold mt-2">{formatCurrency(getTotalPayroll())}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {monthNames[selectedPeriod - 1]} {selectedYear}
                  </p>
                </div>
                <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                  <DollarSign className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-accent">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Paid Amount</p>
                  <p className="text-3xl font-bold mt-2">{formatCurrency(getPaidPayroll())}</p>
                  <p className="text-xs text-muted-foreground mt-1">Successfully processed</p>
                </div>
                <div className="h-12 w-12 bg-accent/10 rounded-full flex items-center justify-center">
                  <CreditCard className="h-6 w-6 text-accent" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-amber-500">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Pending</p>
                  <p className="text-3xl font-bold mt-2">{formatCurrency(getPendingPayroll())}</p>
                  <p className="text-xs text-muted-foreground mt-1">Awaiting processing</p>
                </div>
                <div className="h-12 w-12 bg-amber-500/10 rounded-full flex items-center justify-center">
                  <Calculator className="h-6 w-6 text-amber-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Payroll History - {monthNames[selectedPeriod - 1]} {selectedYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {payrollRecords.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No payroll records found for this period.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {payrollRecords.map((record) => (
                  <Card key={record.id} className="border-2">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="font-semibold text-lg">
                            Pay Period: {new Date(record.pay_period_start).toLocaleDateString()} - {new Date(record.pay_period_end).toLocaleDateString()}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            Processed on {new Date(record.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge className={record.paid_at ? 'bg-accent text-accent-foreground' : 'bg-amber-500 text-white'}>
                          {record.paid_at ? 'Paid' : 'Pending'}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                        <div className="bg-muted/50 p-3 rounded-lg">
                          <p className="text-xs text-muted-foreground mb-1">Basic Salary</p>
                          <p className="text-lg font-semibold">{formatCurrency(record.basic_salary)}</p>
                        </div>
                        {record.overtime_hours > 0 && (
                          <div className="bg-muted/50 p-3 rounded-lg">
                            <p className="text-xs text-muted-foreground mb-1">Overtime</p>
                            <p className="text-lg font-semibold">{record.overtime_hours}h @ {formatCurrency(record.overtime_rate)}</p>
                          </div>
                        )}
                        {record.bonuses > 0 && (
                          <div className="bg-muted/50 p-3 rounded-lg">
                            <p className="text-xs text-muted-foreground mb-1">Bonuses</p>
                            <p className="text-lg font-semibold">{formatCurrency(record.bonuses)}</p>
                          </div>
                        )}
                        <div className="bg-muted/50 p-3 rounded-lg">
                          <p className="text-xs text-muted-foreground mb-1">Total Deductions</p>
                          <p className="text-lg font-semibold text-destructive">-{formatCurrency(record.tax_deduction + record.deductions)}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t">
                        <div className="flex items-center gap-2">
                          <div className="text-sm text-muted-foreground">
                            <span className="block">Gross Pay: {formatCurrency(record.gross_pay)}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground mb-1">Net Pay</p>
                          <p className="text-2xl font-bold text-accent">{formatCurrency(record.net_pay)}</p>
                        </div>
                      </div>

                      {record.payslip_url && (
                        <div className="mt-4">
                          <Button variant="outline" className="w-full" asChild>
                            <a href={record.payslip_url} target="_blank" rel="noopener noreferrer">
                              <Download className="mr-2 h-4 w-4" />
                              Download Payslip
                            </a>
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Admin/HR View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Payroll Management</h1>
          <p className="text-muted-foreground">
            Manage employee payroll and salary calculations.
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <Select value={selectedPeriod.toString()} onValueChange={(value) => setSelectedPeriod(parseInt(value))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {monthNames.map((month, index) => (
                <SelectItem key={index} value={(index + 1).toString()}>
                  {month}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2023, 2024, 2025].map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button 
                className="bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90"
                onClick={resetForm}
              >
                <Plus className="mr-2 h-4 w-4" />
                Process Payroll
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Process Payroll</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="employee_id">Employee</Label>
                  <Select value={formData.employee_id} onValueChange={handleEmployeeSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          {employee.profiles.first_name} {employee.profiles.last_name} ({employee.employee_id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="pay_period_start">Pay Period Start</Label>
                    <Input
                      id="pay_period_start"
                      type="date"
                      value={formData.pay_period_start}
                      onChange={(e) => setFormData({ ...formData, pay_period_start: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="pay_period_end">Pay Period End</Label>
                    <Input
                      id="pay_period_end"
                      type="date"
                      value={formData.pay_period_end}
                      onChange={(e) => setFormData({ ...formData, pay_period_end: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="basic_salary">Basic Salary</Label>
                    <Input
                      id="basic_salary"
                      type="number"
                      step="0.01"
                      value={formData.basic_salary}
                      onChange={(e) => setFormData({ ...formData, basic_salary: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="tax_rate">Tax Rate (%)</Label>
                    <Input
                      id="tax_rate"
                      type="number"
                      step="0.01"
                      value={formData.tax_rate}
                      onChange={(e) => setFormData({ ...formData, tax_rate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="overtime_hours">Overtime Hours</Label>
                    <Input
                      id="overtime_hours"
                      type="number"
                      step="0.01"
                      value={formData.overtime_hours}
                      onChange={(e) => setFormData({ ...formData, overtime_hours: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="overtime_rate">Overtime Rate ($/hour)</Label>
                    <Input
                      id="overtime_rate"
                      type="number"
                      step="0.01"
                      value={formData.overtime_rate}
                      onChange={(e) => setFormData({ ...formData, overtime_rate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="bonuses">Bonuses</Label>
                    <Input
                      id="bonuses"
                      type="number"
                      step="0.01"
                      value={formData.bonuses}
                      onChange={(e) => setFormData({ ...formData, bonuses: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="deductions">Other Deductions</Label>
                    <Input
                      id="deductions"
                      type="number"
                      step="0.01"
                      value={formData.deductions}
                      onChange={(e) => setFormData({ ...formData, deductions: e.target.value })}
                    />
                  </div>
                </div>

                {formData.basic_salary && (
                  <div className="p-4 bg-muted rounded-lg space-y-2">
                    <h4 className="font-medium">Payroll Calculation</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Gross Pay:</span>
                        <p className="font-medium">${calculatePayroll().grossPay}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Tax Deduction:</span>
                        <p className="font-medium">${calculatePayroll().taxDeduction}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Net Pay:</span>
                        <p className="font-medium text-accent">${calculatePayroll().netPay}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setShowAddDialog(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Process Payroll</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <DollarSign className="h-4 w-4 text-primary" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Total Payroll</p>
                <p className="text-2xl font-bold">{formatCurrency(getTotalPayroll())}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <TrendingUp className="h-4 w-4 text-accent" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Paid</p>
                <p className="text-2xl font-bold">{formatCurrency(getPaidPayroll())}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calculator className="h-4 w-4 text-amber-500" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold">{formatCurrency(getPendingPayroll())}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <FileText className="h-4 w-4 text-blue-500" />
              <div className="ml-2">
                <p className="text-sm font-medium text-muted-foreground">Records</p>
                <p className="text-2xl font-bold">{payrollRecords.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            Payroll Records - {monthNames[selectedPeriod - 1]} {selectedYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead>Basic Salary</TableHead>
                  <TableHead>Overtime</TableHead>
                  <TableHead>Gross Pay</TableHead>
                  <TableHead>Deductions</TableHead>
                  <TableHead>Net Pay</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
              {payrollRecords.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="flex items-center space-x-3">
                    <Avatar>
                      <AvatarFallback>
                        {record.employees.profiles.first_name[0] + record.employees.profiles.last_name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium">
                        {record.employees.profiles.first_name} {record.employees.profiles.last_name}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {record.employees.employee_id}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div>{new Date(record.pay_period_start).toLocaleDateString()}</div>
                      <div className="text-muted-foreground">to</div>
                      <div>{new Date(record.pay_period_end).toLocaleDateString()}</div>
                    </div>
                  </TableCell>
                  <TableCell>{formatCurrency(record.basic_salary)}</TableCell>
                  <TableCell>
                    {record.overtime_hours > 0 ? (
                      <div className="text-sm">
                        <div>{record.overtime_hours}h</div>
                        <div className="text-muted-foreground">@{formatCurrency(record.overtime_rate)}</div>
                      </div>
                    ) : (
                      '-'
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{formatCurrency(record.gross_pay)}</TableCell>
                  <TableCell>{formatCurrency(record.tax_deduction + record.deductions)}</TableCell>
                  <TableCell className="font-bold text-accent">{formatCurrency(record.net_pay)}</TableCell>
                  <TableCell>
                    <Badge className={record.paid_at ? 'bg-accent text-accent-foreground' : 'bg-amber-500 text-white'}>
                      {record.paid_at ? 'Paid' : 'Pending'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      {!record.paid_at && (
                        <Button
                          size="sm"
                          onClick={() => handleMarkAsPaid(record.id)}
                          className="bg-accent hover:bg-accent/90"
                        >
                          Mark Paid
                        </Button>
                      )}
                      <Button size="sm" variant="outline">
                        <Download className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Payroll;