import os
import aiofiles
import shutil
from typing import Optional
from fastapi import UploadFile
from app.core.config import settings
import uuid

async def save_uploaded_file(file: UploadFile, document_id: str) -> str:
    """Save uploaded file to temporary directory"""
    try:
        # Create unique filename
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"{document_id}{file_extension}"
        
        # Ensure temp directory exists
        os.makedirs(settings.temp_dir, exist_ok=True)
        
        # Full path for the file
        file_path = os.path.join(settings.temp_dir, unique_filename)
        
        # Save file
        async with aiofiles.open(file_path, 'wb') as f:
            content = await file.read()
            await f.write(content)
        
        print(f"✅ File saved temporarily: {file_path}")
        return file_path
        
    except Exception as e:
        raise Exception(f"Failed to save uploaded file: {str(e)}")

async def cleanup_temp_files(file_path: str) -> bool:
    """Clean up temporary files after processing"""
    try:
        if os.path.exists(file_path):
            os.remove(file_path)
            print(f"✅ Temporary file cleaned up: {file_path}")
            return True
        return False
    except Exception as e:
        print(f"⚠️ Warning: Could not clean up temporary file {file_path}: {e}")
        return False

async def cleanup_old_temp_files(max_age_hours: int = 24) -> int:
    """Clean up old temporary files"""
    try:
        import time
        current_time = time.time()
        max_age_seconds = max_age_hours * 3600
        
        cleaned_count = 0
        
        if os.path.exists(settings.temp_dir):
            for filename in os.listdir(settings.temp_dir):
                file_path = os.path.join(settings.temp_dir, filename)
                
                # Check file age
                file_age = current_time - os.path.getmtime(file_path)
                
                if file_age > max_age_seconds:
                    try:
                        os.remove(file_path)
                        cleaned_count += 1
                        print(f"🧹 Cleaned up old temp file: {filename}")
                    except Exception as e:
                        print(f"⚠️ Could not clean up {filename}: {e}")
        
        return cleaned_count
        
    except Exception as e:
        print(f"Error cleaning up old temp files: {e}")
        return 0

def validate_file_type(filename: str, allowed_extensions: list = None) -> bool:
    """Validate file type based on extension"""
    if allowed_extensions is None:
        allowed_extensions = ['.pdf']
    
    file_extension = os.path.splitext(filename.lower())[1]
    return file_extension in allowed_extensions

def validate_file_size(file_size: int, max_size: int = None) -> bool:
    """Validate file size"""
    if max_size is None:
        max_size = settings.max_file_size
    
    return file_size <= max_size

async def create_document_directory(document_id: str) -> str:
    """Create directory for document storage"""
    try:
        doc_dir = os.path.join(settings.upload_dir, document_id)
        os.makedirs(doc_dir, exist_ok=True)
        return doc_dir
    except Exception as e:
        raise Exception(f"Failed to create document directory: {str(e)}")

async def move_file_to_storage(temp_path: str, document_id: str, filename: str) -> str:
    """Move file from temp directory to permanent storage"""
    try:
        # Create document directory
        doc_dir = await create_document_directory(document_id)
        
        # Destination path
        dest_path = os.path.join(doc_dir, filename)
        
        # Move file
        shutil.move(temp_path, dest_path)
        
        print(f"✅ File moved to storage: {dest_path}")
        return dest_path
        
    except Exception as e:
        raise Exception(f"Failed to move file to storage: {str(e)}")

def get_file_info(file_path: str) -> dict:
    """Get file information"""
    try:
        stat = os.stat(file_path)
        return {
            "size": stat.st_size,
            "created": stat.st_ctime,
            "modified": stat.st_mtime,
            "exists": True
        }
    except FileNotFoundError:
        return {
            "size": 0,
            "created": 0,
            "modified": 0,
            "exists": False
        }
    except Exception as e:
        return {
            "size": 0,
            "created": 0,
            "modified": 0,
            "exists": False,
            "error": str(e)
        }

async def ensure_directory_exists(directory_path: str) -> bool:
    """Ensure directory exists, create if not"""
    try:
        os.makedirs(directory_path, exist_ok=True)
        return True
    except Exception as e:
        print(f"Error creating directory {directory_path}: {e}")
        return False

def sanitize_filename(filename: str) -> str:
    """Sanitize filename for safe storage"""
    # Remove or replace unsafe characters
    unsafe_chars = ['<', '>', ':', '"', '|', '?', '*', '\\', '/']
    sanitized = filename
    
    for char in unsafe_chars:
        sanitized = sanitized.replace(char, '_')
    
    # Limit length
    if len(sanitized) > 255:
        name, ext = os.path.splitext(sanitized)
        sanitized = name[:255-len(ext)] + ext
    
    return sanitized

async def get_storage_stats() -> dict:
    """Get storage statistics"""
    try:
        total_size = 0
        file_count = 0
        
        if os.path.exists(settings.upload_dir):
            for root, dirs, files in os.walk(settings.upload_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    try:
                        total_size += os.path.getsize(file_path)
                        file_count += 1
                    except OSError:
                        continue
        
        temp_size = 0
        temp_count = 0
        
        if os.path.exists(settings.temp_dir):
            for filename in os.listdir(settings.temp_dir):
                file_path = os.path.join(settings.temp_dir, filename)
                try:
                    temp_size += os.path.getsize(file_path)
                    temp_count += 1
                except OSError:
                    continue
        
        return {
            "total_files": file_count,
            "total_size_bytes": total_size,
            "total_size_mb": round(total_size / (1024 * 1024), 2),
            "temp_files": temp_count,
            "temp_size_bytes": temp_size,
            "temp_size_mb": round(temp_size / (1024 * 1024), 2)
        }
        
    except Exception as e:
        print(f"Error getting storage stats: {e}")
        return {
            "total_files": 0,
            "total_size_bytes": 0,
            "total_size_mb": 0,
            "temp_files": 0,
            "temp_size_bytes": 0,
            "temp_size_mb": 0,
            "error": str(e)
        }
