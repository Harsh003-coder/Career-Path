-- SQL Schema for storing Signup & Login Information
-- You can run this file in your Supabase SQL Editor or any PostgreSQL database.

-- Create the user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, -- Note: In a production app, use Supabase Auth instead of storing raw passwords
    name TEXT NOT NULL,
    education TEXT,
    skills TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Insert some dummy accounts so you can test login immediately
INSERT INTO user_profiles (email, password, name, education, skills) 
VALUES 
('test@example.com', '123456', 'Test User', 'B.Tech CS', 'React, Node, Python'),
('admin@careerpath.com', 'admin123', 'Admin', 'MBA', 'Management, Agility')
ON CONFLICT (email) DO NOTHING;

-- Enable Row Level Security (optional but recommended in Supabase)
-- ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Allow public read and insert for demo" ON user_profiles FOR ALL USING (true) WITH CHECK (true);
