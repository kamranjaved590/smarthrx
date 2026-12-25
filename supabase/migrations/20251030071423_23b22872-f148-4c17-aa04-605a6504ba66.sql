-- Allow all authenticated users to search/view companies for enrollment purposes
-- This is needed so users without a company can search and enroll
CREATE POLICY "Authenticated users can search all companies"
ON public.companies
FOR SELECT
TO authenticated
USING (true);

-- Clean up the duplicate roles and fix the user without company
-- Delete duplicate employee role for user f2b47eab-9d75-4e3d-995f-75e60f2c41ab
DELETE FROM public.user_roles 
WHERE user_id = 'f2b47eab-9d75-4e3d-995f-75e60f2c41ab' 
AND role = 'employee';
