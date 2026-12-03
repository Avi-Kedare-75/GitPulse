<div align="center">

# ⚡ DevOpsSec

### **Next-Gen Engineering Intelligence & Codebase Architecture Platform**

Transform any GitHub repository into living architecture diagrams, multi-database ER schemas, churn risk analytics, and context-aware AI intelligence with hybrid cloud and local LLM execution.

[![GitHub License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)
[![React](https://img.shields.io/badge/React-18.x-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-BullMQ-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io/)
[![Ollama](https://img.shields.io/badge/Local_AI-Llama_3-000000?style=flat-square&logo=ollama&logoColor=white)](https://ollama.ai/)
[![Google Gemini](https://img.shields.io/badge/Cloud_AI-Gemini_Flash-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md)

[Explore Features](#-key-features) • [Architecture](#-system-architecture) • [Quickstart](#-quickstart) • [AI Engine](#-dual-tier-ai-engine) • [Tech Stack](#-technology-stack)

<br/>

<p align="center">
  <img src="./assets/screenshots/overview.png" alt="DevOpsSec Engineering Intelligence Overview Dashboard" width="100%" />
</p>

</div>

---

## 🌟 Overview

Modern software repositories grow fast. As dependencies multiply, teams change, and architectures evolve, understanding the true state of your codebase becomes increasingly difficult.

**DevOpsSec** is an open-source **Engineering Intelligence Layer** that connects to your GitHub repositories and automatically reverse-engineers:
- **Interactive Service & Component Topography** via dynamic DAG dependency graphs.
- **Multi-Database Architecture & Models** (MongoDB Mongoose schemas, Redis caching layers, SQL models).
- **Git Churn & Hotspot Risk Analytics** calculated from real commit frequencies and complexity metrics.
- **Context-Aware AI Assistant** backed by persistent MongoDB memory, automated guardrails, and hybrid **Google Gemini Cloud + Local Ollama (Llama 3)** fallback execution.

---

## ✨ Key Features & Visual Walkthrough

### 📊 1. Comprehensive Engineering Dashboard & Real Health Scores
Get instant visibility into PR cycle time, review turnaround, stale PR alerts, and weekly commit throughput without manual configuration.

<p align="center">
  <img src="./assets/screenshots/overview.png" alt="Engineering Health & Telemetry Dashboard" width="100%" />
</p>

- **Dynamic Health Scoring**: Computed from real repository commit frequency and dependency vulnerability posture.
- **Velocity Metrics**: Track cycle times, review duration, and PR SLAs.

---

### 🧠 2. Living Architecture & Codebase Map
Visually explore full-stack service boundaries, client routes, API controllers, and database nodes with automated DAG graph layout.

<p align="center">
  <img src="./assets/screenshots/codebase.png" alt="Interactive ReactFlow Architecture Graph" width="100%" />
</p>

- **Interactive Canvas**: Drag, zoom, and inspect file nodes built with **ReactFlow** and **Dagre** layout engine.
- **Directional Dependency Flows**: Trace pathways from presentation components to controllers, schemas, and worker processors.
- **Hotspot Risk Matrix**: Pinpoint high-churn, complex files before they lead to regressions.

---

### 🗄️ 3. Multi-Database Architecture & ER Schema Extraction
Automatically discover and visualize document schemas, relational models, and caching layers directly from source manifests.

<p align="center">
  <img src="./assets/screenshots/database.png" alt="Multi-Database ER Schema Visualizer" width="100%" />
</p>

- **Unified Multi-Engine Topology**: Inspect MongoDB (Mongoose collections), Redis namespaces, and SQL tables side-by-side.
- **Live Field Traceability**: Discover collection attributes, field types, indexes, and entity relations automatically.

---

### 📦 4. Package Security & Semver Drift Audit
Keep your dependency tree compliant and safe with automated vulnerability discovery.

<p align="center">
  <img src="./assets/screenshots/dependencies.png" alt="Dependency Vulnerability and Semver Drift Audit" width="100%" />
</p>

- **Vulnerability Breakdown**: Immediate CVE threat categorization across production and development dependencies.
- **Semver Lag Tracking**: Visual indicator of outdated versions and available security updates.

---

### 🤖 5. Context-Aware AI Assistant (Cloud + Local Llama 3)
Ask complex architectural, schema, or refactoring questions and receive answers backed by persistent MongoDB memory.

<p align="center">
  <img src="./assets/screenshots/ai-insights.png" alt="DevOpsSec AI Assistant with Llama 3" width="100%" />
</p>

- **Dual-Tier Execution**: Primary Google Gemini Flash with automatic failover to local **Ollama Llama 3** when cloud quotas expire (HTTP 429).
- **Persistent Chat History**: All messages saved to MongoDB and rehydrated upon reload.
- **Zero-Latency Guardrails**: Built-in pre-filter intercepts off-topic math (`2+2`) and generic trivia in **< 15ms**, saving compute.
- **Prompt Suggestions**: Clickable engineering chips (`Tech Stack`, `Database Models`, `Code Hotspots`) for rapid queries.

---

### 🔐 6. Frictionless Onboarding & Demo Workspace
Explore with one click without needing to configure personal GitHub tokens.

<p align="center">
  <img src="./assets/screenshots/login.png" alt="DevOpsSec Modern Login & Demo Onboarding" width="100%" />
</p>

---

## 🏗️ System Architecture

```mermaid
graph TD
    subgraph Client ["Client Tier (apps/web)"]
        UI["React 18 + Vite SPA"]
        RF["ReactFlow Architecture Graph"]
        RC["Recharts Engineering Analytics"]
        ChatUI["Persistent AI Chat Interface"]
    end

    subgraph Gateway ["API Gateway (apps/api)"]
        Express["Express.js Server (Port 3000)"]
        Auth["Passport.js GitHub OAuth & JWT"]
        Guard["Zero-Latency Scope Guardrails"]
        RepoCtrl["Repository & AST Controller"]
    end

    subgraph Workers ["Async Engine (apps/worker)"]
        BullMQ["BullMQ Distributed Queue"]
        Sync["Octokit Repo Ingestion & AST Parser"]
        Metrics["Git Churn & Health Calculator"]
    end

    subgraph Storage ["Persistence & Caching"]
        Mongo[("MongoDB (Port 27017)<br/>Repositories, Chat, Metrics")]
        Redis[("Redis (Port 6379)<br/>BullMQ Queue & L2 Cache")]
    end

    subgraph AI ["Dual-Tier Intelligence Engine"]
        Gemini["Google Gemini Cloud API"]
        Ollama["Local Ollama (Llama 3 / 127.0.0.1:11434)"]
        RAG["Contextual Heuristic Synthesizer"]
    end

    UI -->|REST / CORS| Express
    Express --> Auth
    Express --> Guard
    Express --> RepoCtrl
    RepoCtrl --> Mongo
    RepoCtrl --> BullMQ
    BullMQ --> Redis
    BullMQ --> Sync
    Sync --> Mongo
    Guard --> AI
    AI --> Gemini
    Gemini -.->|Quota Exceeded / Offline| Ollama
    Ollama -.->|Fallback| RAG
    AI --> Mongo
```

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend App** | React 18, Vite, Tailwind CSS, `@xyflow/react` (ReactFlow), Recharts, Lucide Icons |
| **Backend API** | Node.js, Express.js, Passport.js (GitHub OAuth), Octokit REST, JWT Authorization |
| **Background Workers** | BullMQ, Redis (ioredis), Async Worker Pool |
| **Persistence** | MongoDB (Mongoose ODM), Redis L2 Cache |
| **Cloud Intelligence** | Google Gemini Generative AI (`@google/genai`) |
| **Local Intelligence** | Ollama Engine (`llama3.2:1b` on `127.0.0.1:11434` / RTX 3050 GPU optimized) |
| **Monorepo Tooling** | NPM Workspaces, Concurrently, Docker Compose |

---

## 🚀 Quickstart

### Prerequisites
- **Node.js** v18+ and **npm** v9+
- **MongoDB** running locally on port `27017` (or Docker)
- *(Optional for Background Queue)* **Redis** on port `6379`
- *(Optional for Local AI)* [Ollama](https://ollama.ai/) with `llama3.2:1b` installed (`ollama run llama3.2:1b`)

### 1. Clone the Repository
```bash
git clone https://github.com/Phenomenals/DevOpsSec.git
cd DevOpsSec
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the root directory:
```bash
cp .env.example .env
```

Configure your environment settings:
```env
# Application
PORT=3000
FRONTEND_URL=http://localhost:5173
API_URL=http://localhost:3000
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d

# Databases
MONGO_URI=mongodb://localhost:27017/gitpulse
REDIS_HOST=localhost
REDIS_PORT=6379

# GitHub Integration
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_CALLBACK_URL=http://localhost:3000/api/auth/github/callback
GITHUB_PAT=your_github_personal_access_token # For public guest exploration

# AI Configuration
GEMINI_API_KEY=your_gemini_api_key           # From Google AI Studio
OLLAMA_MODEL=llama3.2:1b                     # Local fallback model (optimized for 4GB VRAM)
```

### 3. Install Monorepo Dependencies
```bash
npm install
```

### 4. Run Locally
Start all three services concurrently or in separate terminals:

```bash
# Terminal 1: Backend API
npm run dev -w @gitpulse/api

# Terminal 2: Background Worker
npm run dev -w @gitpulse/worker

# Terminal 3: Frontend Web Client
npm run dev -w @gitpulse/web
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

> **Tip:** You can click **"Try demo workspace"** on the login page to immediately explore pre-indexed repository telemetry without configuring GitHub OAuth!

---

## 🛡️ Dual-Tier AI Engine & Guardrails

DevOpsSec implements a fault-tolerant, hybrid architecture for codebase queries:

1. **Primary Cloud Tier:** Uses Google Gemini Flash for sub-second cloud inference.
2. **Local Fallback Tier:** If cloud rate limits or quota limits (HTTP 429) occur, DevOpsSec automatically routes the request to your local **Ollama** daemon running `llama3.2:1b` over `127.0.0.1:11434` (optimized to run on NVIDIA RTX 3050 GPUs).
3. **Pre-Guardrail Interceptor:**
   - Detects pure arithmetic (`2+2`, `5*10`), trivia, or spam requests before they reach the model.
   - Refuses off-topic prompts in **< 15ms** without consuming compute or tokens.
   - For mixed questions (e.g. *"what is this repo and 2+2"*), strictly answers the engineering query while rejecting the out-of-scope math.
4. **MongoDB Chat Memory:** All prompt/response pairs are stored per `repoId` and automatically hydrated whenever you return to the repository.

---

## 📁 Repository Structure

```
GitPulse/
├── apps/
│   ├── web/                    # React 18 SPA (Vite + Tailwind + ReactFlow)
│   │   ├── src/
│   │   │   ├── pages/          # Overview, Engineering, Codebase, Database, Insights
│   │   │   └── components/     # UI Design System, Sidebar, Navigation
│   │   └── package.json
│   ├── api/                    # Express REST API Gateway
│   │   ├── src/
│   │   │   ├── controllers/    # AI, Repos, Auth, Webhooks
│   │   │   ├── models/         # User, Repository, ChatMessage, Analysis
│   │   │   └── routes/         # Express endpoint definitions
│   │   └── package.json
│   └── worker/                 # BullMQ Background Processing Service
│       ├── src/
│       │   ├── processors/     # Git churn & dependency ingestion
│       │   └── config/         # Redis connection & retry strategy
│       └── package.json
├── packages/
│   └── shared/                 # Shared Gemini Client & Ollama Engine
├── docker-compose.yml          # Container configuration for Mongo & Redis
├── package.json                # Monorepo root configuration
└── README.md                   # Documentation
```

---

## 🤝 Contributing

Contributions make the open-source community an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for more information.

---

<div align="center">

Developed with ❤️ by **Phenomenals**

⭐ **If you find DevOpsSec helpful, please consider giving it a star on GitHub!** ⭐

</div>
