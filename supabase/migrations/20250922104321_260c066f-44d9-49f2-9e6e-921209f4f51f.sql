-- Create a trigger to automatically create a company and employee record when a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user_with_company()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    new_company_id uuid;
    new_employee_id text;
BEGIN
    -- Check if this is a company admin signup (first user of a company)
    IF NEW.raw_user_meta_data->>'company_name' IS NOT NULL THEN
        -- Create new company
        INSERT INTO public.companies (name, email)
        VALUES (
            NEW.raw_user_meta_data->>'company_name',
            NEW.email
        )
        RETURNING id INTO new_company_id;
        
        -- Update the existing profile with company_id
        UPDATE public.profiles 
        SET company_id = new_company_id
        WHERE user_id = NEW.id;
        
        -- Create employee record for the company admin
        new_employee_id := 'EMP' || LPAD(EXTRACT(epoch FROM NOW())::text, 10, '0');
        INSERT INTO public.employees (
            user_id, 
            company_id, 
            employee_id, 
            position, 
            hire_date,
            status
        )
        VALUES (
            NEW.id,
            new_company_id,
            new_employee_id,
            COALESCE(NEW.raw_user_meta_data->>'position', 'Company Admin'),
            CURRENT_DATE,
            'active'
        );
        
        -- Assign company_admin role
        INSERT INTO public.user_roles (user_id, company_id, role)
        VALUES (NEW.id, new_company_id, 'company_admin');
        
    END IF;
    
    RETURN NEW;
END;
$$;

-- Create trigger for new company setup
CREATE OR REPLACE TRIGGER on_auth_user_company_setup
  AFTER UPDATE ON auth.users
  FOR EACH ROW 
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE PROCEDURE public.handle_new_user_with_company();

-- Function to create employee with user account
CREATE OR REPLACE FUNCTION public.create_employee_with_user(
    p_email text,
    p_first_name text,
    p_last_name text,
    p_phone text DEFAULT NULL,
    p_position text,
    p_department_id uuid DEFAULT NULL,
    p_salary numeric DEFAULT NULL,
    p_contract_type text DEFAULT 'full_time',
    p_company_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_user_id uuid;
    new_employee_id text;
    result json;
BEGIN
    -- Generate employee ID
    new_employee_id := 'EMP' || LPAD(EXTRACT(epoch FROM NOW())::text, 10, '0');
    
    -- Create user profile (this will be linked when user signs up)
    INSERT INTO public.profiles (
        email,
        first_name,
        last_name,
        phone,
        company_id,
        user_id
    )
    VALUES (
        p_email,
        p_first_name,
        p_last_name,
        p_phone,
        p_company_id,
        gen_random_uuid() -- Temporary ID until actual signup
    )
    RETURNING user_id INTO new_user_id;
    
    -- Create employee record
    INSERT INTO public.employees (
        user_id,
        company_id,
        employee_id,
        position,
        department_id,
        salary,
        contract_type,
        hire_date,
        status
    )
    VALUES (
        new_user_id,
        p_company_id,
        new_employee_id,
        p_position,
        p_department_id,
        p_salary,
        p_contract_type,
        CURRENT_DATE,
        'active'
    );
    
    -- Assign employee role
    INSERT INTO public.user_roles (user_id, company_id, role)
    VALUES (new_user_id, p_company_id, 'employee');
    
    result := json_build_object(
        'success', true,
        'employee_id', new_employee_id,
        'user_id', new_user_id,
        'message', 'Employee created successfully. They will receive an invitation email to complete their account setup.'
    );
    
    RETURN result;
END;
$$;