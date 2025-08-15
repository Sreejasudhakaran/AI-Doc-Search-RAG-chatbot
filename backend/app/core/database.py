from typing import Union, List, Dict, Any
import os
import pickle
import numpy as np
from app.core.config import settings

try:
    import pinecone
    PINECONE_AVAILABLE = True
except ImportError:
    PINECONE_AVAILABLE = False

try:
    import faiss
    FAISS_AVAILABLE = True
except ImportError:
    FAISS_AVAILABLE = False

class VectorDatabase:
    """Abstract base class for vector database operations"""
    
    async def add_embeddings(self, embeddings: List[List[float]], metadata: List[Dict[str, Any]]) -> bool:
        """Add embeddings to the database"""
        raise NotImplementedError
    
    async def search_similar(self, query_embedding: List[float], top_k: int = 5) -> List[Dict[str, Any]]:
        """Search for similar embeddings"""
        raise NotImplementedError
    
    async def delete_document(self, document_id: str) -> bool:
        """Delete document embeddings"""
        raise NotImplementedError
    
    async def get_stats(self) -> Dict[str, Any]:
        """Get database statistics"""
        raise NotImplementedError

class PineconeDB(VectorDatabase):
    """Pinecone vector database implementation"""
    
    def __init__(self):
        if not PINECONE_AVAILABLE:
            raise ImportError("Pinecone is not available. Install with: pip install pinecone")
        
        if not settings.pinecone_api_key:
            raise ValueError("Pinecone API key is required")
        
        # Initialize Pinecone with new API
        self.pc = pinecone.Pinecone(api_key=settings.pinecone_api_key)
        
        self.index_name = settings.pinecone_index_name
        self._ensure_index_exists()
    
    def _ensure_index_exists(self):
        """Ensure Pinecone index exists, create if not"""
        if self.index_name not in [index.name for index in self.pc.list_indexes()]:
            self.pc.create_index(
                name=self.index_name,
                dimension=1536,  # OpenAI ada-002 embedding dimension
                metric="cosine"
            )
        
        self.index = self.pc.Index(self.index_name)
    
    async def add_embeddings(self, embeddings: List[List[float]], metadata: List[Dict[str, Any]]) -> bool:
        """Add embeddings to Pinecone"""
        try:
            # Prepare vectors for Pinecone
            vectors = []
            for i, (embedding, meta) in enumerate(zip(embeddings, metadata)):
                vector_id = f"{meta['document_id']}_{i}"
                vectors.append((vector_id, embedding, meta))
            
            # Upsert vectors
            self.index.upsert(vectors=vectors)
            return True
        except Exception as e:
            print(f"Error adding embeddings to Pinecone: {e}")
            return False
    
    async def search_similar(self, query_embedding: List[float], top_k: int = 5) -> List[Dict[str, Any]]:
        """Search for similar embeddings in Pinecone"""
        try:
            results = self.index.query(
                vector=query_embedding,
                top_k=top_k,
                include_metadata=True
            )
            
            return [
                {
                    "id": match.id,
                    "score": match.score,
                    "metadata": match.metadata
                }
                for match in results.matches
            ]
        except Exception as e:
            print(f"Error searching Pinecone: {e}")
            return []
    
    async def delete_document(self, document_id: str) -> bool:
        """Delete document embeddings from Pinecone"""
        try:
            # Get all vectors for the document
            results = self.index.query(
                vector=[0] * 1536,  # Dummy vector
                top_k=1000,
                include_metadata=True,
                filter={"document_id": document_id}
            )
            
            # Delete all vectors for the document
            vector_ids = [match.id for match in results.matches]
            if vector_ids:
                self.index.delete(ids=vector_ids)
            
            return True
        except Exception as e:
            print(f"Error deleting document from Pinecone: {e}")
            return False
    
    async def get_stats(self) -> Dict[str, Any]:
        """Get Pinecone index statistics"""
        try:
            stats = self.index.describe_index_stats()
            return {
                "total_vector_count": stats.total_vector_count,
                "dimension": stats.dimension,
                "index_name": self.index_name
            }
        except Exception as e:
            print(f"Error getting Pinecone stats: {e}")
            return {}

