import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChat } from '../../contexts/ChatContext';
import { 
  Send, 
  Trash2, 
  Download, 
  FileText, 
  Star, 
  Copy,
  Check,
  AlertCircle,
  Clock,
  MessageSquare
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import { formatDistanceToNow } from 'date-fns';

const ChatInterface: React.FC = () => {
  const { state, sendMessage, clearChat, removeMessage, exportChat } = useChat();
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { messages, isLoading, selectedDocuments, documents } = state;

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const message = inputValue.trim();
    setInputValue('');
    setIsTyping(true);

    try {
      await sendMessage(message);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const copyToClipboard = async (text: string, messageId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      toast.error('Failed to copy');
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-success-600 dark:text-success-400';
    if (confidence >= 0.6) return 'text-warning-600 dark:text-warning-400';
    return 'text-error-600 dark:text-error-400';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 0.8) return 'High';
    if (confidence >= 0.6) return 'Medium';
    return 'Low';
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <motion.div
        className="text-center mb-8"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h2 className="text-3xl lg:text-4xl font-bold text-secondary-800 dark:text-secondary-200 mb-4">
          Chat with Your Documents
        </h2>
        <p className="text-secondary-600 dark:text-secondary-400 text-lg">
          Ask questions about your uploaded PDFs and get intelligent answers powered by AI
        </p>
      </motion.div>

      {/* Document Selection */}
      {documents.length > 0 && (
        <motion.div
          className="mb-6 p-4 bg-secondary-50 dark:bg-secondary-800/50 rounded-2xl border border-secondary-200 dark:border-secondary-700"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          <h3 className="text-lg font-semibold text-secondary-800 dark:text-secondary-200 mb-3">
            Select Documents to Search
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {documents.map((doc) => (
              <label
                key={doc.document_id}
                className="flex items-center space-x-3 p-3 bg-white dark:bg-secondary-700 rounded-lg border border-secondary-200 dark:border-secondary-600 cursor-pointer hover:border-primary-300 dark:hover:border-primary-600 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedDocuments.includes(doc.document_id)}
                  onChange={(e) => {
                    if (e.target.checked) {
                      // Add document
                      const newSelected = [...selectedDocuments, doc.document_id];
                      // Update context (you'll need to add this function)
                    } else {
                      // Remove document
                      const newSelected = selectedDocuments.filter(id => id !== doc.document_id);
                      // Update context (you'll need to add this function)
                    }
                  }}
                  className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-secondary-800 dark:text-secondary-200 truncate">
                    {doc.filename}
                  </p>
                  <p className="text-xs text-secondary-500 dark:text-secondary-400">
                    {doc.pages} pages • {formatFileSize(doc.size)}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </motion.div>
      )}

      {/* Chat Container */}
      <div className="bg-white dark:bg-secondary-800 rounded-2xl shadow-lg border border-secondary-200 dark:border-secondary-700 overflow-hidden">
        {/* Chat Header */}
        <div className="bg-gradient-to-r from-primary-500 to-accent-500 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <MessageSquare className="w-6 h-6 text-white" />
              <h3 className="text-lg font-semibold text-white">AI Document Chat</h3>
            </div>
            <div className="flex items-center space-x-2">
              <motion.button
                onClick={() => exportChat('json')}
                className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors focus-ring"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title="Export as JSON"
              >
                <Download className="w-4 h-4" />
              </motion.button>
              <motion.button
                onClick={clearChat}
                className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors focus-ring"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title="Clear chat"
              >
                <Trash2 className="w-4 h-4" />
              </motion.button>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="h-96 lg:h-[500px] overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <motion.div
              className="text-center py-12"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            >
              <MessageSquare className="w-16 h-16 text-secondary-400 dark:text-secondary-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-600 dark:text-secondary-400 mb-2">
                Start a conversation
              </h3>
              <p className="text-secondary-500 dark:text-secondary-500">
                Upload some documents and ask questions to get started
              </p>
            </motion.div>
          ) : (
            <AnimatePresence>
              {messages.map((message, index) => (
                <motion.div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <div
                    className={`max-w-[80%] lg:max-w-[70%] ${
                      message.role === 'user'
                        ? 'bg-primary-600 text-white'
                        : 'bg-secondary-100 dark:bg-secondary-700 text-secondary-800 dark:text-secondary-200'
                    } rounded-2xl px-4 py-3 shadow-sm`}
                  >
                    {/* Message Header */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium opacity-80">
                        {message.role === 'user' ? 'You' : 'AI Assistant'}
                      </span>
                      <div className="flex items-center space-x-2">
                        {message.role === 'assistant' && message.confidence && (
                          <span
                            className={`text-xs px-2 py-1 rounded-full bg-opacity-20 ${
                              message.confidence >= 0.8
                                ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400'
                                : message.confidence >= 0.6
                                ? 'bg-warning-100 text-warning-700 dark:bg-warning-900/30 dark:text-warning-400'
                                : 'bg-error-100 text-error-700 dark:bg-error-900/30 dark:text-error-400'
                            }`}
                          >
                            {getConfidenceLabel(message.confidence)} Confidence
                          </span>
                        )}
                        <span className="text-xs opacity-60">
                          {formatDistanceToNow(message.timestamp, { addSuffix: true })}
                        </span>
                      </div>
                    </div>

                    {/* Message Content */}
                    <div className="prose prose-sm max-w-none">
                      {message.role === 'assistant' ? (
                        <ReactMarkdown
                          components={{
                            code: ({ node, className, children, ...props }: any) => {
                              const match = /language-(\w+)/.exec(className || '');
                              const isInline = !className || !className.includes('language-');
                              return !isInline ? (
                                <pre className="bg-secondary-800 dark:bg-secondary-900 text-secondary-200 p-3 rounded-lg overflow-x-auto">
                                  <code className={className} {...props}>
                                    {children}
                                  </code>
                                </pre>
                              ) : (
                                <code className="bg-secondary-200 dark:bg-secondary-700 px-1 py-0.5 rounded text-sm" {...props}>
                                  {children}
                                </code>
                              );
                            },
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                      ) : (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      )}
                    </div>

                    {/* Sources */}
                    {message.role === 'assistant' && message.sources && message.sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-secondary-200 dark:border-secondary-600">
                        <p className="text-xs font-medium text-secondary-600 dark:text-secondary-400 mb-2">
                          Sources:
                        </p>
                        <div className="space-y-2">
                          {message.sources.map((source, idx) => (
                            <div
                              key={idx}
                              className="flex items-center space-x-2 text-xs bg-secondary-200 dark:bg-secondary-600 px-2 py-1 rounded"
                            >
                              <FileText className="w-3 h-3 text-secondary-500" />
                              <span className="text-secondary-700 dark:text-secondary-300">
                                {source.filename} (Page ~{source.page_estimate})
                              </span>
                              <span className="text-secondary-500">
                                {Math.round(source.relevance_score * 100)}% relevant
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Message Actions */}
                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-secondary-200 dark:border-secondary-600">
                      <div className="flex items-center space-x-2">
                        {message.role === 'assistant' && (
                          <button
                            onClick={() => copyToClipboard(message.content, message.id)}
                            className="p-1 text-secondary-500 hover:text-secondary-700 dark:hover:text-secondary-300 transition-colors"
                            title="Copy message"
                          >
                            {copiedId === message.id ? (
                              <Check className="w-3 h-3 text-success-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                      <button
                        onClick={() => removeMessage(message.id)}
                        className="p-1 text-secondary-400 hover:text-error-500 transition-colors"
                        title="Remove message"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}

          {/* Typing Indicator */}
          {isTyping && (
            <motion.div
              className="flex justify-start"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="bg-secondary-100 dark:bg-secondary-700 rounded-2xl px-4 py-3">
                <div className="flex items-center space-x-2">
                  <div className="typing-indicator">
                    <div className="typing-dot"></div>
                    <div className="typing-dot"></div>
                    <div className="typing-dot"></div>
                  </div>
                  <span className="text-sm text-secondary-600 dark:text-secondary-400">
                    AI is thinking...
                  </span>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <div className="border-t border-secondary-200 dark:border-secondary-700 p-4">
          <form onSubmit={handleSubmit} className="flex space-x-3">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask a question about your documents..."
                className="w-full px-4 py-3 border border-secondary-300 dark:border-secondary-600 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none dark:bg-secondary-700 dark:text-secondary-200 placeholder-secondary-400 dark:placeholder-secondary-500"
                rows={1}
                disabled={isLoading}
                style={{
                  minHeight: '48px',
                  maxHeight: '120px',
                }}
                onInput={(e) => {
                  const target = e.target as HTMLTextAreaElement;
                  target.style.height = 'auto';
                  target.style.height = Math.min(target.scrollHeight, 120) + 'px';
                }}
              />
            </div>
            <motion.button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="px-6 py-3 bg-primary-600 hover:bg-primary-700 disabled:bg-secondary-300 dark:disabled:bg-secondary-600 text-white rounded-xl font-medium transition-colors focus-ring disabled:cursor-not-allowed flex items-center space-x-2"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {isLoading ? (
                <>
                  <div className="spinner w-4 h-4" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </>
              )}
            </motion.button>
          </form>
          
          {/* Input Help Text */}
          <p className="text-xs text-secondary-500 dark:text-secondary-400 mt-2 text-center">
            Press Enter to send, Shift+Enter for new line
          </p>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;
