# ⚙️ PipelineOps — CI/CD Intelligence Dashboard

> Real-time CI/CD pipeline monitoring and DevOps intelligence platform  
> **Stack:** React · Node.js · Express · Jenkins · Docker · Kubernetes · AWS EKS · Claude AI

---

## What it does

- 📊 **Live Pipeline Monitoring** — track build status across all services in real time
- 🚀 **Deployment Tracking** — monitor Kubernetes pods, CPU, memory across environments
- 🤖 **AI DevOps Analyst** — ask Claude AI about build failures, optimizations, K8s issues
- 📋 **Live Log Stream** — real-time log aggregation from Jenkins, Kubernetes, and AWS
- ⚡ **Trigger Builds** — kick off pipeline runs via REST API
- 📈 **Build Metrics** — success rate, MTTR, deploy frequency, test coverage

---

## Architecture

```
┌─────────────────────────────────────┐
│   React Frontend Dashboard          │
│   Live updates · AI Analyst         │
└──────────────┬──────────────────────┘
               │ REST API
┌──────────────▼──────────────────────┐
│   Node.js + Express API             │
│   Pipeline CRUD · Metrics · Logs    │
└──────┬───────────────────┬──────────┘
       │                   │
┌──────▼──────┐   ┌────────▼────────┐
│  Jenkins    │   │  AWS EKS        │
│  Pipelines  │   │  Kubernetes     │
└─────────────┘   └─────────────────┘
```

---

## Quick Start

```bash
cd backend
npm install
cp .env.example .env
npm start
```

API runs at **http://localhost:5001**

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/pipelines` | List all pipelines (filter: ?status=failed) |
| GET | `/api/pipelines/:id` | Get single pipeline details |
| POST | `/api/pipelines/trigger` | Trigger a new build |
| GET | `/api/deployments` | Kubernetes deployment status |
| GET | `/api/metrics` | Build stats & success rate |
| GET | `/api/logs` | Live log stream |
| POST | `/api/logs` | Add log entry (Jenkins webhook) |
| GET | `/health` | Health check |

---

## Example API Calls

```bash
# Get all failed pipelines
curl http://localhost:5001/api/pipelines?status=failed

# Trigger a new build
curl -X POST http://localhost:5001/api/pipelines/trigger \
  -H "Content-Type: application/json" \
  -d '{"name":"auth-service","branch":"main","triggeredBy":"manual"}'

# Get metrics
curl http://localhost:5001/api/metrics

# Get production deployments
curl http://localhost:5001/api/deployments?env=production
```

---

## Resume Talking Points

- **"Automated CI/CD pipelines with Jenkins and Git"** → `/api/pipelines/trigger` simulates Jenkins webhook integration, pipeline stage tracking
- **"Deployed on AWS EC2/EKS with Docker and Kubernetes"** → Deployment tracking with pod counts, CPU/memory metrics per service
- **"Docker for containerization mirroring production"** → Dockerfile included, health check endpoint, env-based config
- **"Stayed current with emerging technologies"** → AI DevOps analyst powered by Claude AI for real-time troubleshooting

---

## License
MIT
