-- Function to create employee with user account (fixed parameter defaults)
CREATE OR REPLACE FUNCTION public.create_employee_with_user(
    p_email text,
    p_first_name text,
    p_last_name text,
    p_position text,
    p_company_id uuid,
    p_phone text DEFAULT NULL,
    p_department_id uuid DEFAULT NULL,
    p_salary numeric DEFAULT NULL,
    p_contract_type text DEFAULT 'full_time'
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