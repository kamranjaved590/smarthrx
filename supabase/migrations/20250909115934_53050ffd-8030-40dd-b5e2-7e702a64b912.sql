-- Create enum types for the EMS system
CREATE TYPE public.user_role AS enum ('super_admin', 'company_admin', 'hr_manager', 'employee');
CREATE TYPE public.employee_status AS enum ('active', 'inactive', 'terminated');
CREATE TYPE public.leave_status AS enum ('pending', 'approved', 'rejected');
CREATE TYPE public.leave_type AS enum ('annual', 'sick', 'maternity', 'paternity', 'emergency');
CREATE TYPE public.attendance_type AS enum ('check_in', 'check_out', 'break_start', 'break_end');
CREATE TYPE public.application_status AS enum ('applied', 'screening', 'interview', 'offered', 'hired', 'rejected');

-- Companies table for multi-tenancy
CREATE TABLE public.companies (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    address TEXT,
    subscription_plan TEXT DEFAULT 'basic',
    subscription_active BOOLEAN DEFAULT true,
    logo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- User profiles table
CREATE TABLE public.profiles (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
    company_id UUID REFERENCES public.companies ON DELETE CASCADE,
    email TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(user_id)
);

-- User roles table
CREATE TABLE public.user_roles (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
    company_id UUID REFERENCES public.companies ON DELETE CASCADE,
    role user_role NOT NULL DEFAULT 'employee',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(user_id, company_id)
);

-- Departments table
CREATE TABLE public.departments (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    manager_id UUID REFERENCES public.profiles ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Employees table
CREATE TABLE public.employees (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    employee_id TEXT NOT NULL,
    department_id UUID REFERENCES public.departments ON DELETE SET NULL,
    position TEXT NOT NULL,
    salary DECIMAL(12,2),
    hire_date DATE NOT NULL,
    contract_type TEXT DEFAULT 'full_time',
    status employee_status DEFAULT 'active',
    manager_id UUID REFERENCES public.employees ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(company_id, employee_id)
);

-- Attendance logs table
CREATE TABLE public.attendance_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_id UUID NOT NULL REFERENCES public.employees ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    type attendance_type NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    location TEXT,
    ip_address INET,
    notes TEXT,
    face_image_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Leave requests table
CREATE TABLE public.leave_requests (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_id UUID NOT NULL REFERENCES public.employees ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    type leave_type NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days_requested INTEGER NOT NULL,
    reason TEXT,
    status leave_status DEFAULT 'pending',
    approved_by UUID REFERENCES public.employees ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    comments TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Payroll records table
CREATE TABLE public.payroll_records (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_id UUID NOT NULL REFERENCES public.employees ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    pay_period_start DATE NOT NULL,
    pay_period_end DATE NOT NULL,
    basic_salary DECIMAL(12,2) NOT NULL,
    overtime_hours DECIMAL(5,2) DEFAULT 0,
    overtime_rate DECIMAL(8,2) DEFAULT 0,
    bonuses DECIMAL(10,2) DEFAULT 0,
    deductions DECIMAL(10,2) DEFAULT 0,
    gross_pay DECIMAL(12,2) NOT NULL,
    tax_deduction DECIMAL(10,2) DEFAULT 0,
    net_pay DECIMAL(12,2) NOT NULL,
    payslip_url TEXT,
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Job postings table
CREATE TABLE public.job_postings (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    title TEXT NOT NULL,
    department_id UUID REFERENCES public.departments ON DELETE SET NULL,
    description TEXT NOT NULL,
    requirements TEXT,
    salary_range TEXT,
    location TEXT,
    employment_type TEXT DEFAULT 'full_time',
    is_active BOOLEAN DEFAULT true,
    posted_by UUID NOT NULL REFERENCES public.employees ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Job applications table
CREATE TABLE public.job_applications (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    job_posting_id UUID NOT NULL REFERENCES public.job_postings ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.companies ON DELETE CASCADE,
    applicant_name TEXT NOT NULL,
    applicant_email TEXT NOT NULL,
    applicant_phone TEXT,
    resume_url TEXT,
    cover_letter TEXT,
    status application_status DEFAULT 'applied',
    ai_score INTEGER CHECK (ai_score >= 0 AND ai_score <= 100),
    notes TEXT,
    reviewed_by UUID REFERENCES public.employees ON DELETE SET NULL,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;

-- Create helper functions for RLS policies
CREATE OR REPLACE FUNCTION public.get_user_company_id(user_uuid UUID)
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM public.profiles WHERE user_id = user_uuid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid UUID)
RETURNS user_role AS $$
BEGIN
    RETURN (SELECT role FROM public.user_roles WHERE user_id = user_uuid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS Policies for companies table
CREATE POLICY "Users can view their own company" ON public.companies
    FOR SELECT USING (id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Company admins can update their company" ON public.companies
    FOR UPDATE USING (
        id = public.get_user_company_id(auth.uid()) AND 
        public.get_user_role(auth.uid()) IN ('company_admin', 'super_admin')
    );

-- RLS Policies for profiles table
CREATE POLICY "Users can view profiles in their company" ON public.profiles
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- RLS Policies for user_roles table
CREATE POLICY "Users can view roles in their company" ON public.user_roles
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Company admins can manage roles" ON public.user_roles
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('company_admin', 'super_admin')
    );

-- RLS Policies for departments table
CREATE POLICY "Users can view departments in their company" ON public.departments
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "HR managers can manage departments" ON public.departments
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- RLS Policies for employees table
CREATE POLICY "Users can view employees in their company" ON public.employees
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "HR managers can manage employees" ON public.employees
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- RLS Policies for attendance_logs table
CREATE POLICY "Users can view attendance in their company" ON public.attendance_logs
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Employees can insert their own attendance" ON public.attendance_logs
    FOR INSERT WITH CHECK (
        company_id = public.get_user_company_id(auth.uid()) AND
        employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    );

-- RLS Policies for leave_requests table
CREATE POLICY "Users can view leave requests in their company" ON public.leave_requests
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "Employees can manage their own leave requests" ON public.leave_requests
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    );

CREATE POLICY "HR managers can approve leave requests" ON public.leave_requests
    FOR UPDATE USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- RLS Policies for payroll_records table
CREATE POLICY "Users can view payroll in their company" ON public.payroll_records
    FOR SELECT USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        (public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin') OR
         employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid()))
    );

CREATE POLICY "HR managers can manage payroll" ON public.payroll_records
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- RLS Policies for job_postings table
CREATE POLICY "Users can view job postings in their company" ON public.job_postings
    FOR SELECT USING (company_id = public.get_user_company_id(auth.uid()));

CREATE POLICY "HR managers can manage job postings" ON public.job_postings
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- RLS Policies for job_applications table
CREATE POLICY "HR managers can view job applications" ON public.job_applications
    FOR SELECT USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

CREATE POLICY "HR managers can manage job applications" ON public.job_applications
    FOR ALL USING (
        company_id = public.get_user_company_id(auth.uid()) AND
        public.get_user_role(auth.uid()) IN ('hr_manager', 'company_admin', 'super_admin')
    );

-- Create triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_leave_requests_updated_at BEFORE UPDATE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_payroll_records_updated_at BEFORE UPDATE ON public.payroll_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_job_postings_updated_at BEFORE UPDATE ON public.job_postings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_job_applications_updated_at BEFORE UPDATE ON public.job_applications FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to automatically create profile when user signs up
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on user signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable realtime on critical tables
ALTER TABLE public.attendance_logs REPLICA IDENTITY FULL;
ALTER TABLE public.leave_requests REPLICA IDENTITY FULL;
ALTER TABLE public.job_applications REPLICA IDENTITY FULL;
ALTER TABLE public.payroll_records REPLICA IDENTITY FULL;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.leave_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.job_applications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payroll_records;