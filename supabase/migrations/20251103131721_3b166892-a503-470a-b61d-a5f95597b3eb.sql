-- Create a secure RPC to enroll the current user into a company in a single transaction
-- This avoids RLS race conditions across multiple tables

create or replace function public.enroll_in_company(p_company_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_company companies%rowtype;
  v_employee_id text;
  v_profile_id uuid;
  v_employee_row_id uuid;
  v_role text := 'employee';
  result json;
begin
  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  -- Ensure company exists
  select * into v_company from public.companies where id = p_company_id;
  if not found then
    raise exception 'Company not found';
  end if;

  -- Update/attach profile to company
  update public.profiles
     set company_id = p_company_id,
         updated_at = now()
   where user_id = v_user_id;

  if not found then
    -- Create a profile if somehow missing
    insert into public.profiles (user_id, email, first_name, last_name, company_id)
    values (v_user_id, (select email from auth.users where id = v_user_id), '', '', p_company_id)
    returning id into v_profile_id;
  end if;

  -- Create employee if not exists
  select id into v_employee_row_id from public.employees where user_id = v_user_id and company_id = p_company_id;
  if v_employee_row_id is null then
    v_employee_id := 'EMP' || lpad(extract(epoch from now())::text, 10, '0');
    insert into public.employees (
      user_id, company_id, employee_id, position, hire_date, status
    ) values (
      v_user_id, p_company_id, v_employee_id, 'Employee', current_date, 'active'
    );
  end if;

  -- Assign employee role if not exists
  insert into public.user_roles (user_id, company_id, role)
  select v_user_id, p_company_id, v_role
  where not exists (
    select 1 from public.user_roles ur
    where ur.user_id = v_user_id and ur.company_id = p_company_id and ur.role = v_role::user_role
  );

  result := json_build_object(
    'success', true,
    'message', 'Enrolled successfully',
    'company_id', p_company_id
  );
  return result;
end;
$$;

-- Allow authenticated users to call the function
grant execute on function public.enroll_in_company(uuid) to authenticated;
