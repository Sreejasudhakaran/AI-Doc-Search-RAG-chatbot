import asyncio
from typing import List, Dict, Any, Optional
import openai
from langchain.embeddings import OpenAIEmbeddings
from langchain.vectorstores import Pinecone, FAISS
from app.core.config import settings
from app.models.schemas import DocumentInfo
import numpy as np

class EmbeddingService:
    """Service for managing document embeddings"""
    
    def __init__(self):
        self.openai_client = None
        self.embeddings = None
        self.initialized = False
    
    async def initialize(self):
        """Initialize OpenAI client and embeddings"""
        try:
            if not settings.openai_api_key:
                raise ValueError("OpenAI API key is required")
            
            # Initialize OpenAI client
            openai.api_key = settings.openai_api_key
            self.openai_client = openai.OpenAI(api_key=settings.openai_api_key)
            
            # Initialize LangChain embeddings
            self.embeddings = OpenAIEmbeddings(
                openai_api_key=settings.openai_api_key,
                model=settings.openai_embedding_model
            )
            
            self.initialized = True
            print("✅ Embedding service initialized successfully")
            
        except Exception as e:
            print(f"❌ Failed to initialize embedding service: {e}")
            raise
    
    async def create_embeddings(self, document_info: DocumentInfo, vector_db) -> bool:
        """Create embeddings for document chunks and store in vector database"""
        try:
            if not self.initialized:
                await self.initialize()
            
            # Extract chunk content
            chunks = document_info.chunks
            chunk_texts = [chunk["content"] for chunk in chunks]
            
            # Create embeddings
            print(f"Creating embeddings for {len(chunks)} chunks...")
            embeddings = await self._create_embeddings_batch(chunk_texts)
            
            # Prepare metadata for vector DB
            metadata_list = []
            for i, chunk in enumerate(chunks):
                metadata = {
                    "document_id": chunk["document_id"],
                    "chunk_id": chunk["chunk_id"],
                    "chunk_index": chunk["chunk_index"],
                    "filename": document_info.filename,
                    "page_estimate": self._estimate_page_from_chunk_index(i, len(chunks), document_info.pages),
                    "chunk_length": chunk["length"],
                    "uploaded_at": document_info.uploaded_at
                }
                metadata_list.append(metadata)
            
            # Store in vector database
            success = await vector_db.add_embeddings(embeddings, metadata_list)
            
            if success:
                print(f"✅ Successfully stored {len(embeddings)} embeddings in vector database")
            else:
                print("❌ Failed to store embeddings in vector database")
            
            return success
            
        except Exception as e:
            print(f"❌ Error creating embeddings: {e}")
            return False
    
    async def _create_embeddings_batch(self, texts: List[str]) -> List[List[float]]:
        """Create embeddings for a batch of texts"""
        try:
            # Use LangChain embeddings
            embeddings = self.embeddings.embed_documents(texts)
            return embeddings
            
        except Exception as e:
            print(f"Error creating embeddings batch: {e}")
            # Fallback to OpenAI API directly
            return await self._create_embeddings_openai_direct(texts)
    
    async def _create_embeddings_openai_direct(self, texts: List[str]) -> List[List[float]]:
        """Create embeddings using OpenAI API directly (fallback)"""
        try:
            embeddings = []
            
            # Process in batches to avoid rate limits
            batch_size = 10
            for i in range(0, len(texts), batch_size):
                batch = texts[i:i + batch_size]
                
                response = self.openai_client.embeddings.create(
                    input=batch,
                    model=settings.openai_embedding_model
                )
                
                batch_embeddings = [data.embedding for data in response.data]
                embeddings.extend(batch_embeddings)
                
                # Small delay to avoid rate limits
                await asyncio.sleep(0.1)
            
            return embeddings
            
        except Exception as e:
            print(f"Error creating embeddings with OpenAI API: {e}")
            raise
    
    def _estimate_page_from_chunk_index(self, chunk_index: int, total_chunks: int, total_pages: int) -> int:
        """Estimate page number based on chunk index"""
        if total_chunks == 0:
            return 1
        
        # Linear interpolation
        page_estimate = int((chunk_index / total_chunks) * total_pages) + 1
        return max(1, min(page_estimate, total_pages))
    
    async def search_similar_chunks(
        self, 
        query: str, 
        document_ids: List[str], 
        vector_db,
        top_k: int = 5
    ) -> List[Dict[str, Any]]:
        """Search for similar document chunks"""
        try:
            if not self.initialized:
                await self.initialize()
            
            # Create query embedding
            query_embedding = await self._create_query_embedding(query)
            
            # Search vector database
            results = await vector_db.search_similar(query_embedding, top_k)
            
            # Filter by document IDs if specified
            if document_ids:
                results = [
                    result for result in results 
                    if result.get("metadata", {}).get("document_id") in document_ids
                ]
            
            # Format results
            formatted_results = []
            for result in results:
                formatted_result = {
                    "chunk_id": result.get("id"),
                    "content": result.get("metadata", {}).get("content", ""),
                    "document_id": result.get("metadata", {}).get("document_id"),
                    "filename": result.get("metadata", {}).get("filename"),
                    "page_estimate": result.get("metadata", {}).get("page_estimate", 1),
                    "similarity_score": result.get("score", 0.0),
                    "metadata": result.get("metadata", {})
                }
                formatted_results.append(formatted_result)
            
            # Sort by similarity score
            formatted_results.sort(key=lambda x: x["similarity_score"], reverse=True)
            
            return formatted_results
            
        except Exception as e:
            print(f"Error searching similar chunks: {e}")
            return []
    
    async def _create_query_embedding(self, query: str) -> List[float]:
        """Create embedding for a single query"""
        try:
            # Use LangChain embeddings
            embedding = self.embeddings.embed_query(query)
            return embedding
            
        except Exception as e:
            print(f"Error creating query embedding: {e}")
            # Fallback to OpenAI API
            response = self.openai_client.embeddings.create(
                input=query,
                model=settings.openai_embedding_model
            )
            return response.data[0].embedding
    
    async def delete_document_embeddings(self, document_id: str, vector_db) -> bool:
        """Delete all embeddings for a specific document"""
        try:
            success = await vector_db.delete_document(document_id)
            
            if success:
                print(f"✅ Successfully deleted embeddings for document {document_id}")
            else:
                print(f"❌ Failed to delete embeddings for document {document_id}")
            
            return success
            
        except Exception as e:
            print(f"❌ Error deleting document embeddings: {e}")
            return False
    
    async def get_embedding_stats(self, vector_db) -> Dict[str, Any]:
        """Get statistics about stored embeddings"""
        try:
            stats = await vector_db.get_stats()
            return {
                "total_embeddings": stats.get("total_vector_count", 0),
                "embedding_dimension": stats.get("dimension", 1536),
                "vector_db_type": stats.get("index_type", "Unknown"),
                "index_name": stats.get("index_name", "Unknown")
            }
        except Exception as e:
            print(f"Error getting embedding stats: {e}")
            return {
                "total_embeddings": 0,
                "embedding_dimension": 1536,
                "vector_db_type": "Unknown",
                "index_name": "Unknown"
            }
    
    async def update_embeddings(self, document_id: str, new_chunks: List[Dict[str, Any]], vector_db) -> bool:
        """Update embeddings for a document (delete old, add new)"""
        try:
            # Delete old embeddings
            await self.delete_document_embeddings(document_id, vector_db)
            
            # Create new document info
            document_info = DocumentInfo(
                document_id=document_id,
                filename="updated_document.pdf",
                pages=1,
                size=0,
                uploaded_at="",
                chunks=new_chunks
            )
            
            # Create new embeddings
            success = await self.create_embeddings(document_info, vector_db)
            
            return success
            
        except Exception as e:
            print(f"Error updating embeddings: {e}")
            return False
