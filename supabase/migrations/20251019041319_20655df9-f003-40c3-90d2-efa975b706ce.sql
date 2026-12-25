-- Robust company creation on signup (avoid duplicate email constraint)
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    new_company_id uuid;
    company_name_value text;
    company_email_value text;
BEGIN
    -- Normalize metadata
    company_name_value := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'company_name', '')), '');
    company_email_value := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'company_email', NEW.email)), '');

    -- If a company name is provided, create or reuse an existing company by unique email
    IF company_name_value IS NOT NULL THEN
        INSERT INTO public.companies (name, email)
        VALUES (company_name_value, company_email_value)
        ON CONFLICT (email) DO UPDATE
          SET name = EXCLUDED.name
        RETURNING id INTO new_company_id;

        -- Fallback (paranoia): fetch id if RETURNING didn't return (should not happen)
        IF new_company_id IS NULL THEN
            SELECT id INTO new_company_id FROM public.companies WHERE email = company_email_value LIMIT 1;
        END IF;
    END IF;

    -- Create profile linked to the (optional) company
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

    -- Assign role and create employee row
    IF new_company_id IS NOT NULL THEN
        INSERT INTO public.user_roles (user_id, company_id, role)
        VALUES (NEW.id, new_company_id, 'company_admin');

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
        INSERT INTO public.user_roles (user_id, role)
        VALUES (NEW.id, 'employee');
    END IF;

    RETURN NEW;
END;
$function$;