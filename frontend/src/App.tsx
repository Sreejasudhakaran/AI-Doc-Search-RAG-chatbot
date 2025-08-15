import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './contexts/ThemeContext';
import { ChatProvider } from './contexts/ChatContext';
import { DocumentProvider } from './contexts/DocumentContext';
import Navbar from './components/layout/Navbar';
import Hero from './components/sections/Hero';
import ChatInterface from './components/chat/ChatInterface';
import DocumentUpload from './components/documents/DocumentUpload';
import DocumentList from './components/documents/DocumentList';
import Footer from './components/layout/Footer';
import './index.css';

function App() {
  return (
    <ThemeProvider>
      <ChatProvider>
        <DocumentProvider>
          <Router>
            <div className="min-h-screen bg-gradient-to-br from-secondary-50 via-white to-primary-50 dark:from-secondary-900 dark:via-secondary-800 dark:to-secondary-900 transition-colors duration-300">
              <Navbar />
              
              <Routes>
                <Route path="/" element={
                  <div>
                    <Hero />
                    <main className="container mx-auto px-4 py-8">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
                        <DocumentUpload />
                        <DocumentList />
                      </div>
                      <ChatInterface />
                    </main>
                  </div>
                } />
                
                <Route path="/chat" element={
                  <main className="container mx-auto px-4 py-8">
                    <ChatInterface />
                  </main>
                } />
                
                <Route path="/documents" element={
                  <main className="container mx-auto px-4 py-8">
                    <DocumentUpload />
                    <DocumentList />
                  </main>
                } />
              </Routes>
              
              <Footer />
              
              <Toaster
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: 'var(--toast-bg)',
                    color: 'var(--toast-color)',
                    border: '1px solid var(--toast-border)',
                  },
                  success: {
                    iconTheme: {
                      primary: '#10b981',
                      secondary: '#ffffff',
                    },
                  },
                  error: {
                    iconTheme: {
                      primary: '#ef4444',
                      secondary: '#ffffff',
                    },
                  },
                }}
              />
            </div>
          </Router>
        </DocumentProvider>
      </ChatProvider>
    </ThemeProvider>
  );
}

export default App;
