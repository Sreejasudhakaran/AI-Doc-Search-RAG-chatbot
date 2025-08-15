# AI Document Search - RAG Chatbot

🚀 **Transform your PDFs into intelligent knowledge bases with AI-powered search and chat using RAG technology.**

A modern, full-stack web application that enables users to upload PDF documents and chat with them using Retrieval-Augmented Generation (RAG). Built with FastAPI, React, LangChain, and OpenAI.

## ✨ Features

### 🎯 Core Functionality
- **PDF Upload & Processing**: Drag-and-drop PDF uploads with automatic text extraction and chunking
- **AI-Powered Search**: Semantic search using vector embeddings (Pinecone or FAISS)
- **RAG Chat Interface**: Intelligent Q&A based on document content with source citations
- **Document Management**: Organize, view summaries, and manage uploaded documents

### 🎨 User Experience
- **Modern UI/UX**: Beautiful, responsive design with TailwindCSS and Framer Motion
- **Dark/Light Theme**: Elegant theme switching with smooth transitions
- **Real-time Updates**: Live chat with typing indicators and progress tracking
- **Mobile-First**: Fully responsive design for all devices

### 🔧 Technical Features
- **Vector Database Support**: Choose between Pinecone (cloud) or FAISS (local)
- **LangChain Integration**: Advanced document processing and RAG pipeline
- **OpenAI Integration**: GPT models for intelligent responses and embeddings
- **Docker Support**: Easy deployment with Docker and Docker Compose

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend│    │  FastAPI Backend│    │  Vector Database│
│                 │    │                 │    │                 │
│ • Document Upload│◄──►│ • PDF Processing│◄──►│ • Pinecone      │
│ • Chat Interface │    │ • Embeddings    │    │ • FAISS         │
│ • Theme System  │    │ • RAG Pipeline  │    │ • Metadata      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   OpenAI APIs   │
                    │                 │
                    │ • GPT Models    │
                    │ • Embeddings    │
                    └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- Docker & Docker Compose
- OpenAI API key

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/ai-doc-search.git
cd ai-doc-search
```

### 2. Environment Setup
```bash
# Copy environment template
cp backend/env.example .env

# Edit .env with your API keys
nano .env
```

**Required Environment Variables:**
```env
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4
OPENAI_EMBEDDING_MODEL=text-embedding-ada-002

# Vector Database (choose one)
VECTOR_DB_TYPE=faiss  # or "pinecone"

# For Pinecone (optional)
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_ENVIRONMENT=your_pinecone_environment
PINECONE_INDEX_NAME=ai-doc-search
```

### 3. Using Docker Compose (Recommended)
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 4. Manual Setup

#### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend
```bash
cd frontend
npm install
npm start
```

## 📖 Usage

### 1. Upload Documents
- Navigate to the Documents section
- Drag and drop PDF files or click to browse
- Watch real-time upload progress
- Documents are automatically processed and indexed

### 2. Chat with Documents
- Select which documents to search in
- Ask questions in natural language
- Get AI-generated answers with source citations
- View confidence scores and processing times

### 3. Document Management
- View document summaries and table of contents
- Expand documents to see detailed information
- Delete documents when no longer needed
- Monitor storage usage and statistics

## 🔧 Configuration

### Vector Database Options

#### FAISS (Local - Default)
- **Pros**: Free, fast, no external dependencies
- **Cons**: Data stored locally, no sharing across instances
- **Best for**: Development, single-server deployments

#### Pinecone (Cloud)
- **Pros**: Scalable, persistent, multi-region support
- **Cons**: Requires API key, usage costs
- **Best for**: Production, multi-instance deployments

### Model Configuration
```env
# Language Model
OPENAI_MODEL=gpt-4          # or gpt-3.5-turbo
TEMPERATURE=0.7             # 0.0 (focused) to 2.0 (creative)
MAX_TOKENS=1000             # Maximum response length

# Embedding Model
OPENAI_EMBEDDING_MODEL=text-embedding-ada-002
CHUNK_SIZE=1000             # Text chunk size for processing
CHUNK_OVERLAP=200           # Overlap between chunks
```

## 🚀 Deployment

### Vercel (Frontend)
```bash
cd frontend
npm run build
vercel --prod
```

### Railway/Heroku (Backend)
```bash
cd backend
# Update requirements.txt if needed
git push heroku main
```

### Self-Hosted
```bash
# Production mode
docker-compose --profile production up -d

# With SSL
docker-compose --profile production --profile ssl up -d
```

## 🧪 Development

### Project Structure
```
ai-doc-search/
├── backend/                 # FastAPI backend
│   ├── app/
│   │   ├── core/          # Configuration & database
│   │   ├── models/        # Pydantic schemas
│   │   ├── services/      # Business logic
│   │   └── utils/         # Helper functions
│   ├── main.py            # FastAPI application
│   └── requirements.txt   # Python dependencies
├── frontend/               # React frontend
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── contexts/      # React contexts
│   │   └── App.tsx        # Main application
│   ├── package.json       # Node dependencies
│   └── tailwind.config.js # TailwindCSS configuration
├── docker-compose.yml      # Development environment
└── README.md              # This file
```

### Adding New Features
1. **Backend**: Add new endpoints in `main.py` and services
2. **Frontend**: Create components in `src/components/`
3. **Styling**: Use TailwindCSS classes and custom CSS variables
4. **Animations**: Implement with Framer Motion

### Testing
```bash
# Backend tests
cd backend
pytest

# Frontend tests
cd frontend
npm test
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow PEP 8 for Python code
- Use TypeScript for React components
- Implement proper error handling
- Add comprehensive documentation
- Include tests for new features

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **LangChain** for the RAG framework
- **OpenAI** for AI models and embeddings
- **Pinecone** for vector database solutions
- **FastAPI** for the modern Python web framework
- **React** and **TailwindCSS** for the frontend framework

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/ai-doc-search/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/ai-doc-search/discussions)
- **Email**: hello@aidocsearch.com

## 🔮 Roadmap

- [ ] Multi-language support
- [ ] Advanced document analytics
- [ ] Team collaboration features
- [ ] API rate limiting and authentication
- [ ] Mobile app (React Native)
- [ ] Integration with cloud storage (S3, GCS)
- [ ] Advanced search filters and sorting
- [ ] Export chat history in multiple formats

---

**Made with ❤️ by the AI DocSearch Team**

Transform your documents into knowledge today! 🚀
