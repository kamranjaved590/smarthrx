import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Calendar, AlertCircle } from "lucide-react";
import { format } from "date-fns";

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due_date: string | null;
  created_at: string;
}

const EmployeeTasks = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [employeeId, setEmployeeId] = useState<string | null>(null);

  useEffect(() => {
    fetchEmployeeAndTasks();
  }, [user]);

  const fetchEmployeeAndTasks = async () => {
    if (!user) return;
    
    try {
      const { data: empData } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (empData) {
        setEmployeeId(empData.id);
        await fetchTasks(empData.id);
      }
    } catch (error) {
      console.error('Error fetching employee tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTasks = async (empId: string) => {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('assigned_to', empId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching tasks:', error);
      toast({
        title: "Error",
        description: "Failed to load tasks",
        variant: "destructive",
      });
    } else {
      setTasks(data || []);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      
      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus as 'todo' | 'in_progress' | 'done' | 'cancelled' })
        .eq('id', taskId);

      if (error) throw error;

      // Send notification to admins when task is completed
      if (newStatus === 'done' && task) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('company_id, first_name, last_name')
          .eq('user_id', user?.id)
          .maybeSingle();

        if (profile?.company_id) {
          await supabase
            .from('notifications' as any)
            .insert({
              company_id: profile.company_id,
              type: 'task_completed',
              title: 'Task Completed',
              message: `${profile.first_name} ${profile.last_name} has completed the task: "${task.title}"`,
              related_id: taskId,
            } as any);
        }
      }

      toast({
        title: "Success",
        description: newStatus === 'done' ? "Task completed! Admin has been notified." : "Task status updated",
      });

      if (employeeId) {
        fetchTasks(employeeId);
      }
    } catch (error: any) {
      console.error('Error updating task:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to update task status",
        variant: "destructive",
      });
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-red-500';
      case 'high': return 'bg-orange-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'done': return 'bg-green-600';
      case 'in_progress': return 'bg-blue-600';
      case 'todo': return 'bg-gray-600';
      case 'cancelled': return 'bg-red-600';
      default: return 'bg-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">My Tasks</h2>
        <Badge variant="outline" className="text-sm">
          {tasks.length} {tasks.length === 1 ? 'Task' : 'Tasks'}
        </Badge>
      </div>
      
      {tasks.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="rounded-full bg-muted p-4 mb-4">
              <AlertCircle className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No tasks yet</h3>
            <p className="text-sm text-muted-foreground">Tasks assigned to you will appear here</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tasks.map((task) => (
            <Card 
              key={task.id} 
              className="group hover:shadow-lg transition-all duration-300 border-l-4"
              style={{
                borderLeftColor: task.status === 'done' ? 'hsl(var(--primary))' : 
                                 task.status === 'in_progress' ? 'hsl(var(--accent))' : 
                                 'hsl(var(--border))'
              }}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base line-clamp-2 flex-1">{task.title}</CardTitle>
                  <Badge 
                    className={`${getPriorityColor(task.priority)} text-white text-xs shrink-0`}
                  >
                    {task.priority}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {task.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{task.description}</p>
                )}
                
                <div className="flex items-center gap-2">
                  <Badge 
                    variant="outline" 
                    className={`${getStatusColor(task.status)} text-white border-0 text-xs`}
                  >
                    {task.status.replace('_', ' ')}
                  </Badge>
                  {task.due_date && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
                      <Calendar className="h-3 w-3" />
                      {format(new Date(task.due_date), 'MMM dd')}
                    </div>
                  )}
                </div>
                
                <Select 
                  value={task.status} 
                  onValueChange={(value) => handleStatusChange(task.id, value)}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Update status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">📋 To Do</SelectItem>
                    <SelectItem value="in_progress">🔄 In Progress</SelectItem>
                    <SelectItem value="done">✅ Done</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default EmployeeTasks;
