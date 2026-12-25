-- Clean up duplicate/conflict triggers and functions
-- Remove the conflicting role-only function and its trigger
DROP TRIGGER IF EXISTS on_auth_user_role_assigned ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user_role();

-- Keep only the comprehensive handle_new_user() function which does everything atomically
-- (It already exists and is triggered by on_auth_user_created)
