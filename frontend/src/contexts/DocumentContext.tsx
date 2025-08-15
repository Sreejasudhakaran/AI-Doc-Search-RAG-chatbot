import React, { createContext, useContext, useReducer, useCallback } from 'react';
import { Document } from './ChatContext';

interface DocumentState {
  documents: Document[];
  selectedDocuments: string[];
  isLoading: boolean;
  error: string | null;
}

type DocumentAction =
  | { type: 'SET_DOCUMENTS'; payload: Document[] }
  | { type: 'ADD_DOCUMENT'; payload: Document }
  | { type: 'REMOVE_DOCUMENT'; payload: string }
  | { type: 'SET_SELECTED_DOCUMENTS'; payload: string[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'UPDATE_DOCUMENT'; payload: { id: string; updates: Partial<Document> } };

const initialState: DocumentState = {
  documents: [],
  selectedDocuments: [],
  isLoading: false,
  error: null,
};

function documentReducer(state: DocumentState, action: DocumentAction): DocumentState {
  switch (action.type) {
    case 'SET_DOCUMENTS':
      return {
        ...state,
        documents: action.payload,
        error: null,
      };
    
    case 'ADD_DOCUMENT':
      return {
        ...state,
        documents: [...state.documents, action.payload],
        error: null,
      };
    
    case 'REMOVE_DOCUMENT':
      return {
        ...state,
        documents: state.documents.filter(doc => doc.document_id !== action.payload),
        selectedDocuments: state.selectedDocuments.filter(id => id !== action.payload),
        error: null,
      };
    
    case 'SET_SELECTED_DOCUMENTS':
      return {
        ...state,
        selectedDocuments: action.payload,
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
    
    case 'UPDATE_DOCUMENT':
      return {
        ...state,
        documents: state.documents.map(doc =>
          doc.document_id === action.payload.id
            ? { ...doc, ...action.payload.updates }
            : doc
        ),
      };
    
    default:
      return state;
  }
}

interface DocumentContextType {
  state: DocumentState;
  addDocument: (document: Document) => void;
  removeDocument: (documentId: string) => void;
  updateDocument: (id: string, updates: Partial<Document>) => void;
  setSelectedDocuments: (documentIds: string[]) => void;
  toggleDocumentSelection: (documentId: string) => void;
  clearSelection: () => void;
  selectAllDocuments: () => void;
}

const DocumentContext = createContext<DocumentContextType | undefined>(undefined);

export const useDocuments = () => {
  const context = useContext(DocumentContext);
  if (context === undefined) {
    throw new Error('useDocuments must be used within a DocumentProvider');
  }
  return context;
};

interface DocumentProviderProps {
  children: React.ReactNode;
}

export const DocumentProvider: React.FC<DocumentProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(documentReducer, initialState);

  const addDocument = useCallback((document: Document) => {
    dispatch({ type: 'ADD_DOCUMENT', payload: document });
  }, []);

  const removeDocument = useCallback((documentId: string) => {
    dispatch({ type: 'REMOVE_DOCUMENT', payload: documentId });
  }, []);

  const updateDocument = useCallback((id: string, updates: Partial<Document>) => {
    dispatch({ type: 'UPDATE_DOCUMENT', payload: { id, updates } });
  }, []);

  const setSelectedDocuments = useCallback((documentIds: string[]) => {
    dispatch({ type: 'SET_SELECTED_DOCUMENTS', payload: documentIds });
  }, []);

  const toggleDocumentSelection = useCallback((documentId: string) => {
    const newSelected = state.selectedDocuments.includes(documentId)
      ? state.selectedDocuments.filter(id => id !== documentId)
      : [...state.selectedDocuments, documentId];
    dispatch({ type: 'SET_SELECTED_DOCUMENTS', payload: newSelected });
  }, [state.selectedDocuments]);

  const clearSelection = useCallback(() => {
    dispatch({ type: 'SET_SELECTED_DOCUMENTS', payload: [] });
  }, []);

  const selectAllDocuments = useCallback(() => {
    const allDocumentIds = state.documents.map(doc => doc.document_id);
    dispatch({ type: 'SET_SELECTED_DOCUMENTS', payload: allDocumentIds });
  }, [state.documents]);

  const value: DocumentContextType = {
    state,
    addDocument,
    removeDocument,
    updateDocument,
    setSelectedDocuments,
    toggleDocumentSelection,
    clearSelection,
    selectAllDocuments,
  };

  return (
    <DocumentContext.Provider value={value}>
      {children}
    </DocumentContext.Provider>
  );
};
