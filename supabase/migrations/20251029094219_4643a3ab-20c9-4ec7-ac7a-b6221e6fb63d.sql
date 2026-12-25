-- Create function to automatically assign user role on signup
create or replace function public.handle_new_user_role()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  new_company_id uuid;
  assigned_role user_role;
begin
  -- Check if user is creating a new company (company_name exists in metadata)
  if new.raw_user_meta_data->>'company_name' is not null then
    -- This is a company admin creating a new company
    assigned_role := 'company_admin';
    
    -- Get the company_id from profiles table
    select company_id into new_company_id
    from public.profiles
    where user_id = new.id;
    
  else
    -- This is an employee joining an existing company
    assigned_role := 'employee';
    
    -- Get the company_id from profiles table
    select company_id into new_company_id
    from public.profiles
    where user_id = new.id;
  end if;
  
  -- Insert role into user_roles table
  insert into public.user_roles (user_id, role, company_id)
  values (new.id, assigned_role, new_company_id);
  
  return new;
end;
$$;

-- Create trigger to automatically assign role after profile is created
-- This trigger runs AFTER the profile trigger, ensuring company_id is set
create trigger on_auth_user_role_assigned
  after insert on auth.users
  for each row execute procedure public.handle_new_user_role();