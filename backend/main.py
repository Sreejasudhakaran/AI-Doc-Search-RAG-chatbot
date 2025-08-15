from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import os
import asyncio
from typing import List, Optional
import json
from datetime import datetime
import uuid

from app.core.config import settings
from app.core.database import get_vector_db
from app.services.pdf_service import PDFService
from app.services.chat_service import ChatService
from app.services.embedding_service import EmbeddingService
from app.models.schemas import (
    ChatRequest, 
    ChatResponse, 
    DocumentResponse, 
    UploadResponse,
    SummaryResponse,
    SearchHistoryResponse
)
from app.utils.file_utils import save_uploaded_file, cleanup_temp_files

app = FastAPI(
    title="AI Document Search RAG Chatbot",
    description="AI-powered PDF document search and chat system using RAG",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
pdf_service = PDFService()
chat_service = ChatService()
embedding_service = EmbeddingService()

@app.on_event("startup")
async def startup_event():
    """Initialize services on startup"""
    await embedding_service.initialize()
    print("🚀 AI Document Search RAG Chatbot started successfully!")

@app.get("/")
async def root():
    """Health check endpoint"""
    return {
        "message": "AI Document Search RAG Chatbot API",
        "status": "running",
        "timestamp": datetime.utcnow().isoformat()
    }

@app.post("/upload", response_model=UploadResponse)
async def upload_pdf(
    file: UploadFile = File(...),
    user_id: Optional[str] = Form(None)
):
    """Upload and process PDF document"""
    try:
        if not file.filename.lower().endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Only PDF files are allowed")
        
        # Generate unique document ID
        document_id = str(uuid.uuid4())
        
        # Save uploaded file
        file_path = await save_uploaded_file(file, document_id)
        
        # Process PDF
        document_info = await pdf_service.process_pdf(file_path, document_id)
        
        # Create embeddings and store in vector DB
        vector_db = get_vector_db()
        await embedding_service.create_embeddings(document_info, vector_db)
        
        # Cleanup temporary files
        await cleanup_temp_files(file_path)
        
        return UploadResponse(
            success=True,
            document_id=document_id,
            filename=file.filename,
            pages=document_info.pages,
            message="PDF uploaded and processed successfully"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@app.post("/chat", response_model=ChatResponse)
async def chat_with_document(
    request: ChatRequest
):
    """Chat with uploaded documents using RAG"""
    try:
        # Get relevant document chunks
        vector_db = get_vector_db()
        relevant_chunks = await embedding_service.search_similar_chunks(
            request.question, 
            request.document_ids, 
            vector_db
        )
        
        # Generate response using RAG
        response = await chat_service.generate_response(
            request.question,
            relevant_chunks,
            request.chat_history
        )
        
        return ChatResponse(
            answer=response["answer"],
            sources=response["sources"],
            confidence=response["confidence"],
            timestamp=datetime.utcnow().isoformat()
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

@app.get("/documents", response_model=List[DocumentResponse])
async def get_documents(user_id: Optional[str] = None):
    """Get list of uploaded documents"""
    try:
        documents = await pdf_service.get_documents(user_id)
        return documents
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch documents: {str(e)}")

@app.get("/documents/{document_id}/summary", response_model=SummaryResponse)
async def get_document_summary(document_id: str):
    """Get document summary and table of contents"""
    try:
        summary = await pdf_service.get_document_summary(document_id)
        return summary
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get summary: {str(e)}")

@app.get("/search-history", response_model=List[SearchHistoryResponse])
async def get_search_history(user_id: str):
    """Get user's search history"""
    try:
        history = await chat_service.get_search_history(user_id)
        return history
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch history: {str(e)}")

@app.delete("/documents/{document_id}")
async def delete_document(document_id: str):
    """Delete a document and its embeddings"""
    try:
        # Delete from vector DB
        vector_db = get_vector_db()
        await embedding_service.delete_document_embeddings(document_id, vector_db)
        
        # Delete from storage
        await pdf_service.delete_document(document_id)
        
        return {"message": "Document deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
