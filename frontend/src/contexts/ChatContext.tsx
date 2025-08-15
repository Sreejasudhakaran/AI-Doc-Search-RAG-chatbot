import React, { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import axios from 'axios';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sources?: Array<{
    document_id: string;
    filename: string;
    page_estimate: number;
    relevance_score: number;
  }>;
  confidence?: number;
  processing_time?: number;
}

export interface Document {
  document_id: string;
  filename: string;
  pages: number;
  size: number;
  uploaded_at: string;
  summary?: string;
  table_of_contents?: Array<{
    title: string;
    page: number;
    level: number;
  }>;
}

interface ChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  selectedDocuments: string[];
  documents: Document[];
  error: string | null;
}

type ChatAction =
  | { type: 'ADD_MESSAGE'; payload: ChatMessage }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_DOCUMENTS'; payload: Document[] }
  | { type: 'SET_SELECTED_DOCUMENTS'; payload: string[] }
  | { type: 'CLEAR_CHAT' }
  | { type: 'REMOVE_MESSAGE'; payload: string }
  | { type: 'UPDATE_MESSAGE'; payload: { id: string; updates: Partial<ChatMessage> } };

const initialState: ChatState = {
  messages: [],
  isLoading: false,
  selectedDocuments: [],
  documents: [],
  error: null,
};

function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'ADD_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, action.payload],
        error: null,
      };
    
    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.payload,
      };
    
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
        isLoading: false,
      };
    
    case 'SET_DOCUMENTS':
      return {
        ...state,
        documents: action.payload,
      };
    
    case 'SET_SELECTED_DOCUMENTS':
      return {
        ...state,
        selectedDocuments: action.payload,
      };
    
    case 'CLEAR_CHAT':
      return {
        ...state,
        messages: [],
        error: null,
      };
    
    case 'REMOVE_MESSAGE':
      return {
        ...state,
        messages: state.messages.filter(msg => msg.id !== action.payload),
      };
    
    case 'UPDATE_MESSAGE':
      return {
        ...state,
        messages: state.messages.map(msg =>
          msg.id === action.payload.id
            ? { ...msg, ...action.payload.updates }
            : msg
        ),
      };
    
    default:
      return state;
  }
}

interface ChatContextType {
  state: ChatState;
  sendMessage: (content: string) => Promise<void>;
  clearChat: () => void;
  removeMessage: (id: string) => void;
  setSelectedDocuments: (documents: string[]) => void;
  loadDocuments: () => Promise<void>;
  exportChat: (format: 'json' | 'txt') => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const useChat = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};

interface ChatProviderProps {
  children: React.ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(chatReducer, initialState);

  // Load documents on mount
  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = useCallback(async () => {
    try {
      const response = await axios.get('/documents');
      dispatch({ type: 'SET_DOCUMENTS', payload: response.data });
    } catch (error) {
      console.error('Failed to load documents:', error);
      toast.error('Failed to load documents');
    }
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: content.trim(),
      timestamp: new Date(),
    };

    dispatch({ type: 'ADD_MESSAGE', payload: userMessage });
    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const response = await axios.post('/chat', {
        question: content.trim(),
        document_ids: state.selectedDocuments,
        chat_history: state.messages.slice(-10).map(msg => ({
          role: msg.role,
          content: msg.content,
        })),
      });

      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.data.answer,
        timestamp: new Date(),
        sources: response.data.sources,
        confidence: response.data.confidence,
        processing_time: response.data.processing_time,
      };

      dispatch({ type: 'ADD_MESSAGE', payload: assistantMessage });
      
      // Show success toast with confidence
      if (response.data.confidence > 0.8) {
        toast.success(`High confidence response (${(response.data.confidence * 100).toFixed(0)}%)`);
      } else if (response.data.confidence > 0.6) {
        toast.success(`Medium confidence response (${(response.data.confidence * 100).toFixed(0)}%)`);
      } else {
        toast.success('Response generated', {
          icon: '⚠️',
        });
      }

    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Failed to get response';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      toast.error(errorMessage);
      
      // Add error message to chat
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Sorry, I encountered an error: ${errorMessage}`,
        timestamp: new Date(),
      };
      dispatch({ type: 'ADD_MESSAGE', payload: errorMsg });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [state.selectedDocuments, state.messages]);

  const clearChat = useCallback(() => {
    dispatch({ type: 'CLEAR_CHAT' });
    toast.success('Chat cleared');
  }, []);

  const removeMessage = useCallback((id: string) => {
    dispatch({ type: 'REMOVE_MESSAGE', payload: id });
    toast.success('Message removed');
  }, []);

  const setSelectedDocuments = useCallback((documents: string[]) => {
    dispatch({ type: 'SET_SELECTED_DOCUMENTS', payload: documents });
  }, []);

  const exportChat = useCallback((format: 'json' | 'txt') => {
    if (state.messages.length === 0) {
      toast.error('No messages to export');
      return;
    }

    try {
      let content: string;
      let filename: string;
      let mimeType: string;

      if (format === 'json') {
        content = JSON.stringify(state.messages, null, 2);
        filename = `chat-export-${new Date().toISOString().split('T')[0]}.json`;
        mimeType = 'application/json';
      } else {
        content = state.messages
          .map(msg => `${msg.role === 'user' ? 'Q' : 'A'}: ${msg.content}`)
          .join('\n\n');
        filename = `chat-export-${new Date().toISOString().split('T')[0]}.txt`;
        mimeType = 'text/plain';
      }

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Chat exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Export failed');
    }
  }, [state.messages]);

  const value: ChatContextType = {
    state,
    sendMessage,
    clearChat,
    removeMessage,
    setSelectedDocuments,
    loadDocuments,
    exportChat,
  };

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  );
};
