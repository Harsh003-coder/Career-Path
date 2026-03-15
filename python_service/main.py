from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os
from supabase import create_client, Client
from sentence_transformers import SentenceTransformer
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(".env")

app = FastAPI()

# Add CORS so React can hit it
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


url: str = os.getenv("VITE_SUPABASE_URL")
key: str = os.getenv("VITE_SUPABASE_ANON_KEY")
supabase: Client = create_client(url, key)

print("Loading sentence-transformers model for API...")
model = SentenceTransformer('all-MiniLM-L6-v2')

class RecommendationRequest(BaseModel):
    query: str
    match_threshold: float = 0.4 # Minimum cosine similarity
    match_count: int = 8

@app.post("/recommend")
async def get_recommendations(req: RecommendationRequest):
    try:
        # Generate embedding for the user's input string (e.g., 'Grade: A. Courses: Finance Analyst, Math')
        query_embedding = model.encode(req.query).tolist()

        # Hit the Supabase RPC endpoint for cosine similarity matching
        response = supabase.rpc(
            'match_careers', 
            {
                'query_embedding': query_embedding,
                'match_threshold': req.match_threshold,
                'match_count': req.match_count
            }
        ).execute()

        return {"matches": response.data}
    
    except Exception as e:
        print(f"Error executing recommendation: {e}")
        raise HTTPException(status_code=500, detail=str(e))
