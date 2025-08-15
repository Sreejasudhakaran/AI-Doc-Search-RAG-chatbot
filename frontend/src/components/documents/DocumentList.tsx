import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChat } from '../../contexts/ChatContext';
import { 
  FileText, 
  Eye, 
  Trash2, 
  Download, 
  ChevronDown, 
  ChevronRight,
  Calendar,
  File,
  Hash,
  Clock,
  Search,
  BookOpen
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import axios from 'axios';
import { formatDistanceToNow } from 'date-fns';

interface DocumentSummary {
  document_id: string;
  summary: string;
  table_of_contents: Array<{
    title: string;
    page: number;
    level: number;
  }>;
  key_topics: string[];
  total_pages: number;
}

const DocumentList: React.FC = () => {
  const { state, setSelectedDocuments } = useChat();
  const { documents, selectedDocuments } = state;
  const [expandedDocs, setExpandedDocs] = useState<Set<string>>(new Set());
  const [documentSummaries, setDocumentSummaries] = useState<Record<string, DocumentSummary>>({});
  const [loadingSummaries, setLoadingSummaries] = useState<Set<string>>(new Set());

  const toggleExpanded = (docId: string) => {
    const newExpanded = new Set(expandedDocs);
    if (newExpanded.has(docId)) {
      newExpanded.delete(docId);
    } else {
      newExpanded.add(docId);
      // Load summary if not already loaded
      if (!documentSummaries[docId] && !loadingSummaries.has(docId)) {
        loadDocumentSummary(docId);
      }
    }
    setExpandedDocs(newExpanded);
  };

  const loadDocumentSummary = async (docId: string) => {
    setLoadingSummaries(prev => new Set(prev).add(docId));
    
    try {
      const response = await axios.get(`/documents/${docId}/summary`);
      setDocumentSummaries(prev => ({
        ...prev,
        [docId]: response.data
      }));
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Failed to load summary';
      toast.error(errorMessage);
    } finally {
      setLoadingSummaries(prev => {
        const newSet = new Set(prev);
        newSet.delete(docId);
        return newSet;
      });
    }
  };

  const handleDocumentSelect = (docId: string, checked: boolean) => {
    if (checked) {
      setSelectedDocuments([...selectedDocuments, docId]);
    } else {
      setSelectedDocuments(selectedDocuments.filter(id => id !== docId));
    }
  };

  const deleteDocument = async (docId: string) => {
    try {
      await axios.delete(`/documents/${docId}`);
      toast.success('Document deleted successfully');
      // Refresh documents list (you'll need to implement this in the context)
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Failed to delete document';
      toast.error(errorMessage);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), { addSuffix: true });
    } catch {
      return 'Unknown date';
    }
  };

  if (documents.length === 0) {
    return (
      <motion.div
        className="w-full text-center py-12"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <FileText className="w-16 h-16 text-secondary-400 dark:text-secondary-500 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-secondary-600 dark:text-secondary-400 mb-2">
          No documents uploaded yet
        </h3>
        <p className="text-secondary-500 dark:text-secondary-500">
          Upload some PDFs to get started with AI-powered document search
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="w-full"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.1 }}
    >
      {/* Header */}
      <div className="text-center mb-6">
        <h3 className="text-2xl font-bold text-secondary-800 dark:text-secondary-200 mb-2">
          Your Documents
        </h3>
        <p className="text-secondary-600 dark:text-secondary-400">
          Manage and explore your uploaded PDFs
        </p>
      </div>

      {/* Documents List */}
      <div className="space-y-4">
        <AnimatePresence>
          {documents.map((doc, index) => (
            <motion.div
              key={doc.document_id}
              className="bg-white dark:bg-secondary-800 rounded-xl border border-secondary-200 dark:border-secondary-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              {/* Document Header */}
              <div className="p-4">
                <div className="flex items-center space-x-3">
                  {/* Checkbox */}
                  <input
                    type="checkbox"
                    checked={selectedDocuments.includes(doc.document_id)}
                    onChange={(e) => handleDocumentSelect(doc.document_id, e.target.checked)}
                    className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
                  />

                  {/* Document Icon */}
                  <div className="flex-shrink-0">
                    <FileText className="w-8 h-8 text-primary-500" />
                  </div>

                  {/* Document Info */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-lg font-semibold text-secondary-800 dark:text-secondary-200 truncate">
                      {doc.filename}
                    </h4>
                    <div className="flex items-center space-x-4 text-sm text-secondary-500 dark:text-secondary-400 mt-1">
                      <span className="flex items-center space-x-1">
                        <Hash className="w-3 h-3" />
                        <span>{doc.pages} pages</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <File className="w-3 h-3" />
                        <span>{formatFileSize(doc.size)}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>{formatDate(doc.uploaded_at)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2">
                    <motion.button
                      onClick={() => toggleExpanded(doc.document_id)}
                      className="p-2 text-secondary-400 hover:text-secondary-600 dark:hover:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-700 rounded-lg transition-colors"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      title={expandedDocs.has(doc.document_id) ? 'Collapse' : 'Expand'}
                    >
                      {expandedDocs.has(doc.document_id) ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </motion.button>

                    <motion.button
                      onClick={() => deleteDocument(doc.document_id)}
                      className="p-2 text-secondary-400 hover:text-error-500 hover:bg-error-100 dark:hover:bg-error-900/30 rounded-lg transition-colors"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Expanded Content */}
              <AnimatePresence>
                {expandedDocs.has(doc.document_id) && (
                  <motion.div
                    className="border-t border-secondary-200 dark:border-secondary-700 bg-secondary-50 dark:bg-secondary-800/50"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="p-4 space-y-4">
                      {/* Summary */}
                      {documentSummaries[doc.document_id] ? (
                        <div>
                          <h5 className="text-sm font-semibold text-secondary-700 dark:text-secondary-300 mb-2 flex items-center space-x-2">
                            <BookOpen className="w-4 h-4" />
                            <span>Summary</span>
                          </h5>
                          <p className="text-sm text-secondary-600 dark:text-secondary-400 leading-relaxed">
                            {documentSummaries[doc.document_id].summary}
                          </p>
                        </div>
                      ) : loadingSummaries.has(doc.document_id) ? (
                        <div className="flex items-center space-x-2 text-sm text-secondary-500">
                          <div className="spinner w-4 h-4" />
                          <span>Loading summary...</span>
                        </div>
                      ) : null}

                      {/* Table of Contents */}
                      {documentSummaries[doc.document_id]?.table_of_contents && (
                        <div>
                          <h5 className="text-sm font-semibold text-secondary-700 dark:text-secondary-300 mb-2 flex items-center space-x-2">
                            <Search className="w-4 h-4" />
                            <span>Table of Contents</span>
                          </h5>
                          <div className="space-y-1">
                            {documentSummaries[doc.document_id].table_of_contents.slice(0, 10).map((item, idx) => (
                              <div
                                key={idx}
                                className="flex items-center space-x-2 text-sm text-secondary-600 dark:text-secondary-400"
                                style={{ paddingLeft: `${(item.level - 1) * 16}px` }}
                              >
                                <span className="text-secondary-400 dark:text-secondary-500">
                                  {item.page}
                                </span>
                                <span className="truncate">{item.title}</span>
                              </div>
                            ))}
                            {documentSummaries[doc.document_id].table_of_contents.length > 10 && (
                              <p className="text-xs text-secondary-500 italic">
                                ... and {documentSummaries[doc.document_id].table_of_contents.length - 10} more sections
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Key Topics */}
                      {documentSummaries[doc.document_id]?.key_topics && (
                        <div>
                          <h5 className="text-sm font-semibold text-secondary-700 dark:text-secondary-300 mb-2">
                            Key Topics
                          </h5>
                          <div className="flex flex-wrap gap-2">
                            {documentSummaries[doc.document_id].key_topics.map((topic, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 text-xs rounded-full"
                              >
                                {topic}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Stats */}
      <motion.div
        className="mt-6 p-4 bg-secondary-50 dark:bg-secondary-800/50 rounded-xl border border-secondary-200 dark:border-secondary-700"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-primary-600 dark:text-primary-400">
              {documents.length}
            </div>
            <div className="text-xs text-secondary-500 dark:text-secondary-400">
              Total Documents
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-accent-600 dark:text-accent-400">
              {documents.reduce((sum, doc) => sum + doc.pages, 0)}
            </div>
            <div className="text-xs text-secondary-500 dark:text-secondary-400">
              Total Pages
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-success-600 dark:text-success-400">
              {formatFileSize(documents.reduce((sum, doc) => sum + doc.size, 0))}
            </div>
            <div className="text-xs text-secondary-500 dark:text-secondary-400">
              Total Size
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-warning-600 dark:text-warning-400">
              {selectedDocuments.length}
            </div>
            <div className="text-xs text-secondary-500 dark:text-secondary-400">
              Selected
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default DocumentList;
