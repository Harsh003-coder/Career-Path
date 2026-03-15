import os
from supabase import create_client, Client
from sentence_transformers import SentenceTransformer
from dotenv import load_dotenv

load_dotenv(".env")

url: str = os.getenv("VITE_SUPABASE_URL")
key: str = os.getenv("VITE_SUPABASE_ANON_KEY")
supabase: Client = create_client(url, key)

print("Loading sentence-transformers model...")
model = SentenceTransformer('all-MiniLM-L6-v2')

trendingCareers = [
    { 'title': 'AI/ML Engineer', 'desc': 'Build intelligent systems and model deep learning algorithms.', 'category': 'Engineering', 'skills': ['Deep Learning', 'TensorFlow', 'Python'] },
    { 'title': 'Full Stack Developer', 'desc': 'End-to-end web & application development.', 'category': 'Engineering', 'skills': ['React', 'Node.js', 'Databases'] },
    { 'title': 'Cloud Architect', 'desc': 'Design scalable server infrastructures on AWS/Azure.', 'category': 'Infrastructure', 'skills': ['AWS', 'Azure', 'System Design'] },
    { 'title': 'Data Scientist', 'desc': 'Analyze complex datasets to drive business decisions.', 'category': 'Data', 'skills': ['Python', 'Statistics', 'Machine Learning'] },
    { 'title': 'Cybersecurity Analyst', 'desc': 'Protect networks and data from cyber threats.', 'category': 'Security', 'skills': ['Networks', 'Pen testing', 'Ethical Hacking'] },
    { 'title': 'Product Manager', 'desc': 'Drive product vision, strategy, and execution.', 'category': 'Management', 'skills': ['Agile', 'Strategy', 'Communication'] },
    { 'title': 'DevOps Engineer', 'desc': 'Streamline development and operations pipelines.', 'category': 'Infrastructure', 'skills': ['CI/CD', 'Docker', 'Kubernetes'] },
    { 'title': 'UI/UX Designer', 'desc': 'Create beautiful, user-centric interfaces and experiences.', 'category': 'Design', 'skills': ['Figma', 'User Research', 'Wireframing'] },
    { 'title': 'Frontend Web Developer', 'desc': 'Focus on UI/UX with HTML, CSS, React, and Vue.', 'category': 'Engineering', 'skills': ['React & Vue', 'CSS/Tailwind', 'Web Accessibility'] },
    { 'title': 'Backend Node.js Developer', 'desc': 'Build scalable APIs and server-side logic.', 'category': 'Engineering', 'skills': ['Node & Express', 'REST/GraphQL', 'Database Design'] },
    { 'title': 'Graphics Designer', 'desc': 'Visual storytelling through digital illustrations.', 'category': 'Design', 'skills': ['Adobe Suite', 'Typography', 'Visual Communication'] },
    { 'title': 'Financial Analyst', 'desc': 'Analyze financial data to guide business decisions.', 'category': 'Finance', 'skills': ['Financial Modeling', 'Data Analysis', 'Risk Management'] },
    { 'title': 'Investment Banker', 'desc': 'Help companies raise capital and manage acquisitions.', 'category': 'Finance', 'skills': ['Capital Markets', 'M&A Strategies', 'Valuation'] },
    { 'title': 'Digital Marketing Specialist', 'desc': 'Drive online brand awareness and customer acquisition.', 'category': 'Marketing', 'skills': ['SEO & SEM', 'Content Strategy', 'Analytics (GA4)'] },
    { 'title': 'HR Manager', 'desc': 'Manage recruitment, relations, and company culture.', 'category': 'HR', 'skills': ['Talent Sourcing', 'Employee Relations', 'Org Psychology'] },
    { 'title': 'Mechanical Design Engineer', 'desc': 'Design and analyze mechanical systems.', 'category': 'Engineering', 'skills': ['AutoCAD/SolidWorks', 'Thermodynamics', 'Material Science'] },
    { 'title': 'Electrical Engineer', 'desc': 'Work on electrical systems, circuitry, and power.', 'category': 'Engineering', 'skills': ['Circuit Design', 'Power Systems', 'Control Systems'] },
    { 'title': 'Civil Engineer', 'desc': 'Design, build, and supervise infrastructure projects.', 'category': 'Engineering', 'skills': ['Structural Analysis', 'Project Management', 'CAD Tools'] },
    { 'title': 'Clinical Researcher', 'desc': 'Conduct studies to improve healthcare solutions.', 'category': 'Healthcare', 'skills': ['Trial Protocols', 'Data Management', 'Regulatory Affairs'] },
    { 'title': 'Blockchain Developer', 'desc': 'Build decentralized applications and smart contracts.', 'category': 'Engineering', 'skills': ['Smart Contracts', 'Solidity/Rust', 'Web3 Architecture'] },
    { 'title': 'Game Developer', 'desc': 'Create interactive and immersive gaming experiences.', 'category': 'Engineering', 'skills': ['Unity/Unreal', 'C# / C++', '3D Math & Physics'] },
    { 'title': 'Content Strategist', 'desc': 'Plan, create, and manage engaging content.', 'category': 'Communications', 'skills': ['Copywriting', 'SEO Principles', 'Brand Voice'] }
]

def seed_database():
    print("Generating embeddings and uploading to Supabase...")
    for career in trendingCareers:
        # Create a rich text representation of the career block to embed
        # This allows matching conceptually (e.g. accounting matching finance)
        text_to_embed = f"Title: {career['title']}. Description: {career['desc']}. Skills: {', '.join(career['skills'])}. Category: {career['category']}"
        embedding = model.encode(text_to_embed).tolist()

        try:
            data, count = supabase.table('careers').insert({
                "title": career['title'],
                "description": career['desc'],
                "category": career['category'],
                "skills": career['skills'],
                "embedding": embedding
            }).execute()
            print(f"Inserted: {career['title']}")
        except Exception as e:
            print(f"Failed to insert {career['title']}: {e}")

    print("Seeding complete.")

if __name__ == "__main__":
    seed_database()
