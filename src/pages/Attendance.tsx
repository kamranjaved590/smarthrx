import { useState, useEffect } from 'react';
import { Clock, Calendar, MapPin, Camera, Check, X } from 'lucide-react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface AttendanceRecord {
  id: string;
  timestamp: string;
  type: 'check_in' | 'check_out' | 'break_start' | 'break_end';
  location?: string;
  ip_address?: unknown;
  notes?: string;
  face_image_url?: string;
  employees: {
    employee_id: string;
    profiles: {
      first_name: string;
      last_name: string;
    };
  };
}

interface AttendanceSummary {
  employee_id: string;
  employee_name: string;
  check_in?: string;
  check_out?: string;
  break_duration: number;
  total_hours: number;
  status: 'present' | 'absent' | 'late' | 'on_break';
}

const Attendance = () => {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [todaysSummary, setTodaysSummary] = useState<AttendanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [checkInData, setCheckInData] = useState({
    location: '',
    notes: '',
  });
  const { user } = useAuth();

  useEffect(() => {
    fetchAttendanceData();
  }, [selectedDate]);

  const fetchAttendanceData = async () => {
    try {
      // First get user's company info
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('user_id', user?.id)
        .single();

      if (!userProfile?.company_id) return;

      const { data, error } = await supabase
        .from('attendance_logs')
        .select(`
          id,
          timestamp,
          type,
          location,
          ip_address,
          notes,
          face_image_url,
          employee_id
        `)
        .eq('company_id', userProfile.company_id)
        .gte('timestamp', selectedDate + 'T00:00:00')
        .lt('timestamp', selectedDate + 'T23:59:59')
        .order('timestamp', { ascending: false });

      if (error) throw error;

      // Get employee and profile data separately to avoid relationship issues
      const enrichedRecords = await Promise.all(
        (data || []).map(async (record) => {
          const { data: employee } = await supabase
            .from('employees')
            .select('user_id, employee_id')
            .eq('id', record.employee_id)
            .single();

          if (employee) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('first_name, last_name')
              .eq('user_id', employee.user_id)
              .single();

            return {
              ...record,
              employees: {
                employee_id: employee.employee_id,
                profiles: {
                  first_name: profile?.first_name || 'Unknown',
                  last_name: profile?.last_name || 'User'
                }
              }
            };
          }

          return {
            ...record,
            employees: {
              employee_id: 'Unknown',
              profiles: {
                first_name: 'Unknown',
                last_name: 'User'
              }
            }
          };
        })
      );

      setAttendanceRecords(enrichedRecords);
      processTodaysSummary(enrichedRecords);
    } catch (error: any) {
      console.error('Error fetching attendance data:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch attendance data. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const processTodaysSummary = (records: AttendanceRecord[]) => {
    const employeeMap = new Map<string, AttendanceSummary>();

    records.forEach(record => {
      const employeeId = record.employees.employee_id;
      const employeeName = `${record.employees.profiles.first_name} ${record.employees.profiles.last_name}`;
      
      if (!employeeMap.has(employeeId)) {
        employeeMap.set(employeeId, {
          employee_id: employeeId,
          employee_name: employeeName,
          break_duration: 0,
          total_hours: 0,
          status: 'absent',
        });
      }

      const summary = employeeMap.get(employeeId)!;
      
      switch (record.type) {
        case 'check_in':
          summary.check_in = record.timestamp;
          summary.status = 'present';
          break;
        case 'check_out':
          summary.check_out = record.timestamp;
          break;
        case 'break_start':
          summary.status = 'on_break';
          break;
        case 'break_end':
          summary.status = 'present';
          break;
      }
    });

    // Calculate total hours for each employee
    employeeMap.forEach(summary => {
      if (summary.check_in && summary.check_out) {
        const checkIn = new Date(summary.check_in);
        const checkOut = new Date(summary.check_out);
        summary.total_hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
      }
      
      // Check if late (after 9 AM)
      if (summary.check_in) {
        const checkInTime = new Date(summary.check_in);
        const nineAM = new Date(checkInTime);
        nineAM.setHours(9, 0, 0, 0);
        
        if (checkInTime > nineAM && summary.status === 'present') {
          summary.status = 'late';
        }
      }
    });

    setTodaysSummary(Array.from(employeeMap.values()));
  };

  const handleCheckIn = async () => {
    if (!user) return;

    try {
      // Get user's profile and employee data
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

      const { data: employee, error: employeeError } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (employeeError || !employee?.id) {
        toast({
          title: 'Error',
          description: 'Unable to find your employee record.',
          variant: 'destructive',
        });
        return;
      }

      // Get user's current position
      const position = await getCurrentPosition();
      
      const { error } = await supabase
        .from('attendance_logs')
        .insert({
          type: 'check_in',
          company_id: profile.company_id,
          employee_id: employee.id,
          location: checkInData.location || `${position.coords.latitude}, ${position.coords.longitude}`,
          notes: checkInData.notes,
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Checked in successfully!',
      });

      setCheckInData({ location: '', notes: '' });
      fetchAttendanceData();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleCheckOut = async () => {
    if (!user) return;

    try {
      // Get user's profile and employee data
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

      const { data: employee, error: employeeError } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (employeeError || !employee?.id) {
        toast({
          title: 'Error',
          description: 'Unable to find your employee record.',
          variant: 'destructive',
        });
        return;
      }

      const position = await getCurrentPosition();
      
      const { error } = await supabase
        .from('attendance_logs')
        .insert({
          type: 'check_out',
          company_id: profile.company_id,
          employee_id: employee.id,
          location: `${position.coords.latitude}, ${position.coords.longitude}`,
          notes: 'Automatic check out',
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Checked out successfully!',
      });

      fetchAttendanceData();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const getCurrentPosition = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0,
      });
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present':
        return 'bg-accent text-accent-foreground';
      case 'absent':
        return 'bg-destructive text-destructive-foreground';
      case 'late':
        return 'bg-amber-500 text-white';
      case 'on_break':
        return 'bg-blue-500 text-white';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'check_in':
        return <Check className="h-4 w-4 text-accent" />;
      case 'check_out':
        return <X className="h-4 w-4 text-destructive" />;
      case 'break_start':
        return <Clock className="h-4 w-4 text-amber-500" />;
      case 'break_end':
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <Clock className="h-4 w-4" />;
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
          <h1 className="text-3xl font-bold tracking-tight">Attendance Management</h1>
          <p className="text-muted-foreground">
            Track employee attendance and work hours.
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-auto"
          />
        </div>
      </div>

      <Tabs defaultValue="summary" className="space-y-6">
        <TabsList>
          <TabsTrigger value="summary">Today's Summary</TabsTrigger>
          <TabsTrigger value="records">Attendance Records</TabsTrigger>
          <TabsTrigger value="checkin">Check In/Out</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <Card>
            <CardHeader>
              <CardTitle>Attendance Summary - {new Date(selectedDate).toLocaleDateString()}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Total Hours</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {todaysSummary.map((summary) => (
                    <TableRow key={summary.employee_id}>
                      <TableCell className="flex items-center space-x-3">
                        <Avatar>
                          <AvatarFallback>
                            {summary.employee_name.split(' ').map(n => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{summary.employee_name}</div>
                          <div className="text-sm text-muted-foreground">{summary.employee_id}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {summary.check_in ? new Date(summary.check_in).toLocaleTimeString() : '-'}
                      </TableCell>
                      <TableCell>
                        {summary.check_out ? new Date(summary.check_out).toLocaleTimeString() : '-'}
                      </TableCell>
                      <TableCell>
                        {summary.total_hours > 0 ? `${summary.total_hours.toFixed(1)}h` : '-'}
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(summary.status)}>
                          {summary.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="records">
          <Card>
            <CardHeader>
              <CardTitle>Attendance Records</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceRecords.map((record) => (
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
                        <div className="flex items-center space-x-2">
                          {getTypeIcon(record.type)}
                          <span className="capitalize">{record.type.replace('_', ' ')}</span>
                        </div>
                      </TableCell>
                      <TableCell>{new Date(record.timestamp).toLocaleString()}</TableCell>
                      <TableCell>
                        {record.location && (
                          <div className="flex items-center space-x-1">
                            <MapPin className="h-3 w-3" />
                            <span className="text-sm">{record.location}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{record.notes || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="checkin">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Clock className="h-5 w-5" />
                  <span>Check In</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="location">Location (Optional)</Label>
                  <Input
                    id="location"
                    placeholder="Office, Home, Client site..."
                    value={checkInData.location}
                    onChange={(e) => setCheckInData({ ...checkInData, location: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="notes">Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Any additional notes..."
                    value={checkInData.notes}
                    onChange={(e) => setCheckInData({ ...checkInData, notes: e.target.value })}
                  />
                </div>
                <Button onClick={handleCheckIn} className="w-full">
                  <Check className="mr-2 h-4 w-4" />
                  Check In
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <X className="h-5 w-5" />
                  <span>Check Out</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Click the button below to check out. Your location will be automatically recorded.
                </p>
                <Button onClick={handleCheckOut} variant="outline" className="w-full">
                  <X className="mr-2 h-4 w-4" />
                  Check Out
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Attendance;