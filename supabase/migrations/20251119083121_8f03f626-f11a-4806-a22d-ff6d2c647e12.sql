-- Fix the get_user_role function to handle multiple roles properly
CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid uuid)
 RETURNS user_role
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN (SELECT role FROM public.user_roles WHERE user_id = user_uuid LIMIT 1);
END;
$function$;