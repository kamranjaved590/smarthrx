-- First, let's create some sample departments for each company
INSERT INTO departments (company_id, name, description) 
SELECT 
    c.id as company_id,
    'Engineering',
    'Software development and technical roles'
FROM companies c
ON CONFLICT DO NOTHING;

INSERT INTO departments (company_id, name, description)
SELECT 
    c.id as company_id,
    'Human Resources',
    'HR and people management roles'
FROM companies c
ON CONFLICT DO NOTHING;

INSERT INTO departments (company_id, name, description)
SELECT 
    c.id as company_id,
    'Marketing',
    'Marketing and sales roles'
FROM companies c
ON CONFLICT DO NOTHING;

INSERT INTO departments (company_id, name, description)
SELECT 
    c.id as company_id,
    'Finance',
    'Finance and accounting roles'
FROM companies c
ON CONFLICT DO NOTHING;

-- Fix the foreign key constraint on posted_by to reference profiles.user_id instead of auth.users
-- First, drop the existing constraint if it exists
DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'job_postings_posted_by_fkey' 
        AND table_name = 'job_postings'
    ) THEN
        ALTER TABLE job_postings DROP CONSTRAINT job_postings_posted_by_fkey;
    END IF;
END $$;

-- Add the correct foreign key constraint
ALTER TABLE job_postings 
ADD CONSTRAINT job_postings_posted_by_fkey 
FOREIGN KEY (posted_by) REFERENCES profiles(user_id);