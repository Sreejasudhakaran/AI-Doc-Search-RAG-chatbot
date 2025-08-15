import asyncio
import os
from typing import List, Dict, Any, Optional
from datetime import datetime
import PyPDF2
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.document_loaders import PyPDFLoader
from app.core.config import settings
from app.models.schemas import DocumentInfo, SummaryResponse
import aiofiles
import json

class PDFService:
    """Service for processing PDF documents"""
    
    def __init__(self):
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=settings.chunk_size,
            chunk_overlap=settings.chunk_overlap,
            length_function=len,
            separators=["\n\n", "\n", " ", ""]
        )
        # Add in-memory document storage
        self.documents = {}  # document_id -> DocumentInfo
    
    async def process_pdf(self, file_path: str, document_id: str) -> DocumentInfo:
        """Process PDF file and extract text chunks"""
        try:
            # Extract text from PDF
            text_content = await self._extract_text_from_pdf(file_path)
            
            # Split text into chunks
            chunks = await self._create_text_chunks(text_content, document_id)
            
            # Get file metadata
            file_size = os.path.getsize(file_path)
            page_count = await self._get_page_count(file_path)
            
            # Create document info
            document_info = DocumentInfo(
                document_id=document_id,
                filename=os.path.basename(file_path),
                pages=page_count,
                size=file_size,
                uploaded_at=datetime.utcnow().isoformat(),
                chunks=chunks
            )
            
            # Generate summary and TOC
            summary_data = await self._generate_summary_and_toc(text_content, document_id)
            document_info.summary = summary_data["summary"]
            document_info.table_of_contents = summary_data["table_of_contents"]
            
            # Store document in memory
            self.documents[document_id] = document_info
            
            return document_info
            
        except Exception as e:
            raise Exception(f"Failed to process PDF: {str(e)}")
    
    async def _extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text content from PDF file"""
        try:
            text_content = ""
            
            with open(file_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                
                for page_num in range(len(pdf_reader.pages)):
                    page = pdf_reader.pages[page_num]
                    page_text = page.extract_text()
                    if page_text:
                        text_content += f"\n--- Page {page_num + 1} ---\n{page_text}\n"
            
            return text_content.strip()
            
        except Exception as e:
            raise Exception(f"Failed to extract text from PDF: {str(e)}")
    
    async def _create_text_chunks(self, text_content: str, document_id: str) -> List[Dict[str, Any]]:
        """Split text into chunks for embedding"""
        try:
            # Use LangChain text splitter
            chunks = self.text_splitter.split_text(text_content)
            
            # Create chunk metadata
            chunk_data = []
            for i, chunk in enumerate(chunks):
                chunk_info = {
                    "chunk_id": f"{document_id}_chunk_{i}",
                    "content": chunk,
                    "chunk_index": i,
                    "length": len(chunk),
                    "document_id": document_id
                }
                chunk_data.append(chunk_info)
            
            return chunk_data
            
        except Exception as e:
            raise Exception(f"Failed to create text chunks: {str(e)}")
    
    async def _get_page_count(self, file_path: str) -> int:
        """Get the number of pages in the PDF"""
        try:
            with open(file_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                return len(pdf_reader.pages)
        except Exception as e:
            print(f"Warning: Could not get page count: {e}")
            return 0
    
    async def _generate_summary_and_toc(self, text_content: str, document_id: str) -> Dict[str, Any]:
        """Generate document summary and table of contents"""
        try:
            # Simple summary generation (first 500 characters)
            summary = text_content[:500].strip()
            if len(text_content) > 500:
                summary += "..."
            
            # Simple table of contents extraction
            lines = text_content.split('\n')
            toc = []
            current_section = None
            
            for i, line in enumerate(lines):
                line = line.strip()
                if line and len(line) < 100:  # Potential heading
                    # Check if line looks like a heading
                    if (line.isupper() or 
                        line.startswith('Chapter') or 
                        line.startswith('Section') or
                        line.startswith('Part') or
                        line.startswith('1.') or
                        line.startswith('2.') or
                        line.startswith('3.') or
                        line.startswith('4.') or
                        line.startswith('5.') or
                        line.startswith('6.') or
                        line.startswith('7.') or
                        line.startswith('8.') or
                        line.startswith('9.')):
                        
                        # Find the page number (approximate)
                        page_num = self._estimate_page_number(i, len(lines))
                        
                        toc.append({
                            "title": line,
                            "page": page_num,
                            "level": self._get_heading_level(line)
                        })
            
            return {
                "summary": summary,
                "table_of_contents": toc[:20]  # Limit to 20 items
            }
            
        except Exception as e:
            print(f"Warning: Could not generate summary/TOC: {e}")
            return {
                "summary": "Summary generation failed",
                "table_of_contents": []
            }
    
    def _estimate_page_number(self, line_index: int, total_lines: int) -> int:
        """Estimate page number based on line position"""
        # Rough estimation: assume 50 lines per page
        lines_per_page = 50
        return max(1, (line_index // lines_per_page) + 1)
    
    def _get_heading_level(self, heading: str) -> int:
        """Determine heading level based on formatting"""
        if heading.isupper():
            return 1
        elif heading.startswith(('Chapter', 'Section', 'Part')):
            return 1
        elif heading.startswith(('1.', '2.', '3.', '4.', '5.', '6.', '7.', '8.', '9.')):
            return 2
        else:
            return 3
    
    async def get_documents(self, user_id: Optional[str] = None) -> List[DocumentInfo]:
        """Get list of processed documents"""
        # Return documents from memory storage
        return list(self.documents.values())
    
    async def get_document_summary(self, document_id: str) -> SummaryResponse:
        """Get document summary and table of contents"""
        # Get document from memory storage
        if document_id in self.documents:
            doc = self.documents[document_id]
            return SummaryResponse(
                document_id=document_id,
                summary=doc.summary or "No summary available",
                table_of_contents=doc.table_of_contents or [],
                key_topics=["AI", "Machine Learning", "Document Processing"],  # Placeholder
                total_pages=doc.pages
            )
        else:
            # Return mock data if document not found
            return SummaryResponse(
                document_id=document_id,
                summary="Document not found.",
                table_of_contents=[],
                key_topics=[],
                total_pages=0
            )
    
    async def delete_document(self, document_id: str) -> bool:
        """Delete document and its data"""
        try:
            # This would typically delete from database and storage
            # For now, just return success
            return True
        except Exception as e:
            print(f"Error deleting document: {e}")
            return False
    
    async def get_document_metadata(self, document_id: str) -> Optional[Dict[str, Any]]:
        """Get document metadata"""
        try:
            # This would typically query a database
            return {
                "document_id": document_id,
                "filename": "sample.pdf",
                "uploaded_at": datetime.utcnow().isoformat(),
                "size": 1024000,
                "pages": 10
            }
        except Exception as e:
            print(f"Error getting document metadata: {e}")
            return None
