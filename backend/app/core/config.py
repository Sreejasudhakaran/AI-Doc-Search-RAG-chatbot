from pydantic_settings import BaseSettings
from typing import Optional
import os
from pathlib import Path

class Settings(BaseSettings):
    # API Configuration
    api_title: str = "AI Document Search RAG Chatbot"
    api_version: str = "1.0.0"
    debug: bool = False
    
    # Server Configuration
    host: str = "0.0.0.0"
    port: int = 8000
    
    # OpenAI Configuration
    openai_api_key: str
    openai_model: str = "gpt-4"
    openai_embedding_model: str = "text-embedding-ada-002"
    
    # Vector Database Configuration
    vector_db_type: str = "faiss"  # "pinecone" or "faiss"
    
    # Pinecone Configuration
    pinecone_api_key: Optional[str] = None
    pinecone_environment: Optional[str] = None
    pinecone_index_name: Optional[str] = "ai-doc-search"
    
    # FAISS Configuration
    faiss_index_path: str = "./faiss_index"
    
    # Document Processing
    chunk_size: int = 1000
    chunk_overlap: int = 200
    max_file_size: int = 50 * 1024 * 1024  # 50MB
    
    # Chat Configuration
    max_history_length: int = 10
    temperature: float = 0.7
    max_tokens: int = 1000
    
    # File Storage
    upload_dir: str = "./uploads"
    temp_dir: str = "./temp"
    
    # Security
    secret_key: str = "your-secret-key-here"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    
    class Config:
        # Look for .env file in the project root (3 levels up from this file)
        env_file = str(Path(__file__).parent.parent.parent.parent / ".env")
        case_sensitive = False

# Create settings instance
settings = Settings()

# Ensure required directories exist
os.makedirs(settings.upload_dir, exist_ok=True)
os.makedirs(settings.temp_dir, exist_ok=True)
os.makedirs(settings.faiss_index_path, exist_ok=True)
