-- Add branding fields for white label configuration
ALTER TABLE clubs
ADD COLUMN IF NOT EXISTS primary_color VARCHAR(7);

-- Ensure logo column exists
ALTER TABLE clubs
ADD COLUMN IF NOT EXISTS logo TEXT;
