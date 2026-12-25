-- Fix RLS policies to allow signup for admins/HR with company creation

-- Allow the trigger function to insert companies
CREATE POLICY "Allow signup to create company"
ON public.companies
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Update the handle_new_user function to properly set search_path and bypass RLS
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    new_company_id uuid;
    company_name_value text;
BEGIN
    -- Get company name from metadata, default to 'My Company' if not provided
    company_name_value := COALESCE(NEW.raw_user_meta_data->>'company_name', 'My Company');
    
    -- Create company first if company_name is provided in metadata
    IF NEW.raw_user_meta_data->>'company_name' IS NOT NULL THEN
        -- Explicitly insert with full privileges
        INSERT INTO public.companies (name, email)
        VALUES (
            company_name_value,
            NEW.email
        )
        RETURNING id INTO new_company_id;
    END IF;
    
    -- Insert profile with company_id if company was created
    -- This bypasses RLS because of SECURITY DEFINER
    INSERT INTO public.profiles (
        user_id, 
        email, 
        first_name, 
        last_name, 
        phone,
        company_id
    )
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'phone', ''),
        new_company_id
    );
    
    -- Create user role as company admin if company was created
    IF new_company_id IS NOT NULL THEN
        INSERT INTO public.user_roles (user_id, company_id, role)
        VALUES (NEW.id, new_company_id, 'company_admin');
        
        -- Create employee record for the company admin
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
            'EMP' || LPAD(EXTRACT(epoch FROM NOW())::text, 10, '0'),
            COALESCE(NEW.raw_user_meta_data->>'position', 'Administrator'),
            CURRENT_DATE,
            'active'
        );
    ELSE
        -- For employees without company, just create a default role
        INSERT INTO public.user_roles (user_id, role)
        VALUES (NEW.id, 'employee');
    END IF;
    
    RETURN NEW;
END;
$function$;