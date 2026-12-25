-- Create enums for task status and priority
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_status') THEN
    CREATE TYPE public.task_status AS ENUM ('todo', 'in_progress', 'done', 'cancelled');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_priority') THEN
    CREATE TYPE public.task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
  END IF;
END $$;

-- Create tasks table
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  assigned_to UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  assigned_by UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status public.task_status NOT NULL DEFAULT 'todo',
  priority public.task_priority NOT NULL DEFAULT 'medium',
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- Allow admins/managers to manage all tasks in their company
CREATE POLICY "Admins can manage tasks"
ON public.tasks
AS PERMISSIVE
FOR ALL
TO authenticated
USING (
  company_id = get_user_company_id(auth.uid())
  AND get_user_role(auth.uid()) = ANY (ARRAY['hr_manager'::user_role, 'company_admin'::user_role, 'super_admin'::user_role])
)
WITH CHECK (
  company_id = get_user_company_id(auth.uid())
  AND get_user_role(auth.uid()) = ANY (ARRAY['hr_manager'::user_role, 'company_admin'::user_role, 'super_admin'::user_role])
);

-- Allow employees to view tasks assigned to them
CREATE POLICY "Employees can view their tasks"
ON public.tasks
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
  company_id = get_user_company_id(auth.uid())
  AND assigned_to IN (
    SELECT e.id FROM public.employees e WHERE e.user_id = auth.uid()
  )
);

-- Allow employees to update only their tasks (status-only enforced by trigger below)
CREATE POLICY "Employees can update their tasks"
ON public.tasks
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (
  company_id = get_user_company_id(auth.uid())
  AND assigned_to IN (
    SELECT e.id FROM public.employees e WHERE e.user_id = auth.uid()
  )
)
WITH CHECK (
  company_id = get_user_company_id(auth.uid())
  AND assigned_to IN (
    SELECT e.id FROM public.employees e WHERE e.user_id = auth.uid()
  )
);

-- Security trigger to limit non-admin updates to status only
CREATE OR REPLACE FUNCTION public.enforce_task_update_security()
RETURNS TRIGGER AS $$
DECLARE
  is_admin BOOLEAN;
BEGIN
  is_admin := get_user_role(auth.uid()) = ANY (ARRAY['hr_manager'::user_role, 'company_admin'::user_role, 'super_admin'::user_role]);

  IF NOT is_admin THEN
    -- Assignees can only change status; everything else must remain the same
    IF NEW.assigned_to <> OLD.assigned_to
       OR NEW.company_id <> OLD.company_id
       OR NEW.title <> OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.priority <> OLD.priority
       OR NEW.due_date IS DISTINCT FROM OLD.due_date THEN
      RAISE EXCEPTION 'Only task status can be updated by the assignee';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Triggers
DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
BEFORE UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_tasks_update_security ON public.tasks;
CREATE TRIGGER trg_tasks_update_security
BEFORE UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.enforce_task_update_security();