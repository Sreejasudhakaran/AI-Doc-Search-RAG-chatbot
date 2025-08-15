import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-hot-toast';
import { 
  Upload, 
  FileText, 
  X, 
  CheckCircle, 
  AlertCircle, 
  Clock,
  File,
  Trash2,
  Eye,
  Download
} from 'lucide-react';
import axios from 'axios';

interface UploadedFile {
  id: string;
  file: File;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  progress: number;
  error?: string;
  documentId?: string;
}

const DocumentUpload: React.FC = () => {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: UploadedFile[] = acceptedFiles.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      status: 'uploading',
      progress: 0,
    }));

    setUploadedFiles(prev => [...prev, ...newFiles]);
    handleUpload(newFiles);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    multiple: true,
    maxSize: 50 * 1024 * 1024, // 50MB
  });

  const handleUpload = async (files: UploadedFile[]) => {
    setIsUploading(true);

    for (const fileInfo of files) {
      try {
        // Update status to processing
        setUploadedFiles(prev => 
          prev.map(f => 
            f.id === fileInfo.id 
              ? { ...f, status: 'processing', progress: 50 }
              : f
          )
        );

        // Create FormData
        const formData = new FormData();
        formData.append('file', fileInfo.file);

        // Upload file
        const response = await axios.post('/upload', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setUploadedFiles(prev => 
                prev.map(f => 
                  f.id === fileInfo.id 
                    ? { ...f, progress: Math.min(progress, 90) }
                    : f
                )
              );
            }
          },
        });

        // Update status to completed
        setUploadedFiles(prev => 
          prev.map(f => 
            f.id === fileInfo.id 
              ? { 
                  ...f, 
                  status: 'completed', 
                  progress: 100,
                  documentId: response.data.document_id
                }
              : f
          )
        );

        toast.success(`${fileInfo.file.name} uploaded successfully!`);
      } catch (error: any) {
        const errorMessage = error.response?.data?.detail || 'Upload failed';
        
        setUploadedFiles(prev => 
          prev.map(f => 
            f.id === fileInfo.id 
              ? { ...f, status: 'error', error: errorMessage }
              : f
          )
        );

        toast.error(`Failed to upload ${fileInfo.file.name}: ${errorMessage}`);
      }
    }

    setIsUploading(false);
  };

  const removeFile = (id: string) => {
    setUploadedFiles(prev => prev.filter(f => f.id !== id));
  };

  const retryUpload = (fileInfo: UploadedFile) => {
    setUploadedFiles(prev => 
      prev.map(f => 
        f.id === fileInfo.id 
          ? { ...f, status: 'uploading', progress: 0, error: undefined }
          : f
      )
    );
    handleUpload([fileInfo]);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusIcon = (status: UploadedFile['status']) => {
    switch (status) {
      case 'uploading':
        return <Clock className="w-4 h-4 text-warning-500" />;
      case 'processing':
        return <Clock className="w-4 h-4 text-primary-500 animate-spin" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-success-500" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-error-500" />;
      default:
        return <File className="w-4 h-4 text-secondary-500" />;
    }
  };

  const getStatusColor = (status: UploadedFile['status']) => {
    switch (status) {
      case 'uploading':
        return 'border-warning-200 bg-warning-50 dark:border-warning-800 dark:bg-warning-900/20';
      case 'processing':
        return 'border-primary-200 bg-primary-50 dark:border-primary-800 dark:bg-primary-900/20';
      case 'completed':
        return 'border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-900/20';
      case 'error':
        return 'border-error-200 bg-error-50 dark:border-error-800 dark:bg-error-900/20';
      default:
        return 'border-secondary-200 bg-secondary-50 dark:border-secondary-800 dark:bg-secondary-900/20';
    }
  };

  return (
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      {/* Header */}
      <div className="text-center mb-6">
        <h3 className="text-2xl font-bold text-secondary-800 dark:text-secondary-200 mb-2">
          Upload Documents
        </h3>
        <p className="text-secondary-600 dark:text-secondary-400">
          Drag & drop PDF files or click to browse
        </p>
      </div>

      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 ${
          isDragActive
            ? 'border-primary-400 bg-primary-50 dark:bg-primary-900/20'
            : 'border-secondary-300 dark:border-secondary-600 hover:border-primary-400 dark:hover:border-primary-500 hover:bg-secondary-50 dark:hover:bg-secondary-800/50'
        }`}
      >
        <input {...getInputProps()} />
        
        <motion.div
          className="flex flex-col items-center space-y-4"
          animate={{ scale: isDragActive ? 1.05 : 1 }}
          transition={{ duration: 0.2 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
            isDragActive 
              ? 'bg-primary-100 dark:bg-primary-900/50 text-primary-600 dark:text-primary-400'
              : 'bg-secondary-100 dark:bg-secondary-800 text-secondary-500 dark:text-secondary-400'
          }`}>
            <Upload className="w-8 h-8" />
          </div>
          
          <div>
            <p className="text-lg font-medium text-secondary-800 dark:text-secondary-200 mb-2">
              {isDragActive ? 'Drop files here' : 'Choose files or drag & drop'}
            </p>
            <p className="text-sm text-secondary-500 dark:text-secondary-400">
              PDF files up to 50MB
            </p>
          </div>
        </motion.div>
      </div>

      {/* Uploaded Files List */}
      {uploadedFiles.length > 0 && (
        <motion.div
          className="mt-6 space-y-3"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          transition={{ duration: 0.3 }}
        >
          <h4 className="text-lg font-semibold text-secondary-800 dark:text-secondary-200">
            Uploaded Files ({uploadedFiles.length})
          </h4>
          
          <AnimatePresence>
            {uploadedFiles.map((fileInfo) => (
              <motion.div
                key={fileInfo.id}
                className={`p-4 rounded-xl border ${getStatusColor(fileInfo.status)}`}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3 }}
              >
                <div className="flex items-center space-x-4">
                  {/* File Icon */}
                  <div className="flex-shrink-0">
                    <FileText className="w-8 h-8 text-secondary-500" />
                  </div>

                  {/* File Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      {getStatusIcon(fileInfo.status)}
                      <p className="text-sm font-medium text-secondary-800 dark:text-secondary-200 truncate">
                        {fileInfo.file.name}
                      </p>
                    </div>
                    
                    <div className="flex items-center space-x-4 text-xs text-secondary-500 dark:text-secondary-400">
                      <span>{formatFileSize(fileInfo.file.size)}</span>
                      <span>•</span>
                      <span className="capitalize">{fileInfo.status}</span>
                      {fileInfo.documentId && (
                        <>
                          <span>•</span>
                          <span>ID: {fileInfo.documentId}</span>
                        </>
                      )}
                    </div>

                    {/* Progress Bar */}
                    {fileInfo.status === 'uploading' || fileInfo.status === 'processing' ? (
                      <div className="mt-2">
                        <div className="w-full bg-secondary-200 dark:bg-secondary-700 rounded-full h-2">
                          <motion.div
                            className="bg-primary-500 h-2 rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${fileInfo.progress}%` }}
                            transition={{ duration: 0.3 }}
                          />
                        </div>
                        <p className="text-xs text-secondary-500 mt-1">
                          {fileInfo.progress}% complete
                        </p>
                      </div>
                    ) : null}

                    {/* Error Message */}
                    {fileInfo.status === 'error' && fileInfo.error && (
                      <p className="text-xs text-error-600 dark:text-error-400 mt-2">
                        {fileInfo.error}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2">
                    {fileInfo.status === 'error' && (
                      <motion.button
                        onClick={() => retryUpload(fileInfo)}
                        className="p-2 text-warning-600 hover:text-warning-700 hover:bg-warning-100 dark:hover:bg-warning-900/30 rounded-lg transition-colors"
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        title="Retry upload"
                      >
                        <Upload className="w-4 h-4" />
                      </motion.button>
                    )}
                    
                    {fileInfo.status === 'completed' && (
                      <motion.button
                        className="p-2 text-success-600 hover:text-success-700 hover:bg-success-100 dark:hover:bg-success-900/30 rounded-lg transition-colors"
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        title="View document"
                      >
                        <Eye className="w-4 h-4" />
                      </motion.button>
                    )}

                    <motion.button
                      onClick={() => removeFile(fileInfo.id)}
                      className="p-2 text-secondary-400 hover:text-error-500 hover:bg-error-100 dark:hover:bg-error-900/30 rounded-lg transition-colors"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      title="Remove file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Upload Tips */}
      <motion.div
        className="mt-6 p-4 bg-secondary-50 dark:bg-secondary-800/50 rounded-xl border border-secondary-200 dark:border-secondary-700"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <h4 className="text-sm font-medium text-secondary-800 dark:text-secondary-200 mb-2">
          💡 Upload Tips
        </h4>
        <ul className="text-xs text-secondary-600 dark:text-secondary-400 space-y-1">
          <li>• Supported format: PDF only</li>
          <li>• Maximum file size: 50MB</li>
          <li>• Multiple files can be uploaded at once</li>
          <li>• Documents are processed automatically for AI search</li>
        </ul>
      </motion.div>
    </motion.div>
  );
};

export default DocumentUpload;
