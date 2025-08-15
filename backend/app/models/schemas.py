from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

# Base Models
class BaseResponse(BaseModel):
    success: bool = True
    message: str = "Operation completed successfully"
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

# Document Models
class DocumentInfo(BaseModel):
    document_id: str
    filename: str
    pages: int
    size: int
    uploaded_at: str
    chunks: List[Dict[str, Any]]
    summary: Optional[str] = None
    table_of_contents: Optional[List[Dict[str, Any]]] = None

class DocumentResponse(BaseModel):
    document_id: str
    filename: str
    pages: int
    size: int
    uploaded_at: str
    summary: Optional[str] = None
    table_of_contents: Optional[List[Dict[str, Any]]] = None

class UploadResponse(BaseResponse):
    document_id: str
    filename: str
    pages: int

class SummaryResponse(BaseModel):
    document_id: str
    summary: str
    table_of_contents: List[Dict[str, Any]]
    key_topics: List[str]
    total_pages: int

# Chat Models
class ChatMessage(BaseModel):
    role: str = Field(..., description="Role of the message sender (user/assistant)")
    content: str = Field(..., description="Content of the message")
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, description="User's question")
    document_ids: List[str] = Field(default_factory=list, description="List of document IDs to search in")
    chat_history: List[ChatMessage] = Field(default_factory=list, description="Previous chat messages")
    user_id: Optional[str] = Field(None, description="User identifier")

class ChatResponse(BaseModel):
    answer: str = Field(..., description="AI-generated answer")
    sources: List[Dict[str, Any]] = Field(default_factory=list, description="Source documents and pages")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence score of the answer")
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    processing_time: Optional[float] = Field(None, description="Time taken to process the request")

# Search History Models
class SearchHistoryItem(BaseModel):
    id: str
    question: str
    answer: str
    document_ids: List[str]
    timestamp: str
    starred: bool = False

class SearchHistoryResponse(BaseModel):
    history: List[SearchHistoryItem]
    total_count: int

# Error Models
class ErrorResponse(BaseModel):
    success: bool = False
    error: str
    error_code: Optional[str] = None
    details: Optional[Dict[str, Any]] = None
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())

# User Models
class UserProfile(BaseModel):
    user_id: str
    username: str
    email: Optional[str] = None
    created_at: str
    documents_count: int = 0
    total_chats: int = 0

# Analytics Models
class DocumentAnalytics(BaseModel):
    document_id: str
    filename: str
    views: int = 0
    searches: int = 0
    last_accessed: Optional[str] = None
    popular_queries: List[str] = Field(default_factory=list)

class SystemStats(BaseModel):
    total_documents: int
    total_embeddings: int
    total_users: int
    total_chats: int
    vector_db_type: str
    vector_db_stats: Dict[str, Any]

# File Upload Models
class FileUploadProgress(BaseModel):
    filename: str
    progress: float = Field(..., ge=0.0, le=100.0)
    status: str = Field(..., description="Upload status: uploading, processing, completed, failed")
    message: Optional[str] = None

# Vector Search Models
class VectorSearchRequest(BaseModel):
    query: str = Field(..., description="Search query")
    document_ids: Optional[List[str]] = Field(None, description="Limit search to specific documents")
    top_k: int = Field(default=5, ge=1, le=20, description="Number of results to return")
    similarity_threshold: float = Field(default=0.7, ge=0.0, le=1.0, description="Minimum similarity score")

class VectorSearchResult(BaseModel):
    document_id: str
    chunk_id: str
    content: str
    page_number: int
    similarity_score: float
    metadata: Dict[str, Any]

class VectorSearchResponse(BaseModel):
    results: List[VectorSearchResult]
    total_found: int
    query_time: float
    query: str

# Configuration Models
class ModelConfig(BaseModel):
    model_name: str = Field(..., description="Name of the language model")
    temperature: float = Field(..., ge=0.0, le=2.0, description="Model temperature")
    max_tokens: int = Field(..., ge=1, description="Maximum tokens for response")
    top_p: float = Field(default=1.0, ge=0.0, le=1.0, description="Top-p sampling parameter")

class EmbeddingConfig(BaseModel):
    model_name: str = Field(..., description="Name of the embedding model")
    chunk_size: int = Field(..., ge=100, description="Size of text chunks")
    chunk_overlap: int = Field(..., ge=0, description="Overlap between chunks")
    embedding_dimension: int = Field(..., description="Dimension of embeddings")

# Export Models
class ChatExportRequest(BaseModel):
    user_id: str
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    format: str = Field(default="json", description="Export format: json, csv, txt")

class ChatExportResponse(BaseModel):
    export_id: str
    download_url: str
    expires_at: str
    format: str
    record_count: int
