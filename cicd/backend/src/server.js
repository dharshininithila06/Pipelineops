require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");

const app = express();
app.use(cors());
app.use(express.json());

/* ─── IN-MEMORY DATA STORE ───────────────────────────────────
   Mirrors a PostgreSQL schema. In production: use Sequelize + RDS.
──────────────────────────────────────────────────────────────── */
let pipelines = [
  { id: "p1", name: "frontend-service", branch: "main", status: "success", duration: 154, triggeredBy: "push", commit: "a3f9c2d", message: "feat: add dark mode toggle", stages: ["checkout","install","test","build","deploy"], currentStage: 4, coverage: 94, createdAt: new Date(Date.now() - 2*60*1000).toISOString() },
  { id: "p2", name: "auth-service", branch: "main", status: "running", duration: 72, triggeredBy: "push", commit: "b7e1a4f", message: "fix: JWT token expiry bug", stages: ["checkout","install","test","build","deploy"], currentStage: 2, coverage: 88, createdAt: new Date(Date.now() - 60*1000).toISOString() },
  { id: "p3", name: "payment-service", branch: "feature/stripe", status: "failed", duration: 58, triggeredBy: "pr", commit: "c2d8b3e", message: "refactor: payment gateway", stages: ["checkout","install","test","build","deploy"], currentStage: 2, coverage: 76, createdAt: new Date(Date.now() - 5*60*1000).toISOString() },
  { id: "p4", name: "api-gateway", branch: "main", status: "success", duration: 190, triggeredBy: "schedule", commit: "d4f7a1b", message: "perf: reduce cold start time", stages: ["checkout","install","test","build","deploy"], currentStage: 4, coverage: 91, createdAt: new Date(Date.now() - 12*60*1000).toISOString() },
];

let deployments = [
  { id: "d1", env: "production", service: "frontend-service", version: "v2.4.1", status: "healthy", replicas: 3, readyReplicas: 3, cpu: 42, memory: 67, uptime: 99.98 },
  { id: "d2", env: "staging", service: "auth-service", version: "v1.9.3", status: "deploying", replicas: 3, readyReplicas: 2, cpu: 78, memory: 54, uptime: 99.95 },
  { id: "d3", env: "production", service: "api-gateway", version: "v3.1.0", status: "healthy", replicas: 5, readyReplicas: 5, cpu: 31, memory: 45, uptime: 99.99 },
];

let metrics = { totalBuilds: 142, successRate: 95.2, failedBuilds: 7, deployments: 38, avgBuildTime: 192 };

let logs = [
  { id: uuidv4(), level: "INFO", service: "jenkins", msg: "Pipeline p1 frontend-service:main — SUCCESS", ts: new Date(Date.now() - 2*60*1000).toISOString() },
  { id: uuidv4(), level: "INFO", service: "k8s", msg: "Pod frontend-service-7d4f8c-xkp2l — Running", ts: new Date(Date.now() - 90*1000).toISOString() },
  { id: uuidv4(), level: "ERROR", service: "jenkins", msg: "Pipeline p3 payment-service — FAILED at stage [test]", ts: new Date(Date.now() - 5*60*1000).toISOString() },
  { id: uuidv4(), level: "WARN", service: "aws", msg: "CPU usage on prod-node-3 at 78%", ts: new Date(Date.now() - 60*1000).toISOString() },
];

/* ─── ROUTES ──────────────────────────────────────────────── */

// GET all pipelines (with optional status filter)
app.get("/api/pipelines", (req, res) => {
  const { status, branch } = req.query;
  let result = [...pipelines];
  if (status) result = result.filter(p => p.status === status);
  if (branch) result = result.filter(p => p.branch === branch);
  res.json({ success: true, total: result.length, pipelines: result });
});

// GET single pipeline
app.get("/api/pipelines/:id", (req, res) => {
  const pipeline = pipelines.find(p => p.id === req.params.id);
  if (!pipeline) return res.status(404).json({ error: "Pipeline not found." });
  res.json({ success: true, pipeline });
});

// POST trigger a new pipeline build
app.post("/api/pipelines/trigger", (req, res) => {
  const { name, branch = "main", triggeredBy = "manual" } = req.body;
  if (!name) return res.status(400).json({ error: "Pipeline name required." });

  const pipeline = {
    id: `p${uuidv4().slice(0,6)}`,
    name, branch,
    status: "queued",
    duration: 0,
    triggeredBy,
    commit: Math.random().toString(36).slice(2,9),
    message: `Manual trigger by ${triggeredBy}`,
    stages: ["checkout","install","test","build","deploy"],
    currentStage: 0,
    coverage: 0,
    createdAt: new Date().toISOString(),
  };
  pipelines.unshift(pipeline);
  metrics.totalBuilds++;

  // Simulate pipeline progressing
  let stage = 0;
  const interval = setInterval(() => {
    const p = pipelines.find(x => x.id === pipeline.id);
    if (!p) { clearInterval(interval); return; }
    if (stage < 5) {
      p.status = "running";
      p.currentStage = stage;
      p.duration += Math.floor(Math.random() * 30) + 10;
      stage++;
    } else {
      p.status = Math.random() > 0.15 ? "success" : "failed";
      p.currentStage = 4;
      p.coverage = Math.floor(Math.random() * 20) + 78;
      if (p.status === "success") metrics.deployments++;
      else metrics.failedBuilds++;
      clearInterval(interval);
    }
  }, 3000);

  res.status(201).json({ success: true, pipeline });
});

// GET deployments
app.get("/api/deployments", (req, res) => {
  const { env } = req.query;
  let result = [...deployments];
  if (env) result = result.filter(d => d.env === env);
  res.json({ success: true, deployments: result });
});

// GET metrics / stats
app.get("/api/metrics", (req, res) => {
  const successPipelines = pipelines.filter(p => p.status === "success").length;
  const failedPipelines = pipelines.filter(p => p.status === "failed").length;
  res.json({
    success: true,
    metrics: {
      ...metrics,
      successRate: Math.round((successPipelines / Math.max(pipelines.length, 1)) * 1000) / 10,
      activePipelines: pipelines.filter(p => p.status === "running").length,
      queuedPipelines: pipelines.filter(p => p.status === "queued").length,
    }
  });
});

// GET logs (with pagination)
app.get("/api/logs", (req, res) => {
  const { limit = 50, level } = req.query;
  let result = [...logs].reverse();
  if (level) result = result.filter(l => l.level === level);
  res.json({ success: true, logs: result.slice(0, parseInt(limit)) });
});

// POST add a log entry (called by Jenkins webhooks)
app.post("/api/logs", (req, res) => {
  const { level = "INFO", service = "jenkins", msg } = req.body;
  if (!msg) return res.status(400).json({ error: "msg required." });
  const log = { id: uuidv4(), level, service, msg, ts: new Date().toISOString() };
  logs.push(log);
  if (logs.length > 500) logs = logs.slice(-500); // Keep last 500
  res.status(201).json({ success: true, log });
});

// GET health
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "pipelineops-api",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.use((req, res) => res.status(404).json({ error: "Route not found." }));

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════╗
║       PIPELINEOPS API — RUNNING                  ║
╠══════════════════════════════════════════════════╣
║  Health:     http://localhost:${PORT}/health        ║
║  Pipelines:  http://localhost:${PORT}/api/pipelines ║
║  Metrics:    http://localhost:${PORT}/api/metrics   ║
║  Logs:       http://localhost:${PORT}/api/logs      ║
╚══════════════════════════════════════════════════╝
  `);
});
