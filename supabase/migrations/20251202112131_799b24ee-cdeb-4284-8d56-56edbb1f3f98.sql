-- Add reference face image column to employees table for face verification
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS reference_face_url TEXT;

-- Add comment for documentation
COMMENT ON COLUMN public.employees.reference_face_url IS 'Base64 encoded reference face image for AI verification - first captured face becomes the reference';