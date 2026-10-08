# GitPulse 🚀

**An AI Engineering Intelligence Platform**

GitPulse connects to a GitHub repository and builds a living intelligence layer over its code, architecture, database schema, dependencies, Git activity, pull requests, and engineering workflow.

## Features
- **Engineering Analytics:** Real-time metrics on PR throughput, review bottlenecks, and codebase stability.
- **Codebase Explorer:** Interactive dependency map using React Flow + Dagre auto-layout.
- **Risk Hotspots:** 3D scatter tracking complex, highly-churned files.
- **Database Intelligence:** Auto-parsed Prisma/SQL ER diagrams with route-to-table traceability.
- **Dependency Tracking:** Automated vulnerability checks against the package graph.
- **AI RAG Layer:** Talk directly to an AI assistant that possesses full context of your codebase.

## Tech Stack
- **Frontend**: React (Vite), TailwindCSS, Recharts, React Flow (@xyflow/react), Zustand, Socket.io-client
- **Backend**: Node.js, Express, Passport.js (GitHub OAuth)
- **Workers**: BullMQ, Redis (for async processing)
- **Database**: MongoDB (Mongoose)
- **AI**: @google/genai (Gemini 2.5 Flash)

---

## 🛠️ Setup Instructions

### 1. Environment Variables
Create a `.env` file in the root directory (you can copy `.env.example`).
Configure the following keys:

```env
# Server Configuration
PORT=3000
FRONTEND_URL=http://localhost:5173
NODE_ENV=development

# MOCK_MODE bypasses real GitHub API calls for local testing and demoing
MOCK_MODE=true 

# Database & Redis (Run via Docker Compose)
MONGO_URI=mongodb://localhost:27017/gitpulse
REDIS_HOST=localhost
REDIS_PORT=6379

# Authentication (JWT & Session Cookies)
JWT_SECRET=super_secret_jwt_key_change_me
SESSION_SECRET=super_secret_session_key_change_me

# GitHub App Credentials (Required if MOCK_MODE=false)
# 1. Go to GitHub -> Settings -> Developer Settings -> GitHub Apps -> New GitHub App
# 2. Set Homepage URL to http://localhost:5173
# 3. Set Callback URL to http://localhost:3000/api/auth/github/callback
# 4. Generate a Client Secret.
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_WEBHOOK_SECRET=your_webhook_secret

# AI Layer
# Get an API key from Google AI Studio (https://aistudio.google.com/)
GEMINI_API_KEY=your_gemini_api_key
```

### 2. Start Infrastructure (MongoDB & Redis)
Ensure Docker is installed and running, then execute:
```bash
docker-compose up -d
```

### 3. Install Dependencies
This project is structured as a monorepo using npm workspaces. Run the following command from the root directory to install everything:
```bash
npm install
```

### 4. Run the Application
Start the frontend, backend, and worker simultaneously.

```bash
# Terminal 1: Start Backend API
npm run dev -w @gitpulse/api

# Terminal 2: Start Background Worker
npm run dev -w @gitpulse/worker

# Terminal 3: Start Frontend App
npm run dev -w @gitpulse/web
```

### 5. Access the Platform
Navigate to [http://localhost:5173](http://localhost:5173) in your browser.

If `MOCK_MODE=true` is set, you can bypass GitHub login entirely by clicking the **"Try demo workspace"** button on the login screen.

---

*Built with passion by a Senior Full-Stack Engineer.*
