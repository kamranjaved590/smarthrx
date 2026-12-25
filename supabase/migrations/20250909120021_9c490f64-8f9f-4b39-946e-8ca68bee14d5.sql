-- Fix security issues from the linter

-- Update helper functions with proper search_path
CREATE OR REPLACE FUNCTION public.get_user_company_id(user_uuid UUID)
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM public.profiles WHERE user_id = user_uuid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid UUID)
RETURNS user_role AS $$
BEGIN
    RETURN (SELECT role FROM public.user_roles WHERE user_id = user_uuid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Fix the update trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Fix the user creation function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (user_id, email, first_name, last_name)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'last_name', '')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Drop and recreate all RLS policies to require authentication

-- Companies policies
DROP POLICY IF EXISTS "Users can view their own company" ON public.companies;
DROP POLICY IF EXISTS "Company admins can update their company" ON public.companies;

CREATE POLICY "Authenticated users can view their own company" ON public.companies
    FOR SELECT TO authenticated USING (id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Company admins can update their company" ON public.companies
    FOR UPDATE TO authenticated USING (
        id = public.get_user_company_id(auth.uid()) AND 
        public.get_user_role(auth.uid()) IN ('company_admin', 'super_admin')
    );

-- Profiles policies
DROP POLICY IF EXISTS "Users can view profiles in their company" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;

CREATE POLICY "Authenticated users can view profiles in their company" ON public.profiles
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Authenticated users can update their own profile" ON public.profiles
    FOR UPDATE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "Authenticated users can insert their own profile" ON public.profiles
    FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- User roles policies
DROP POLICY IF EXISTS "Users can view roles in their company" ON public.user_roles;
DROP POLICY IF EXISTS "Company admins can manage roles" ON public.user_roles;

CREATE POLICY "Authenticated users can view roles in their company" ON public.user_roles
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Company admins can manage roles" ON public.user_roles
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('company_admin', 'super_admin')
    );

-- Departments policies
DROP POLICY IF EXISTS "Users can view departments in their company" ON public.departments;
DROP POLICY IF EXISTS "HR managers can manage departments" ON public.departments;

CREATE POLICY "Authenticated users can view departments in their company" ON public.departments
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "HR managers can manage departments" ON public.departments
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- Employees policies
DROP POLICY IF EXISTS "Users can view employees in their company" ON public.employees;
DROP POLICY IF EXISTS "HR managers can manage employees" ON public.employees;

CREATE POLICY "Authenticated users can view employees in their company" ON public.employees
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "HR managers can manage employees" ON public.employees
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- Attendance logs policies
DROP POLICY IF EXISTS "Users can view attendance in their company" ON public.attendance_logs;
DROP POLICY IF EXISTS "Employees can insert their own attendance" ON public.attendance_logs;

CREATE POLICY "Authenticated users can view attendance in their company" ON public.attendance_logs
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Employees can insert their own attendance" ON public.attendance_logs
    FOR INSERT TO authenticated WITH CHECK (
        company_id = public.get_user_company_id(auth.uid()) AND
        employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    );

-- Leave requests policies
DROP POLICY IF EXISTS "Users can view leave requests in their company" ON public.leave_requests;
DROP POLICY IF EXISTS "Employees can manage their own leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "HR managers can approve leave requests" ON public.leave_requests;

CREATE POLICY "Authenticated users can view leave requests in their company" ON public.leave_requests
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Employees can manage their own leave requests" ON public.leave_requests
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    );

CREATE POLICY "HR managers can approve leave requests" ON public.leave_requests
    FOR UPDATE TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- Payroll records policies
DROP POLICY IF EXISTS "Users can view payroll in their company" ON public.payroll_records;
DROP POLICY IF EXISTS "HR managers can manage payroll" ON public.payroll_records;

CREATE POLICY "Authenticated users can view payroll in their company" ON public.payroll_records
    FOR SELECT TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        (public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin') OR
         employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid()))
    );

CREATE POLICY "HR managers can manage payroll" ON public.payroll_records
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- Job postings policies
DROP POLICY IF EXISTS "Users can view job postings in their company" ON public.job_postings;
DROP POLICY IF EXISTS "HR managers can manage job postings" ON public.job_postings;

CREATE POLICY "Authenticated users can view job postings in their company" ON public.job_postings
    FOR SELECT TO authenticated USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "HR managers can manage job postings" ON public.job_postings
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- Job applications policies
DROP POLICY IF EXISTS "HR managers can view job applications" ON public.job_applications;
DROP POLICY IF EXISTS "HR managers can manage job applications" ON public.job_applications;

CREATE POLICY "HR managers can view job applications" ON public.job_applications
    FOR SELECT TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

CREATE POLICY "HR managers can manage job applications" ON public.job_applications
    FOR ALL TO authenticated USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );