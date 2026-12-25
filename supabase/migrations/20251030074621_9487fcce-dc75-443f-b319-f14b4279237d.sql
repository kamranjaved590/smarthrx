-- Allow self-enrollment by permitting authenticated users to create their own employee record
-- and to assign themselves the 'employee' role for the company set on their profile.

-- Employees: allow INSERT when the row belongs to the current user and their company
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'employees' AND policyname = 'Employees can self-enroll'
  ) THEN
    EXECUTE 'DROP POLICY "Employees can self-enroll" ON public.employees';
  END IF;
END $$;

CREATE POLICY "Employees can self-enroll"
ON public.employees
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND company_id = get_user_company_id(auth.uid())
);

-- user_roles: allow INSERT of 'employee' role for the current user in their company
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_roles' AND policyname = 'Users can assign themselves employee role'
  ) THEN
    EXECUTE 'DROP POLICY "Users can assign themselves employee role" ON public.user_roles';
  END IF;
END $$;

CREATE POLICY "Users can assign themselves employee role"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND company_id = get_user_company_id(auth.uid())
  AND role = 'employee'
);