class FAISSDB(VectorDatabase):
    """FAISS vector database implementation"""
    
    def __init__(self):
        if not FAISS_AVAILABLE:
            raise ImportError("FAISS is not available. Install with: pip install faiss-cpu")
        
        self.index_path = settings.faiss_index_path
        self.index_file = os.path.join(self.index_path, "faiss_index.pkl")
        self.metadata_file = os.path.join(self.index_path, "metadata.pkl")
        
        self._load_or_create_index()
    
    def _load_or_create_index(self):
        """Load existing FAISS index or create new one"""
        if os.path.exists(self.index_file) and os.path.exists(self.metadata_file):
            with open(self.index_file, 'rb') as f:
                self.index = pickle.load(f)
            with open(self.metadata_file, 'rb') as f:
                self.metadata = pickle.load(f)
        else:
            # Create new index
            self.index = faiss.IndexFlatIP(1536)  # Inner product for cosine similarity
            self.metadata = []
    
    def _save_index(self):
        """Save FAISS index and metadata"""
        os.makedirs(self.index_path, exist_ok=True)
        with open(self.index_file, 'wb') as f:
            pickle.dump(self.index, f)
        with open(self.metadata_file, 'wb') as f:
            pickle.dump(self.metadata, f)
    
    async def add_embeddings(self, embeddings: List[List[float]], metadata: List[Dict[str, Any]]) -> bool:
        """Add embeddings to FAISS"""
        try:
            # Convert to numpy array
            embeddings_array = np.array(embeddings, dtype=np.float32)
            
            # Add to index
            self.index.add(embeddings_array)
            
            # Store metadata
            self.metadata.extend(metadata)
            
            # Save index
            self._save_index()
            
            return True
        except Exception as e:
            print(f"Error adding embeddings to FAISS: {e}")
            return False
    
    async def search_similar(self, query_embedding: List[float], top_k: int = 5) -> List[Dict[str, Any]]:
        """Search for similar embeddings in FAISS"""
        try:
            # Convert query to numpy array
            query_array = np.array([query_embedding], dtype=np.float32)
            
            # Search
            scores, indices = self.index.search(query_array, top_k)
            
            results = []
            for i, (score, idx) in enumerate(zip(scores[0], indices[0])):
                if idx < len(self.metadata):
                    results.append({
                        "id": str(idx),
                        "score": float(score),
                        "metadata": self.metadata[idx]
                    })
            
            return results
        except Exception as e:
            print(f"Error searching FAISS: {e}")
            return []
    
    async def delete_document(self, document_id: str) -> bool:
        """Delete document embeddings from FAISS"""
        try:
            # Find indices to remove
            indices_to_remove = []
            for i, meta in enumerate(self.metadata):
                if meta.get("document_id") == document_id:
                    indices_to_remove.append(i)
            
            if indices_to_remove:
                # Remove from metadata (reverse order to maintain indices)
                for idx in reversed(sorted(indices_to_remove)):
                    del self.metadata[idx]
                
                # Rebuild index without deleted vectors
                self.index = faiss.IndexFlatIP(1536)
                if self.metadata:
                    # Re-add remaining embeddings
                    remaining_embeddings = []
                    for meta in self.metadata:
                        if "embedding" in meta:
                            remaining_embeddings.append(meta["embedding"])
                    
                    if remaining_embeddings:
                        embeddings_array = np.array(remaining_embeddings, dtype=np.float32)
                        self.index.add(embeddings_array)
                
                # Save updated index
                self._save_index()
            
            return True
        except Exception as e:
            print(f"Error deleting document from FAISS: {e}")
            return False
    
    async def get_stats(self) -> Dict[str, Any]:
        """Get FAISS index statistics"""
        try:
            return {
                "total_vector_count": self.index.ntotal,
                "dimension": self.index.d,
                "index_type": "FAISS"
            }
        except Exception as e:
            print(f"Error getting FAISS stats: {e}")
            return {}

def get_vector_db() -> VectorDatabase:
    """Get vector database instance based on configuration"""
    if settings.vector_db_type.lower() == "pinecone":
        if not settings.pinecone_api_key:
            raise ValueError("Pinecone API key is required for Pinecone vector database")
        return PineconeDB()
    elif settings.vector_db_type.lower() == "faiss":
        return FAISSDB()
    else:
        raise ValueError(f"Unsupported vector database type: {settings.vector_db_type}")
