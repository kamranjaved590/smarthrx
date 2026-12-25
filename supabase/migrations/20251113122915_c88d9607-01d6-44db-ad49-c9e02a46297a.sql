-- Fix the get_user_company_id function to handle potential multiple rows
CREATE OR REPLACE FUNCTION public.get_user_company_id(user_uuid uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    RETURN (SELECT company_id FROM public.profiles WHERE user_id = user_uuid LIMIT 1);
END;
$$;