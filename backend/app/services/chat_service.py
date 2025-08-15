import asyncio
from typing import List, Dict, Any, Optional
import openai
from langchain.chat_models import ChatOpenAI
from langchain.schema import HumanMessage, SystemMessage
from langchain.prompts import ChatPromptTemplate
from app.core.config import settings
from app.models.schemas import ChatMessage, SearchHistoryItem
import time
import json

class ChatService:
    """Service for RAG-based chat interactions"""
    
    def __init__(self):
        self.openai_client = None
        self.chat_model = None
        self.initialized = False
        self.chat_history = {}  # user_id -> chat history
    
    async def initialize(self):
        """Initialize OpenAI client and chat model"""
        try:
            if not settings.openai_api_key:
                raise ValueError("OpenAI API key is required")
            
            # Initialize OpenAI client
            self.openai_client = openai.OpenAI(api_key=settings.openai_api_key)
            
            # Initialize LangChain chat model
            self.chat_model = ChatOpenAI(
                openai_api_key=settings.openai_api_key,
                model_name=settings.openai_model,
                temperature=settings.temperature,
                max_tokens=settings.max_tokens
            )
            
            self.initialized = True
            print("✅ Chat service initialized successfully")
            
        except Exception as e:
            print(f"❌ Failed to initialize chat service: {e}")
            raise
    
    async def generate_response(
        self, 
        question: str, 
        relevant_chunks: List[Dict[str, Any]], 
        chat_history: List[ChatMessage] = None
    ) -> Dict[str, Any]:
        """Generate RAG-based response using relevant document chunks"""
        try:
            if not self.initialized:
                await self.initialize()
            
            start_time = time.time()
            
            # Prepare context from relevant chunks
            context = self._prepare_context(relevant_chunks)
            
            # Create system prompt
            system_prompt = self._create_system_prompt(context)
            
            # Prepare conversation history
            messages = self._prepare_messages(system_prompt, question, chat_history)
            
            # Generate response
            response = await self._generate_chat_response(messages)
            
            # Calculate processing time
            processing_time = time.time() - start_time
            
            # Extract sources
            sources = self._extract_sources(relevant_chunks)
            
            # Calculate confidence score
            confidence = self._calculate_confidence(relevant_chunks, response)
            
            return {
                "answer": response,
                "sources": sources,
                "confidence": confidence,
                "processing_time": processing_time
            }
            
        except Exception as e:
            print(f"❌ Error generating response: {e}")
            return {
                "answer": f"I apologize, but I encountered an error while processing your question: {str(e)}",
                "sources": [],
                "confidence": 0.0,
                "processing_time": 0.0
            }
    
    def _prepare_context(self, relevant_chunks: List[Dict[str, Any]]) -> str:
        """Prepare context string from relevant document chunks"""
        if not relevant_chunks:
            return "No relevant document content found."
        
        context_parts = []
        for chunk in relevant_chunks:
            filename = chunk.get("filename", "Unknown document")
            page = chunk.get("page_estimate", 1)
            content = chunk.get("content", "")
            score = chunk.get("similarity_score", 0.0)
            
            context_part = f"Document: {filename} (Page ~{page}, Relevance: {score:.2f})\nContent: {content}\n"
            context_parts.append(context_part)
        
        return "\n".join(context_parts)
    
    def _create_system_prompt(self, context: str) -> str:
        """Create system prompt for the chat model"""
        return f"""You are an AI assistant that helps users understand documents through intelligent conversation. You have access to the following relevant document content:

{context}

Instructions:
1. Answer questions based ONLY on the provided document content
2. If the information is not in the documents, say so clearly
3. Cite specific documents and approximate page numbers when possible
4. Provide clear, helpful, and accurate responses
5. If asked for a summary, focus on the key points from the relevant content
6. Be conversational but professional
7. If the question is unclear, ask for clarification

Remember: You can only answer based on the document content provided above."""
    
    def _prepare_messages(
        self, 
        system_prompt: str, 
        question: str, 
        chat_history: List[ChatMessage] = None
    ) -> List[Dict[str, str]]:
        """Prepare messages for the chat model"""
        messages = [{"role": "system", "content": system_prompt}]
        
        # Add chat history if provided
        if chat_history:
            for msg in chat_history[-settings.max_history_length:]:  # Limit history length
                messages.append({
                    "role": msg.role,
                    "content": msg.content
                })
        
        # Add current question
        messages.append({"role": "user", "content": question})
        
        return messages
    
    async def _generate_chat_response(self, messages: List[Dict[str, str]]) -> str:
        """Generate response using OpenAI chat completion"""
        try:
            # Use LangChain chat model
            langchain_messages = []
            for msg in messages:
                if msg["role"] == "system":
                    langchain_messages.append(SystemMessage(content=msg["content"]))
                elif msg["role"] == "user":
                    langchain_messages.append(HumanMessage(content=msg["content"]))
                # Note: We don't include assistant messages in the prompt for RAG
            
            response = await self.chat_model.agenerate([langchain_messages])
            return response.generations[0][0].text.strip()
            
        except Exception as e:
            print(f"Error with LangChain chat model: {e}")
            # Fallback to OpenAI API directly
            return await self._generate_openai_response_direct(messages)
    
    async def _generate_openai_response_direct(self, messages: List[Dict[str, str]]) -> str:
        """Generate response using OpenAI API directly (fallback)"""
        try:
            response = self.openai_client.chat.completions.create(
                model=settings.openai_model,
                messages=messages,
                temperature=settings.temperature,
                max_tokens=settings.max_tokens
            )
            
            return response.choices[0].message.content.strip()
            
        except Exception as e:
            print(f"Error with OpenAI API: {e}")
            raise
    
    def _extract_sources(self, relevant_chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Extract source information from relevant chunks"""
        sources = []
        seen_docs = set()
        
        for chunk in relevant_chunks:
            doc_id = chunk.get("document_id")
            if doc_id not in seen_docs:
                source = {
                    "document_id": doc_id,
                    "filename": chunk.get("filename", "Unknown"),
                    "page_estimate": chunk.get("page_estimate", 1),
                    "relevance_score": chunk.get("similarity_score", 0.0)
                }
                sources.append(source)
                seen_docs.add(doc_id)
        
        # Sort by relevance score
        sources.sort(key=lambda x: x["relevance_score"], reverse=True)
        return sources
    
    def _calculate_confidence(self, relevant_chunks: List[Dict[str, Any]], response: str) -> float:
        """Calculate confidence score based on relevance and response quality"""
        if not relevant_chunks:
            return 0.0
        
        # Base confidence on average relevance score
        avg_relevance = sum(chunk.get("similarity_score", 0.0) for chunk in relevant_chunks) / len(relevant_chunks)
        
        # Adjust based on number of relevant chunks
        chunk_count_factor = min(len(relevant_chunks) / 3, 1.0)  # Normalize to 0-1
        
        # Adjust based on response length (longer responses might be more confident)
        response_length_factor = min(len(response) / 200, 1.0)  # Normalize to 0-1
        
        # Calculate final confidence
        confidence = (avg_relevance * 0.6 + chunk_count_factor * 0.3 + response_length_factor * 0.1)
        
        return max(0.0, min(1.0, confidence))  # Ensure 0-1 range
    
    async def get_search_history(self, user_id: str) -> List[SearchHistoryItem]:
        """Get user's search history"""
        try:
            # This would typically query a database
            # For now, return mock data
            return [
                SearchHistoryItem(
                    id="1",
                    question="What is the main topic?",
                    answer="The main topic is AI and machine learning...",
                    document_ids=["doc1"],
                    timestamp="2024-01-01T10:00:00Z",
                    starred=True
                )
            ]
        except Exception as e:
            print(f"Error getting search history: {e}")
            return []
    
    async def save_chat_interaction(
        self, 
        user_id: str, 
        question: str, 
        answer: str, 
        document_ids: List[str]
    ) -> bool:
        """Save chat interaction to history"""
        try:
            if user_id not in self.chat_history:
                self.chat_history[user_id] = []
            
            # Add to memory (in production, this would go to a database)
            chat_item = {
                "question": question,
                "answer": answer,
                "document_ids": document_ids,
                "timestamp": time.time()
            }
            
            self.chat_history[user_id].append(chat_item)
            
            # Keep only recent history
            if len(self.chat_history[user_id]) > 50:
                self.chat_history[user_id] = self.chat_history[user_id][-50:]
            
            return True
            
        except Exception as e:
            print(f"Error saving chat interaction: {e}")
            return False
    
    async def export_chat_history(self, user_id: str, format: str = "json") -> str:
        """Export user's chat history"""
        try:
            if user_id not in self.chat_history:
                return ""
            
            history = self.chat_history[user_id]
            
            if format.lower() == "json":
                return json.dumps(history, indent=2)
            elif format.lower() == "txt":
                lines = []
                for item in history:
                    lines.append(f"Q: {item['question']}")
                    lines.append(f"A: {item['answer']}")
                    lines.append(f"Documents: {', '.join(item['document_ids'])}")
                    lines.append(f"Time: {item['timestamp']}")
                    lines.append("-" * 50)
                return "\n".join(lines)
            else:
                return json.dumps(history, indent=2)
                
        except Exception as e:
            print(f"Error exporting chat history: {e}")
            return ""
    
    async def star_response(self, user_id: str, response_id: str) -> bool:
        """Star/unstar a response in chat history"""
        try:
            # This would typically update a database
            # For now, just return success
            return True
        except Exception as e:
            print(f"Error starring response: {e}")
            return False
