# Sarthi AI — Project Documentation

**From Raw Data to Responsible Decisions.**

| Field | Value |
|---|---|
| Project name | Sarthi AI |
| Alternate name in planning docs | NitiDrishti (`.github/context.md`) |
| Version | `0.1.0` (`package.json`) |
| Category | AI governance intelligence / agricultural data analytics platform |
| Documentation date | 5 October 2026 |
| Documentation basis | Static analysis of 58 first-party source files (8,791 LOC) + executed verification (§6) |
| Repository state | Not a Git repository — no commit history available |

> **Scope note.** This document describes what the code **actually does**. Where marketing or planning documents (`.github/context.md`, `DASHBOARD_PLAN.md`, landing-page copy) describe capability that is not implemented, the gap is recorded explicitly in §5.3 and §6.3 rather than repeated as fact.

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [System Analysis & Requirements](#2-system-analysis--requirements)
3. [System Design](#3-system-design)
4. [Technology & Implementation](#4-technology--implementation)
5. [Modules & Features](#5-modules--features)
6. [Testing & Results](#6-testing--results)
7. [References](#7-references)
8. [Appendix A — Complete File Inventory](#appendix-a--complete-file-inventory)

---

# 1. Introduction

## 1.1 Purpose

Sarthi AI is a web application that ingests a CSV file of administrative/agricultural data, computes a deterministic statistical profile of it, asks a large language model to interpret that profile into plain-language governance insight, produces a hash-certified report, and lets anyone verify that report's authenticity from a QR code or public URL.

The distinguishing feature of the system is not the analytics — any spreadsheet can compute a mean. It is the **certification layer**: every generated report is fingerprinted with a SHA-256 hash, and a public verification endpoint re-computes that hash on demand. As `DASHBOARD_PLAN.md:392-404` frames it:

> Most AI tools explain data. Very few verify it.

## 1.2 Problem Statement

`.github/context.md:7-50` identifies three failure modes in Indian public administration data handling:

| # | Problem | Description in source | How the system addresses it |
|---|---|---|---|
| 1 | **Data overload** | "CSV files with thousands of rows and unclear trends" | Automated statistics, moving averages, forecast (§3.5) |
| 2 | **No intelligence layer** | "Existing tools show charts. They don't explain: *why* something happened, *what to do next*, *what will happen if we intervene*" | AI interpretation, KPI explanations, what-if simulation (§5) |
| 3 | **Lack of trust & integrity** | "No explainability, no anomaly guardrails, no tamper-proof reporting, no multilingual accessibility" | Z-score anomaly flagging, SHA-256 certification, 6-language Q&A |

## 1.3 Product Vision

From `.github/context.md:52-60`:

> "A sovereign AI-powered policy intelligence engine that converts messy administrative datasets into verified, multilingual, and actionable governance insights. It is not a dashboard. It is a decision-support AI system for public officers."

**Tagline:** *"From Raw data to responsible decisions."* (`app/layout.tsx:17`)

**Core flow** (`DASHBOARD_PLAN.md:17-20`):

```
Upload → Analyze → Explain → Certify → Verify
```

## 1.4 Target Users

### Primary persona — District Magistrate / Collector
- Oversees 20+ departments
- Reviews weekly scheme progress
- Needs quick executive briefs
- Works under time pressure

### Secondary personas
- Departmental officers: agriculture, health, education, revenue
- Farmers (via the "Kisan AI" surface)

### Implemented user model
Authentication is **not implemented**. A single hardcoded identity is used by every request:

```ts
// lib/mockUser.ts:11-16
export const MOCK_USER: MockUser = {
  id: "mock-user-001",
  name: "Demo User",
  email: "demo@sarthi.ai",
  planType: "pro",
};
```

Because every collection query filters on `userId: MOCK_USER.id`, **all visitors to a deployed instance share one account and see each other's datasets and reports.**

## 1.5 MVP Scope Boundary

`DASHBOARD_PLAN.md:370-372` states the MVP deliberately limits itself to:

> Upload → Analyze → Simulate → Summarize → Certify

Deferred to roadmap (`DASHBOARD_PLAN.md:356-364`): NDAP integration, LGD code mapping, sovereign cloud deployment, cross-state deployment, DPI integration.

---

# 2. System Analysis & Requirements

## 2.1 Functional Requirements

Each requirement is traced to its implementing file. All 18 HTTP handlers are accounted for.

| ID | Requirement | Implementation | File (LOC) |
|---|---|---|---|
| **FR-01** | Accept a CSV upload with a category label and persist it | `POST /api/upload` — multipart parse, `.csv` extension check, insert into `datasets` | `app/api/upload/route.ts` (80) |
| **FR-02** | Compute deterministic analytics asynchronously after upload | Fire-and-forget `POST` to Python `/process` | `app/api/upload/route.ts:57-63` |
| **FR-03** | List the current user's datasets without exposing raw CSV | `GET /api/datasets`, projection `{csvContent: 0}`, sort desc, limit 50 | `app/api/datasets/route.ts` (31) |
| **FR-04** | Retrieve a single dataset's detail | `GET /api/datasets/[id]` | `app/api/datasets/[id]/route.ts` (56) |
| **FR-05** | Delete a dataset | `DELETE /api/datasets/[id]` | `app/api/datasets/[id]/route.ts` (35-56) |
| **FR-06** | Generate an AI narrative interpretation of a dataset | `POST /api/datasets/[id]/interpret` — Groq `llama-3.3-70b-versatile`, JSON mode, temp 0.4 | `app/api/datasets/[id]/interpret/route.ts` (146) |
| **FR-07** | Answer free-form questions about a dataset in 6 Indian languages | `POST /api/datasets/[id]/chat` — history window of last 8 turns, temp 0.5, max 300 tokens | `app/api/datasets/[id]/chat/route.ts` (81) |
| **FR-08** | Explain an individual KPI in plain English | `POST /api/datasets/[id]/explain-kpi` — 4 prompt templates, temp 0.5, max 240 tokens | `app/api/datasets/[id]/explain-kpi/route.ts` (118) |
| **FR-09** | Run parameterised what-if simulation | `POST /api/datasets/[id]/simulate` — proxies to Python `/simulate`, then Groq narrative | `app/api/datasets/[id]/simulate/route.ts` (100) |
| **FR-10** | Link a farmer record to a dataset | `POST /api/datasets/[id]/link-farmer` | `app/api/datasets/[id]/link-farmer/route.ts` (6-52) |
| **FR-11** | Unlink a farmer from a dataset | `DELETE /api/datasets/[id]/link-farmer` — `$unset` | `app/api/datasets/[id]/link-farmer/route.ts` (54-71) |
| **FR-12** | Produce a hash-certified report from an analysed dataset | `POST /api/datasets/[id]/report` — snapshot, SHA-256, QR, certificate | `app/api/datasets/[id]/report/route.ts` (125) |
| **FR-13** | Look up a farmer by Aadhaar number | `GET /api/farmer/[aadhaar]` — in-memory mock, digits stripped | `app/api/farmer/[aadhaar]/route.ts` (20) |
| **FR-14** | Fetch live weather for a coordinate | `GET /api/farmer/weather` — Open-Meteo, 7-day, `revalidate: 1800` | `app/api/farmer/weather/route.ts` (70) |
| **FR-15** | Generate a full farm advisory | `POST /api/farmer/insights` — Groq JSON, temp 0.45 | `app/api/farmer/insights/route.ts` (117) |
| **FR-16** | Answer a spoken farmer question | `POST /api/farmer/voice-advisory` — Hindi/English system prompt, temp 0.5, max 300 tokens | `app/api/farmer/voice-advisory/route.ts` (74) |
| **FR-17** | List certified reports | `GET /api/reports` — excludes base64 QR and moving averages, limit 50 | `app/api/reports/route.ts` (28) |
| **FR-18** | Verify a report's integrity publicly | `GET /api/verify/[reportId]` — recomputes hash, returns 6 public fields | `app/api/verify/[reportId]/route.ts` (39) |

### Supporting Python service endpoints

| ID | Requirement | Implementation | File |
|---|---|---|---|
| **FR-19** | Health probe | `GET /health` → `{"status":"ok","service":"sarthi-analytics"}` | `python-service/main.py:183-185` |
| **FR-20** | Compute and persist analytics for a dataset ID | `POST /process` | `python-service/main.py:188-232` |
| **FR-21** | Recompute analytics with user-supplied parameters, no persistence | `POST /simulate` | `python-service/main.py:242-322` |

## 2.2 Non-Functional Requirements

| ID | Category | Requirement | Implementation status |
|---|---|---|---|
| **NFR-01** | Integrity | Report content must be tamper-evident | **Met** — SHA-256 over a stored `hashPayload` (`lib/hash.ts:7-10`) |
| **NFR-02** | Integrity | Immutability of issued reports | **Partial** — snapshot is frozen by convention; MongoDB documents remain mutable and no DB-level protection exists (§6.3 D-03) |
| **NFR-03** | Accessibility | Rural language support (speech + text) | **Met** — 6 locales via browser Web Speech API (`app/hooks/useTTS.ts:5-12`) |
| **NFR-04** | Performance | Fast upload response | **Met** — analytics deferred, upload returns `201` immediately (`app/api/upload/route.ts:57-72`) |
| **NFR-05** | Performance | Weather caching | **Met** — `next: { revalidate: 1800 }` (`app/api/farmer/weather/route.ts:27`) |
| **NFR-06** | Security | API keys must never reach the browser | **Met** — `GROQ_API_KEY` referenced only in server route handlers and the Python service |
| **NFR-07** | Security | Raw CSV must not be returned to the client | **Met** — `csvContent` projected out on every dataset read |
| **NFR-08** | Security | Authentication & authorisation | **Not met** — no auth layer exists; `MOCK_USER` is hardcoded (§6.3 D-18) |
| **NFR-09** | Security | PII minimisation on public endpoints | **Partial** — `/api/verify` limits fields but still publishes owner name and dataset name (§6.3 D-13) |
| **NFR-10** | Portability | Cross-origin access to the Python service | **Constrained** — CORS hardcoded to `http://localhost:3000` (`python-service/main.py:36-42`), blocking any non-localhost deployment |
| **NFR-11** | Input validation | Reject malformed requests | **Not met** — no schema validation library on any POST body (§6.3 D-06) |
| **NFR-12** | Observability | Logging and monitoring | **Minimal** — `console.error` on catch paths only; no structured logging, metrics, or tracing |
| **NFR-13** | Maintainability | Type safety | **Partial** — `strict: true` in `tsconfig.json:10`, but 9 `@typescript-eslint/no-explicit-any` suppressions across API routes |
| **NFR-14** | Test coverage | Automated regression tests | **Not met** — zero project test files (§6.1) |

## 2.3 Data Requirements

### Input constraints (enforced)

| Constraint | Rule | Enforced at |
|---|---|---|
| File format | Filename must end with `.csv` | `app/api/upload/route.ts:20-25`, `app/dashboard/upload/page.tsx:28-31` |
| Category | One of 8 values, chosen client-side before upload is enabled | `app/dashboard/upload/page.tsx:6-15`, disabled button at `:175` |
| File size | **No limit enforced** — `fileSize` recorded, never checked | `app/api/upload/route.ts:43` |
| Encoding | Assumed UTF-8 | — |

### Dataset categories

`agricultural`, `health`, `education`, `finance`, `infrastructure`, `environment`, `social`, `general` — defined in `app/dashboard/upload/page.tsx:6-15`, typed as `DatasetCategory` in `types/index.ts:76-84`.

Category `agricultural` conditionally renders the Kisan AI panel (`app/dashboard/datasets/[id]/page.tsx:181`).

### Column-type inference rules (Python, `python-service/main.py`)

| Property | Rule | Line |
|---|---|---|
| Column names | Whitespace-stripped | 64 |
| Numeric columns | `df.select_dtypes(include=[np.number])` | 86 |
| Date column | First column where >50% of values parse as dates | 71-83 |
| Anomaly eligibility | ≥10 non-null values required per column | 123 |
| Forecast eligibility | ≥5 non-null values in the first numeric column | 154 |
| Moving-average eligibility | ≥7 non-null values | 116 |

## 2.4 Assumptions

1. The **first** numeric column in CSV order is the "primary" metric — used for growth %, forecast, and simulation. Column order therefore determines meaning.
2. Rows are already chronologically ordered for growth % and forecast to be meaningful. The code does not sort by date.
3. `districts`/region columns for cross-region comparison are **not** implemented, despite `.github/context.md:138` claiming "underperforming regions".
4. MongoDB Atlas (or local MongoDB) is reachable from both the Next.js server and the Python service.
5. A Groq API key with access to `llama-3.3-70b-versatile` is available.

## 2.5 Out of Scope (per `README.md:259-262`)

- Authentication
- PDF export (planned in `DASHBOARD_PLAN.md:385`, not implemented)
- Multi-tenancy
- Row-level record storage (`records` collection in `DASHBOARD_PLAN.md:199-207`, not implemented)
- Non-CSV ingestion
- Live news retrieval

---

# 3. System Design

## 3.1 Architecture

The system is a three-tier web application with an asynchronous analytics worker.

```
┌──────────────────────────────────────────────────────────────────────┐
│  TIER 1 — CLIENT (Browser)                                           │
│  Next.js App Router, React 19, React Server/Client Components        │
│                                                                      │
│  Landing (/)  ·  Dashboard (/dashboard/*)  ·  Public (/verify, /report)│
│  Recharts visualisation  ·  Web Speech API (STT + TTS)               │
└───────────────────────────┬──────────────────────────────────────────┘
                            │  HTTPS  ·  fetch()  ·  multipart/form-data
                            ▼
┌──────────────────────────────────────────────────────────────────────┐
│  TIER 2 — APPLICATION SERVER (Node.js / Next.js Route Handlers)       │
│                                                                      │
│  /api/upload          validate CSV, insert document, trigger worker   │
│  /api/datasets/*      CRUD, ownership filter (MOCK_USER)              │
│  /api/datasets/*/interpret|chat|explain-kpi   ──► Groq LLM          │
│  /api/datasets/*/simulate  ──► proxy to Python /simulate ──► Groq    │
│  /api/datasets/*/report     snapshot ──► SHA-256 ──► QR data-URL      │
│  /api/farmer/*       mock identity, Open-Meteo proxy, Groq advisory   │
│  /api/reports, /api/verify   archive and public integrity check      │
│                                                                      │
│  lib/hash.ts   SHA-256      lib/qr.ts   qrcode → base64 PNG          │
│  lib/mongodb.ts  cached MongoClient (global singleton in dev)        │
└──────────┬────────────────────────────────────┬──────────────────────┘
           │                                    │
           │ PyMongo                            │ fetch()
           ▼                                    ▼
┌──────────────────────────────┐   ┌────────────────────────────────────┐
│  MongoDB  db = "sarthi-ai"   │◄──┤  TIER 3 — PYTHON ANALYTICS ENGINE  │
│  ├─ datasets   (CSV + stats) │   │  FastAPI + Uvicorn  ·  :8000      │
│  ├─ reports    (snapshots)   │   │  pandas · NumPy · SciPy            │
│  └─ users      (planned)    │   │                                    │
└──────────────────────────────┘   │  GET  /health                     │
                                   │  POST /process   → persist stats   │
                                   │  POST /simulate  → ephemeral      │
                                   └────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│  EXTERNAL SERVICES                                                   │
│  Groq API          llama-3.3-70b-versatile  (all LLM inference)     │
│  Open-Meteo        api.open-meteo.com/v1/forecast  (free, no key)    │
└──────────────────────────────────────────────────────────────────────┘
```

### Key architectural decisions

| Decision | Rationale | Trade-off |
|---|---|---|
| AI used for **interpretation only**, never computation | Analytics stay reproducible and auditable (`DASHBOARD_PLAN.md:53-72`) | Interpretation is non-deterministic |
| Analytics in a **separate Python service** | NumPy/SciPy/pandas ecosystem unavailable in pure JS | Adds network hop + a second deployment to run |
| Fire-and-forget processing | Keeps upload latency at ~0 (`app/api/upload/route.ts:56`) | No retry, no job queue, race conditions (§6.3 D-07) |
| Report stores its own **full snapshot** | Report stays valid even if the dataset is later deleted | Document size grows with analytics payload |
| Hash recomputed at **verification time** rather than stored-only | Tamper evidence for the stored payload | Requires database read on every verify |
| Browser-native STT/TTS | No third-party voice service, no cost, works offline for TTS | Chrome/Edge only; STT needs network |

## 3.2 Component Map

```
app/
├── layout.tsx (34)                        Root layout, Inter + Geist Mono fonts, metadata
├── page.tsx (25)                          Landing page — composes 10 marketing sections
├── globals.css (54)                       Tailwind v4 import, design tokens, 4 keyframes
│
├── components/                            ── LANDING (10 files, 469 lines)
│   ├── Navbar.tsx (55)                    GovernmentPartners.tsx (33)
│   ├── Hero.tsx (80)                      Problem.tsx (67)
│   ├── Features.tsx (49)                  HowItWorks.tsx (52)
│   ├── Comparison.tsx (57)                UseCases.tsx (71)
│   └── CTA.tsx (36)                       Footer.tsx (49)
│
├── components/dashboard/                  ── DASHBOARD UI (11 files, 3332 lines)
│   ├── Sidebar.tsx (157)                  Navigation shell (220px fixed)
│   ├── KPICards.tsx (355)                 4 KPI cards, sparklines, AI explanation modal
│   ├── SchemaPanel.tsx (271)              Per-column type, null %, cardinality, samples
│   ├── AnalyticsChart.tsx (278)           Line / Area / Bar / Pie, anomaly ReferenceDots
│   ├── AIInsightPanel.tsx (229)           Tabbed AI output + confidence ring
│   ├── AnomalyTable.tsx (89)              Row-level anomaly flags
│   ├── SimulationPanel.tsx (338)          3 sliders → /simulate → before/after
│   ├── NewsCorrelation.tsx (200)          "Why did this happen?" factor cards
│   ├── DatasetChatbot.tsx (256)           Multilingual Q&A drawer
│   ├── FarmerLinkPanel.tsx (997)          Self-contained Kisan AI: schemes + weather + voice
│   └── Pagination.tsx (82)
│
├── dashboard/                             ── 10 pages, 2465 lines
│   ├── layout.tsx (21)                    Sidebar + 220px main offset
│   ├── page.tsx (63)                      Dashboard home
│   ├── upload/page.tsx (209)              8-category picker + drag-drop
│   ├── datasets/page.tsx (209)            Dataset grid
│   ├── datasets/[id]/page.tsx (272)       Analysis workspace
│   ├── datasets/[id]/generate-report/page.tsx (178)
│   ├── reports/page.tsx (119)             Report archive
│   ├── verify/page.tsx (486)              Authenticated verify console + quick-verify
│   ├── farmer/page.tsx (890)              Standalone Kisan AI portal
│   └── settings/page.tsx (18)             ⚠ Stub only
│
├── report/[reportId]/page.tsx (250)       Public certificate view
├── verify/[reportId]/page.tsx (159)       Public verification result
│
├── hooks/                                 ── 2 files, 159 lines
│   ├── useSTT.ts (100)                    SpeechRecognition wrapper, 5 error messages
│   └── useTTS.ts (59)                     speechSynthesis wrapper + 6-language registry
│
└── api/                                   ── 16 route files, 1185 lines (see §2.1)

lib/          ── 5 files, 186 lines     types/index.ts  ── 146 lines
python-service/main.py ── 327 lines
```

## 3.3 Data Model

### TypeScript contracts — `types/index.ts` (146 lines)

```ts
// types/index.ts:14
export type DatasetStatus = "processing" | "analyzed" | "completed" | "failed";

export interface Anomaly {            // :37
  rowIndex: number; column: string;
  value: number; zScore: number; label: string;
}

export interface ForecastPoint {      // :45
  period: number; value: number; label: string;
}

export interface Analytics {          // :16
  totalRecords: number;
  dateRange: { min: string; max: string } | null;
  columns: string[];
  numericSummary: Record<string, {
    mean: number; variance: number; min: number; max: number; stdDev: number;
  }>;
  growthPercent: number | null;
  movingAverages: Record<string, number[]>;
  anomalies: Anomaly[];
  riskScore: number;
  forecast: ForecastPoint[];
}

export interface AIReport {           // :51
  executiveSummary: string;
  insightHighlights: string[];
  anomalyExplanations: string[];
  riskReasoning: string;
  forecastNarrative: string;
  contextualNews: string[];
  certificationReasoning: string;
  confidenceScore: number;
}
```

`Dataset` (`:86`) embeds `metadata`, `analytics`, `aiReport`, optional `linkedFarmer`.
`Report` (`:128`) embeds `snapshotData { analytics, aiReport, user, dataset }`, plus `integrityHash`, `certificateObject`, `qrCodeUrl`, and — added at runtime and **not declared in the type** — `hashPayload` (`app/api/datasets/[id]/report/route.ts:110`).

### MongoDB collections

| Collection | Key | Documents | Notes |
|---|---|---|---|
| `datasets` | `_id` = UUID v4 string | 1 per upload | Stores raw `csvContent` as a string field |
| `reports` | `_id` = `reportId` = UUID v4 string | 1 per certification | Embeds full `snapshotData` + `hashPayload` |
| `users` | — | **0** | Referenced in `types/index.ts:4` and `DASHBOARD_PLAN.md:173`; never written |

Relationship: `reports.datasetId → datasets._id`, `datasets.userId → MOCK_USER.id`. There are **no declared indexes** anywhere in the codebase; every query filters on `userId` and sorts on `createdAt`.

### Document shapes as persisted

```jsonc
// datasets
{
  "_id": "0f3c…",                       // uuid v4 string
  "userId": "mock-user-001",
  "filename": "0f3c….csv",             // synthetic; original preserved separately
  "originalName": "maharashtra-yield-2024.csv",
  "category": "agricultural",
  "status": "processing|analyzed|completed|failed",
  "metadata": { "rowCount": 0, "columnCount": 0, "columns": [], "fileSize": 4821 },
  "analytics": null,                    // ← Analytics | null
  "aiReport": null,                     // ← AIReport | null
  "csvContent": "date,yield_tonnes,…",  // ← raw CSV, NOT in the TS type
  "linkedFarmer": { /* 11 fields */ },
  "createdAt": "ISODate", "updatedAt": "ISODate"
}

// reports  (app/api/datasets/[id]/report/route.ts:76-112)
{
  "_id": "9a71…", "reportId": "9a71…",
  "userId": "mock-user-001", "datasetId": "0f3c…",
  "snapshotData": { "analytics": {…}, "aiReport": {…},
                    "user": {…}, "dataset": {…}, "linkedFarmer": {…} },
  "integrityHash": "3f9a…",             // 64 hex chars
  "certificateObject": {
    "reportId", "userId", "userName", "userEmail", "datasetId", "datasetName",
    "generatedDate", "integrityHash", "aiConfidenceScore", "qrCodeUrl",
    "snapshotSummary": { "totalRecords", "growthRate", "riskScore", "anomalyCount" },
    "aiSummary", "certificationNotes": [ … ]
  },
  "qrCodeUrl": "data:image/png;base64,…",   // 256px, margin 2
  "hashPayload": {                        // ← verification input, NOT in the TS type
    "reportId", "datasetId", "userId", "timestamp",
    "analyticsHash": "<JSON string>", "aiReportHash": "<JSON string>"
  },
  "createdAt": "ISODate"
}
```

## 3.4 Request Lifecycle — End to End

### 3.4.1 Upload → Analysis

```
USER                  NEXT.JS                              PYTHON              MONGODB
 │ POST /api/upload      │                                     │                   │
 │ (multipart, +category)│                                     │                   │
 │──────────────────────>│ validate .csv extension             │                   │
 │                       │ datasetId = uuidv4()               │                   │
 │                       │─────────────────────────────────────>│ insertOne         │
 │                       │                                     │ (status:          │
 │                       │                                     │  "processing")    │
 │                       │ fetch(/process) — NOT awaited ──────┼──────────────────>│
 │ 201 {datasetId} <─────┤                                     │ find_one(csvContent)
 │                       │                                     │ compute_analytics()
 │                       │                                     │──────────────────>│ updateOne:
 │                       │                                     │                   │  analytics,
 │                       │                                     │                   │  status:"analyzed",
 │                       │                                     │                   │  metadata.*
 │◄─────────────────────┼─────────────────────────────────────┼───────────────────┘
 │ GET /api/datasets/[id]                                       │
 │──────────────────────>│────────────────────────────────────────────────────────>│
 │◄─────────────────────┤  { dataset }  (csvContent projected out)
```

**Race condition:** the client polls `GET /api/datasets/[id]` and renders panels only when `analytics` is non-null. If the Python service is unreachable, the `.catch()` at `app/api/upload/route.ts:61-63` only logs — the dataset remains `"processing"` forever with no user-visible error and no retry path.

### 3.4.2 Certification

```
POST /api/datasets/[id]/report
  │
  ├─ Guard 1: dataset exists for MOCK_USER?          → 404
  ├─ Guard 2: dataset.analytics present?             → 400 "Analytics not ready"
  ├─ Guard 3: dataset.aiReport present?              → 400 "Run AI interpretation first…"
  │
  ├─ snapshotData ← deep copy of analytics + aiReport + user + dataset metadata
  │                 (+ linkedFarmer when present)
  ├─ hashPayload  ← { reportId, datasetId, userId, timestamp,
  │                    analyticsHash: JSON.stringify(analytics),
  │                    aiReportHash:  JSON.stringify(aiReport) }
  ├─ integrityHash ← SHA-256(JSON.stringify(hashPayload, sortedKeys))
  ├─ qrCodeUrl      ← base64 PNG encoding `${APP_URL}/verify/${reportId}`
  ├─ certificateObject ← summary + aiSummary + certificationNotes
  │
  ├─ insertOne(reportDoc)          → reports collection
  └─ updateOne(datasets)           → status: "completed"
```

### 3.4.3 Verification

```
GET /api/verify/[reportId]        (no auth, no rate limit)
  │
  ├─ findOne({ reportId })                          → 404 { error }
  ├─ hashPayload present ? verifyIntegrityHash(hashPayload, storedHash) : false
  └─ 200 with exactly 6 public fields:
       reportId, isValid, integrityStatus, owner,
       datasetName, generatedDate, aiConfidenceScore, integrityHash
```

## 3.5 Algorithm Specifications

All formulas implemented in `python-service/main.py:62-177` (`compute_analytics`).

### 3.5.1 Date range detection — **currently non-functional**

```python
for col in df.columns:
    try:
        parsed = pd.to_datetime(df[col], infer_datetime_format=True, errors="coerce")
        if parsed.notna().sum() > total_records * 0.5:
            date_range = {"min": str(parsed.min().date()), "max": str(parsed.max().date())}
            break
    except Exception:
        continue
```
`python-service/main.py:71-83`

Intended: pick the first column where >50% of values parse as dates.
Actual: `infer_datetime_format` was **removed in pandas 3.0.5** (verified in §6.2), so `pd.to_datetime` raises `TypeError`, which the bare `except Exception` swallows. **Result: `dateRange` is always `null`.** Verified experimentally.

### 3.5.2 Numeric summary

For every numeric column, on non-null values, rounded to 4 decimals:
`mean`, `variance` (sample, ddof=1), `min`, `max`, `stdDev` — `python-service/main.py:86-98`

### 3.5.3 Growth percentage

```python
growth_percent = ((last_val - first_val) / abs(first_val)) * 100
```
`python-service/main.py:100-109`

Applies to the **first numeric column only**, comparing the first and last non-null values in file order. Guarded by `len(series) >= 2` and `first_val != 0`. `abs()` in the denominator makes the sign direction-preserving for negative baselines.

### 3.5.4 Moving average

```python
ma = series.rolling(window=7).mean().dropna()
```
`python-service/main.py:111-117`

Window 7, computed for at most the **first 3 numeric columns**. Output length = `n - 6`.

### 3.5.5 Anomaly detection (Z-score)

```python
if len(series) < 10: continue                      # minimum-sample gate
z_scores = np.abs(stats.zscore(series))           # scipy.stats.zscore
anomaly_indices = np.where(z_scores > 2.5)[0]
for idx in anomaly_indices[:10]:                  # cap 10 per column
```
`python-service/main.py:119-135`

**Threshold 2.5** (≈2.88σ one-tail, ≈0.4% of a normal sample). Emitted record: `{rowIndex, column, value, zScore, label}` where `label = "Outlier in {col} at row {idx}"`. The label is descriptive, not causal.

**Known limitation:** a single extreme value inflates σ enough to mask a second moderate outlier — demonstrated in §6.2 Test B (999 detected, 300 missed).

### 3.5.6 Risk score — two divergent formulas

**Formula A — `POST /process`** (`python-service/main.py:137-146`):

```python
anomaly_density = len(anomalies) / total_records
variances = [v["variance"] for v in numeric_summary.values() if v["variance"] > 0]
variance_spread = min(np.mean(variances) / (np.mean(variances) + 1), 1.0)  # ∈ [0,1)
risk_score = round(min((anomaly_density * 60 + variance_spread * 40), 100), 1)
```

**Formula B — `POST /simulate`** (`python-service/main.py:315`):

```python
result["filteredRiskScore"] = round(min(anomaly_density * 100, 100), 1)
```

The two are **not equivalent**: B discards the variance-spread term entirely. Because `anomaly_density` is typically < 1.0 while `variance_spread` contributes up to 40 points, B almost always reports a much lower risk than A for the same dataset. Measured divergence on identical input: **44.0 vs 6.7 (37.3 points)** — see §6.3 D-02. The dashboard surfaces both numbers side by side (`SimulationPanel.tsx`), making the inconsistency user-visible.

### 3.5.7 Forecast

```python
slope, intercept, _, _, _ = stats.linregress(np.arange(n), series.values)
for i in range(1, 6):
    predicted = slope * (n + i) + intercept
```
`python-service/main.py:148-165`

Ordinary least squares on row index vs. the first numeric column; 5 periods ahead; label `"Period +{i}"`. `simulate` applies `predicted * (1 + growth_adjustment / 100)`.

**No confidence interval is produced**, despite `.github/context.md:197` claiming "Shows confidence interval". `linregress` returns `stderr` and `intercept_stderr`, but both are discarded into `_`.

### 3.5.8 Integrity hash

```ts
export function generateIntegrityHash(data: Record<string, unknown>): string {
  const canonical = JSON.stringify(data, Object.keys(data).sort());
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
```
`lib/hash.ts:7-10`

Hashed input is the 6-key `hashPayload`, where the two large fields are pre-serialised JSON **strings**. Output: 64 lowercase hex characters.

**Canonicalisation caveat** (§6.3 D-03): the second argument to `JSON.stringify` is a *replacer array*, which acts as a top-level key allowlist in the order supplied — so top-level ordering is normalised. Nested objects, however, retain their original insertion order. Verification re-serialises the *same stored object*, so the hash matches as long as MongoDB preserves BSON field order. Any reordering — a data migration, `$rename`, or driver change — would silently produce `integrityStatus: "tampered"` on an untampered report.

### 3.5.9 QR generation

```ts
QRCode.toDataURL(url, { width: 256, margin: 2, color: { dark: "#0a0a0a", light: "#ffffff" } })
```
`lib/qr.ts:7-11`

Encodes `${NEXT_PUBLIC_APP_URL}/verify/${reportId}`. Stored twice: as a base64 data URL in `qrCodeUrl`, and as the plain URL in `certificateObject.qrCodeUrl`. The archive endpoint projects the base64 out (`app/api/reports/route.ts:14`).

## 3.6 AI Integration Design

### 3.6.1 Grounding strategy

All six LLM call sites share one principle: **the LLM never receives raw rows.** It receives only pre-computed aggregates. This is the mechanism behind `.github/context.md:219` — *"LLM is grounded in computed insights. No hallucination."*

| Call site | Model | Mode | Temp | Max tokens | Grounding input |
|---|---|---|---|---|---|
| `interpret` | `llama-3.3-70b-versatile` | `json_object` | 0.4 | — | dataset name, record count, date range, growth, risk, anomaly count, top-4 numeric summaries, top-5 anomalies, forecast values, optional farmer profile + weather |
| `chat` | same | free text | 0.5 | 300 | system prompt with stats block + AI summary + language instruction; last 8 turns of history |
| `explain-kpi` | same | free text | 0.5 | 240 | one of 4 hand-built templates, each interpolating live numbers |
| `simulate` | same | free text | 0.5 | 320 | parameter definitions + before → after anomaly count and risk score |
| `farmer/insights` | same | `json_object` | 0.45 | — | farmer profile + current weather + 7-day forecast |
| `farmer/voice-advisory` | same | free text | 0.5 | 300 | farmer context + weather + question; Hindi/English system prompt |

### 3.6.2 Structured-output hardening

`interpret` requests JSON mode then defensively back-fills every field, defaulting `confidenceScore` to **75** when the model omits it or returns a non-number (`app/api/datasets/[id]/interpret/route.ts:61-70`). `farmer/insights` does **not** apply equivalent hardening — a malformed response surfaces as a 500 (`app/api/farmer/insights/route.ts:59-62`).

### 3.6.3 Language support

Six locales, defined once in `app/hooks/useTTS.ts:5-12` and mirrored as natural-language system instructions in `app/api/datasets/[id]/chat/route.ts:8-15`:

| Code | Language | Script used for instruction |
|---|---|---|
| `en-IN` | English | Latin |
| `hi-IN` | Hindi | Devanagari |
| `mr-IN` | Marathi | Devanagari |
| `te-IN` | Telugu | Telugu |
| `ta-IN` | Tamil | Tamil |
| `kn-IN` | Kannada | Kannada |

`voice-advisory` supports only Hindi and English; the other four locales are unavailable on the standalone farmer portal (but available in the dataset chatbot).

## 3.7 Scheme Eligibility Engine

A **deterministic, non-AI** rule engine, duplicated in two places:
`app/dashboard/farmer/page.tsx:94-192` and `app/components/dashboard/FarmerLinkPanel.tsx:93+`.

| Scheme | Benefit | Portal | Rule |
|---|---|---|---|
| PM-KISAN | ₹6,000/yr | `pmkisan.gov.in` | `landAcres > 0` **and** `annualIncomeINR < 1,200,000` |
| PMFBY | 2% Kharif / 1.5% Rabi premium | `pmfby.gov.in` | `crops.length > 0` **and** `landAcres > 0` |
| Kisan Credit Card | up to ₹3 lakh @ 4% | `nabard.org` | `landAcres > 0`; estimate `min(300000, acres × 40000)` |
| Soil Health Card | free testing | `soilhealth.dac.gov.in` | always `true` |
| e-NAM | 1,000+ mandis | `enam.gov.in` | `crops.length > 0` |
| MGNREGS | 100 days/yr | `nrega.nic.in` | `landAcres × 0.4047 ≤ 2` ha (small/marginal) |

The two copies **diverge**: the standalone portal applies the ₹12 lakh income test to PM-KISAN, while the dataset-embedded panel omits it and tests only `landAcres > 0` (`FarmerLinkPanel.tsx:97-109`). This is not merely a duplication smell — `LinkedFarmer` (`types/index.ts:62-74`) has no `annualIncomeINR` field and `link-farmer` does not copy it, so the embedded panel could not evaluate the income test even if it wanted to (§6.3 D-14).

---

# 4. Technology & Implementation

## 4.1 Technology Stack

### Node.js / TypeScript — `package.json`

| Package | Version | Role |
|---|---|---|
| `next` | `16.1.6` (pinned) | App Router, Route Handlers, SSR |
| `eslint-config-next` | `16.1.6` (pinned) | Lint rules |
| `react` / `react-dom` | `19.2.3` (pinned) | UI runtime |
| `mongodb` | `^7.1.0` | Native driver — **no ORM** |
| `groq-sdk` | `^0.37.0` | LLM client |
| `recharts` | `^3.7.0` | Charts |
| `qrcode` | `^1.5.4` | QR → base64 PNG |
| `uuid` | `^13.0.0` | UUID v4 IDs |
| `tailwindcss` + `@tailwindcss/postcss` | `^4` | Utility CSS |
| `typescript` | `^5` | Type checking |
| `eslint` | `^9` | Flat config linting |
| `@types/*` | node ^20, qrcode ^1.5.6, react ^19, react-dom ^19, uuid ^11 | Type definitions |

Scripts: `dev` → `next dev` · `build` → `next build` · `start` → `next start` · `lint` → `eslint`

### Python analytics service — resolved from the committed `venv`

| Package | Installed version | Role |
|---|---|---|
| Python | **3.13.1** | Runtime |
| `fastapi` | 0.141.1 | HTTP framework |
| `uvicorn[standard]` | 0.52.4 | ASGI server (with `uvloop`, `httptools`, `watchfiles`) |
| `starlette` | 1.6.0 | ASGI layer (transitive) |
| `pandas` | **3.0.5** | CSV parsing, rolling windows |
| `numpy` | 2.5.2 | Array math |
| `scipy` | 1.18.1 | `stats.zscore`, `stats.linregress` |
| `pymongo` | 4.17.0 | MongoDB driver |
| `pydantic` | 2.13.5 | Request models |
| `python-dotenv` | 1.2.3 | Loads `../.env.local` |
| `python-multipart` | 0.0.32 | Declared in requirements, unused |
| `certifi` | 2026.7.22 | TLS CA bundle for Atlas |

**Deliberately absent:** `scikit-learn`, `openai`, `google-generativeai`, `newsapi`, `whisper`, `requests`. `requirements.txt` lists no version pins, so the environment is not reproducible.

## 4.2 Environment Configuration

| Variable | Scope | Required | Default | Purpose |
|---|---|---|---|---|
| `MONGODB_URI` | Node + Python | **Yes** | Node: throws at import. Python: `mongodb://localhost:27017` | Connection string |
| `GROQ_API_KEY` | Node | **Yes** | none | All 6 LLM call sites |
| `PYTHON_SERVICE_URL` | Node | No | `http://localhost:8000` | Analytics service base URL |
| `NEXT_PUBLIC_APP_URL` | Node | No | `http://localhost:3000` | QR verification origin |

`.env.local` currently contains `MONGODB_URI` and `GROQ_API_KEY`; values are deliberately **not** recorded in this document.

**Startup order matters:** `lib/mongodb.ts:5-7` throws at module load if `MONGODB_URI` is missing, so every route that imports it fails fast. `python-service/main.py:21` loads `../.env.local` relative to its own file — the Python service shares the Node app's env file rather than having its own.

## 4.3 Implementation Notes — Notable Code

### MongoDB connection with dev-mode caching

```ts
if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  client = new MongoClient(uri);
  clientPromise = client.connect();
}
export async function getDb(): Promise<Db> {
  return (await clientPromise).db("sarthi-ai");
}
```
`lib/mongodb.ts:17-31`

The `global` cache prevents a new connection pool per hot-reload in development. The database name `"sarthi-ai"` is hardcoded at line 30.

### Open-Meteo WMO weather-code mapping

```ts
const weatherCodeDesc = (code: number): string => {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code <= 49) return "Foggy";
  if (code <= 67) return "Rainy";
  if (code <= 77) return "Snow / Sleet";
  if (code <= 82) return "Rain showers";
  if (code <= 99) return "Thunderstorm";
  return "Unknown";
};
```
`app/api/farmer/weather/route.ts:36-45`

Correct WMO 4677 bucketing. Requested fields: current `temperature_2m, relative_humidity_2m, precipitation, wind_speed_10m, weather_code, cloud_cover`; daily `temperature_2m_max, temperature_2m_min, precipitation_sum, et0_fao_evapotranspiration, weather_code`; `forecast_days=7`; `timezone=Asia/Kolkata`.

### Speech-to-text with actionable error mapping

```ts
const msgs: Record<string, string> = {
  "not-allowed":         "Microphone access denied — allow mic in browser settings.",
  "service-not-allowed": "Microphone access denied — allow mic in browser settings.",
  network:               "Speech recognition needs internet (Chrome).\nTry Edge which uses Windows speech engine offline.",
  "audio-capture":       "No microphone found.",
  "language-not-supported": "Language not supported by this browser.",
};
```
`app/hooks/useSTT.ts:67-73`

Config: `interimResults = false` (final result only, "simpler and more reliable" per the source comment), `maxAlternatives = 1`, `continuous = false`. `aborted` and `no-speech` are treated as benign and reset to `idle` (`:63-66`). Text output is capped at 2,000 characters (`app/hooks/useTTS.ts:29`).

### "News correlation" cards are synthesised, not fetched

```ts
if (analytics.riskScore > 50) {
  cards.push({
    headline: `Risk alert: ${datasetName} shows elevated risk score of ${analytics.riskScore}/100`,
    source: "Ministry of Statistics & Programme Implementation",
    ...
  });
}
```
`app/components/dashboard/NewsCorrelation.tsx:62-71`

Cards are assembled from `aiReport.contextualNews`, `anomalyExplanations`, `riskReasoning`, and `forecastNarrative`, then attributed to institutional-sounding sources (`NITI Aayog Forecast Division` at `:77`) **with no external request and no verification**. This is disclosed as "Synthetic" in `DASHBOARD_PLAN.md:255-263` ("Allowed mock … External cause speculation"), but the UI presents the attributions as sources.

## 4.4 Design System

From `app/globals.css` and component Tailwind classes:

| Token | Value | Use |
|---|---|---|
| `--background` | `#ffffff` | Page base |
| `--foreground` | `#0a0a0a` | Primary text |
| Dashboard shell | `#fafaf9` | `app/dashboard/layout.tsx:14` |
| Card border | `#f0ede8` | Universal card border |
| Muted text | `#9ca3af`, `#6b7280` | Secondary copy |
| Accent | `#6366f1` (indigo) | Focus rings, links, KPI 1 |
| Danger | `#ef4444` | Anomaly dots, TAMPERED state |
| Success | `#16a34a` / `#22c55e` | Verified state |
| Report header font | `Georgia, 'Times New Roman', serif` | `app/dashboard/verify/page.tsx:255` |
| Body font | Inter via `--font-geist-sans` | `app/layout.tsx:5-8` |
| Sidebar | 220 px fixed | `app/dashboard/layout.tsx:16` |

Keyframes: `scroll` (30 s infinite logo/partner marquee, pauses on hover), `blinkWrong` (1.5 s), `blinkRight` (1.2 s).

> Note: `app/layout.tsx:2` imports `Geist` but never uses it (assigned to `Inter`), producing lint warning `'Geist' is defined but never used`. The `--font-geist-mono` variable is set but unreferenced.

---

# 5. Modules & Features

## 5.1 Module Status Matrix

Nine modules are specified in `.github/context.md:92-271`. Status against the implementation:

| # | Module | Claimed | Status | Evidence |
|---|---|---|---|---|
| 1 | **Intelligent Data Ingestion** | CSV, Excel, JSON; auto schema detection, date normalization, missing-value detection, type inference, duplicate detection, Data Quality Score 0–100 | **Partial** | CSV only (`app/api/upload/route.ts:20`). Type inference and null% exist in `SchemaPanel.tsx`. **No** date normalization, **no** duplicate detection, **no** Data Quality Score. `csvContent` stored raw. |
| 2 | **Data Quality & KPI Evaluation** | Missing %, variance, outlier detection, consistency checks, Top-5 KPIs, underperforming regions | **Partial** | Variance + outlier detection implemented. 4 fixed KPI cards (`KPICards.tsx:23`) — **not** auto-selected Top-5. **No** consistency checks. **No** region comparison. |
| 3 | **KCI — Key Change Intelligence** | Spike/drop flags, deviation from baseline, confidence score, statistical reasoning | **Implemented** | `python-service/main.py:119-135` (Z-score), `AnomalyTable.tsx`, `explain-kpi` risk template |
| 4 | **News Correlation Engine** | Fetches news by region & date, summarizes headlines, connects cause | **Absent** | No HTTP call to any news provider. Cards synthesised from AI text with fabricated attributions (`NewsCorrelation.tsx:62-85`) |
| 5 | **+5% Simulation Engine** | Regression model, predicted yield improvement, confidence interval | **Partial** | Regression + parameter sweep implemented (`SimulationPanel.tsx`, `python-service/main.py:242`). **No confidence interval** — `stderr` discarded at `main.py:157` |
| 6 | **Executive Summary Generator** | ~500-word policy brief, causal relationships, recommendations, LLM-grounded | **Implemented** | `app/api/datasets/[id]/interpret/route.ts:85-145`. Prompt requests a "10 sentence executive summary" — not 500 words |
| 7 | **Farmer Advisory System** | Aadhaar → region → weather → crop/soil/rainfall advice, multilingual | **Implemented (demo data)** | `lib/mockAadhaar.ts` (5 hardcoded records), Open-Meteo live, Groq advisory. Aadhaar is simulated as `context.md:225` states |
| 8 | **Hash-Based Integrity Certification** | SHA-256 with timestamp; alteration → mismatch → tampered | **Implemented** | `lib/hash.ts`, `app/api/datasets/[id]/report/route.ts:61-70`, `app/api/verify/[reportId]/route.ts:22`. Application-level only (§6.3 D-03) |
| 9 | **Rural Language Support (TTS/STT)** | Voice in Hindi/regional languages, AI response, spoken reply | **Implemented** | `useSTT.ts` (browser `SpeechRecognition`), `useTTS.ts` (`speechSynthesis`), 6 locales. **No Whisper** — `context.md:310` claims Whisper |

## 5.2 Feature Inventory

### Public routes

| Route | Purpose |
|---|---|
| `/` | Marketing landing — Hero, Problem, Features, HowItWorks, Comparison, UseCases, CTA, Footer, GovernmentPartners |
| `/report/[reportId]` | Public certificate: owner, dataset, analytics summary, AI insight, certification block, hash, QR |
| `/verify/[reportId]` | Public verification result — green VALID / red TAMPERED banner |

### Authenticated dashboard routes

| Route | Purpose |
|---|---|
| `/dashboard` | Home — KPI overview and recent activity |
| `/dashboard/upload` | Category selection (8 options) + drag-and-drop CSV |
| `/dashboard/datasets` | Dataset grid with category badge, size, status |
| `/dashboard/datasets/[id]` | Analysis workspace — all 11 dashboard panels |
| `/dashboard/datasets/[id]/generate-report` | Pre-certification review and confirm |
| `/dashboard/reports` | Report archive with view/verify actions |
| `/dashboard/verify` | Verification console — ID/URL paste + bulk quick-verify of up to 8 reports |
| `/dashboard/farmer` | Standalone Kisan AI portal — Aadhaar lookup, weather, schemes, advisory, voice |
| `/dashboard/settings` | **Stub** — 18 lines, no functionality |

### Dashboard analysis panels (`app/dashboard/datasets/[id]/page.tsx`, 272 lines)

| Panel | Component | LOC | Capability |
|---|---|---|---|
| KPI row | `KPICards` | 355 | 4 cards, sparklines, per-KPI AI explanation modal |
| Schema | `SchemaPanel` | 271 | Column type, null %, cardinality, sample values |
| Chart | `AnalyticsChart` | 278 | Line/Area/Bar/Pie selector, column picker, min/max filter, anomaly `ReferenceDot`s, pagination |
| AI insight | `AIInsightPanel` | 229 | Tabbed Summary / Insights / Factors / Certification + confidence ring |
| Anomalies | `AnomalyTable` | 89 | Row, column, value, Z-score |
| Simulation | `SimulationPanel` | 338 | 3 sliders → before/after deltas → AI narrative |
| Factors | `NewsCorrelation` | 200 | Synthesised cards with per-card TTS playback |
| Chatbot | `DatasetChatbot` | 256 | 6-language Q&A over dataset stats |
| Kisan AI | `FarmerLinkPanel` | 997 | Aadhaar link, 6 schemes, weather, advisory, voice |

## 5.3 Claim vs. Implementation Discrepancies

| # | Claim | Source | Reality |
|---|---|---|---|
| 1 | Supports **CSV, Excel, JSON** | `context.md:96-100`, landing Features | **CSV only.** Two `.csv` extension checks; no parser for xlsx/json |
| 2 | **Isolation Forest** anomaly detection | `context.md:300-305` | **Z-score > 2.5** (`main.py:126`). `scikit-learn` is neither required nor installed |
| 3 | **NewsAPI** correlation engine | `context.md:308` | **No news integration.** Cards are AI-text-derived with fabricated institutional attributions |
| 4 | **OpenAI / Gemini** for summaries | `context.md:306` | **Groq** `llama-3.3-70b-versatile` throughout |
| 5 | **Whisper** for STT | `context.md:310` | **Browser Web Speech API.** No server-side speech model |
| 6 | Forecast shows **confidence interval** | `context.md:197` | `stderr` from `linregress` is discarded (`main.py:157`) |
| 7 | **Top 5 KPIs** auto-identified | `context.md:136` | 4 hardcoded KPI definitions (`KPICards.tsx:23`) |
| 8 | Identifies **underperforming regions** | `context.md:138` | No regional aggregation exists |
| 9 | **Data Quality Score (0–100)** | `context.md:118` | Not implemented |
| 10 | **Duplicate detection**, date normalization | `context.md:110-111` | Not implemented |
| 11 | **User signs up / logs in** | `context.md:26-36`, `DASHBOARD_PLAN.md:26-36` | `MOCK_USER` hardcoded; `users` collection never written |
| 12 | File stored in **cloud storage** | `DASHBOARD_PLAN.md:45` | Raw CSV stored as a string field inside the MongoDB `datasets` document |
| 13 | Structured `records` collection | `DASHBOARD_PLAN.md:199-207` | Not created |
| 14 | **PDF export** | `DASHBOARD_PLAN.md:385` | Not implemented |
| 15 | Reports are **immutable** | `DASHBOARD_PLAN.md:234` | Convention only; MongoDB documents are freely mutable |
| 16 | Project name | `context.md:54` uses **NitiDrishti** | Code, UI, and README use **Sarthi AI** |
| 17 | Stack is **Next.js 15** | `README.md:30`, `README.md:201` | `package.json` pins **`next@16.1.6`** |
| 18 | `rows` stored structurally | `DASHBOARD_PLAN.md:48` | CSV kept as an opaque string; Python re-parses on every request |

---

# 6. Testing & Results

## 6.1 Test Infrastructure — Current State

**There are no automated tests in this project.**

```
Glob **/*.{test,spec}.{ts,tsx,js,jsx,py}
→ 100+ matches, all inside node_modules/zod/src/**  (vendor tests)
→ 0 matches in app/, lib/, types/, python-service/
```

- No test runner in `devDependencies` (no Jest, Vitest, Playwright, Testing Library).
- No `test` script in `package.json`.
- `.github/` contains only `context.md` — **no CI workflow**, no PR template, no issue template.
- `python-service` contains `main.py`, `requirements.txt`, `README.md`, `venv/`, and a stale `.DS_Store`.

## 6.2 Verification Executed

Three checks were run against the working tree. **Results are transcribed verbatim.**

### 6.2.1 Lint — `npx eslint .`

**Result: 5 errors, 18 warnings across 17 files. Exit code 0** (`eslint` v9 flat config reports findings without failing unless `--max-warnings` is set).

Errors (severity 2):

| File:Line:Col | Rule | Detail |
|---|---|---|
| `app/api/datasets/[id]/route.ts:16:20` | `@typescript-eslint/no-explicit-any` | `findOne({ _id: id as any … })` — **no suppression comment**, unlike every sibling route |
| `app/api/datasets/[id]/route.ts:46:31` | `@typescript-eslint/no-explicit-any` | `deleteOne({ _id: id as any … })` — same file |
| `app/components/dashboard/NewsCorrelation.tsx:102:20` | `react-hooks/set-state-in-effect` | `if (!speaking) setSpeakingIdx(null)` inside `useEffect` |
| `app/dashboard/datasets/[id]/generate-report/page.tsx:140:88` | `react/no-unescaped-entities` | Unescaped `'` in JSX text |
| `app/hooks/useSTT.ts:23:5` | `react-hooks/set-state-in-effect` | `setIsSupported(!!(w.SpeechRecognition \|\| w.webkitSpeechRecognition))` synchronously in `useEffect` |

Warnings (severity 1), selected:

| File:Line | Rule |
|---|---|
| `app/dashboard/datasets/[id]/page.tsx:54, 63` | `react-hooks/exhaustive-deps` — missing dep `load` |
| `app/dashboard/farmer/page.tsx:227` | Unused eslint-disable directive |
| `app/dashboard/farmer/page.tsx:623:53` | `@typescript-eslint/no-unused-expressions` |
| `app/layout.tsx:2:10` | `'Geist' is defined but never used` |
| `app/report/[reportId]/page.tsx:230:15` | `@next/next/no-img-element` — QR rendered with raw `<img>` |
| `lib/mongodb.ts:13:3` | Unused eslint-disable directive |

`0 errors and 7 warnings potentially fixable with the --fix option.`

### 6.2.2 Python compile check — `python3 -m py_compile python-service/main.py`

```
PY_COMPILE_OK
AST OK, top-level defs:
   ClassDef          ProcessRequest        line 48
   ClassDef          AnalyticsResponse     line 52
   FunctionDef       compute_analytics     line 62
   FunctionDef       health                line 184
   FunctionDef       process_dataset       line 189
   ClassDef          SimulateRequest       line 235
   FunctionDef       simulate_dataset      line 243
```

**Result: passes.** Syntax valid; 3 routes, 3 Pydantic models, 3 functions, 1 engine function.

### 6.2.3 Functional tests of `compute_analytics()` — executed against the project `venv`

Run with Python 3.13.1 / pandas 3.0.5 / numpy 2.5.2 / scipy 1.18.1.

**Test A — 12-row agricultural dataset** (`date, yield_tonnes, rainfall_mm, farmers`, rising trend)

| Field | Value |
|---|---|
| `totalRecords` | `12` |
| `dateRange` | **`None`** ← expected `2024-01-05 → 2024-12-05` |
| `columns` | `['date', 'yield_tonnes', 'rainfall_mm', 'farmers']` |
| `growthPercent` | `70.83` |
| `riskScore` | `39.8` |
| `numericSummary.yield_tonnes` | `{'mean': 158.5, 'variance': 673.3636, 'min': 120.0, 'max': 205.0, 'stdDev': 25.9493}` |
| `movingAverages` keys | `['yield_tonnes', 'rainfall_mm', 'farmers']`, length `6` (= 12 − 6) |
| `anomalies` | `0` |
| `forecast.period` | `[13, 14, 15, 16, 17]` |
| `forecast.value` | `[211.4196, 218.4755, 225.5315, 232.5874, 239.6434]` |

Independently confirmed root cause in the same run:

```
infer_datetime_format: REJECTED -> TypeError to_datetime() got an unexpected keyword argument 'infer_datetime_format'
```

**Test B — 15 rows with two planted outliers (999 at row 7, 300 at row 12)**

| Metric | `/process` | `/simulate` |
|---|---|---|
| Risk score | **44.0** | **6.7** |
| Anomaly count | 1 | 1 |

```
Divergence: 37.3 points on identical input and identical default parameters.
anomalies: [{'rowIndex': 7, 'column': 'value', 'value': 999.0, 'zScore': 3.5857}]
```

Two observations: (a) the risk-score divergence is confirmed empirically; (b) the outlier at row 12 (value 300) was **not** detected — the presence of 999 inflates σ sufficiently to push 300 inside the 2.5σ band. NumPy also emitted `RuntimeWarning: Precision loss occurred in moment calculation due to catastrophic cancellation` during `stats.zscore`.

**Test C — 8 rows (below the 10-row z-score gate)**

| Field | Value | Note |
|---|---|---|
| `anomalies` | `0` | Expected: gate is `< 10 → skip` |
| `forecast` points | `5` | Forecast runs from n ≥ 5 |
| `growthPercent` | **`700.0`** | Computed and surfaced despite being statistically meaningless at n=8 |
| `riskScore` | `34.3` | Non-zero purely from variance spread |

**Test D — constant column (`x = 5`, zero variance)**

| Field | Value |
|---|---|
| `numericSummary.x` | `{'mean': 5.0, 'variance': 0.0, 'min': 5.0, 'max': 5.0, 'stdDev': 0.0}` |
| `anomalies` | `0` (correctly — z-score undefined for σ = 0) |
| `riskScore` | `36.1` (contributed by the second column's variance) |

Guards hold: no division-by-zero, no crash.

**Test E — no numeric columns**

| Field | Value |
|---|---|
| `riskScore` | `0.0` |
| `forecast` | `[]` |
| `growthPercent` | `None` |
| `/simulate` | returns empty forecast and zero counts cleanly |

**Test F — ragged CSV** (`a,b\n1,2\n3\n`) → **no exception.** Pandas pads the missing field with `NaN`; `dropna()` handles it.

**Test G — empty CSV** (`""`) → **raises `pandas.errors.EmptyDataError: No columns to parse from file`.** Inside `POST /process` this is caught by the generic handler, which sets `status: "failed"` and returns `{"success": false, "error": …}` with **HTTP 200** rather than an error status (`python-service/main.py:227-232`).

### 6.2.4 Not executed

`pnpm build` / `next build` was **not run** (excluded by request). Production-build health is therefore **unverified**, and no claim is made about it. A type-check (`tsc --noEmit`) was likewise not run; note that ESLint's `@typescript-eslint` rules are not a substitute for it.

## 6.3 Defect Log

Ordered by severity.

| ID | Severity | Defect | Location | Impact |
|---|---|---|---|---|
| **D-01** | **Critical** | `pd.to_datetime(..., infer_datetime_format=True)` raises `TypeError` on pandas 3.x; swallowed by bare `except Exception: continue`. **`dateRange` is always `null`** | `python-service/main.py:75-83` | Date range never appears in KPI cards, prompts, or reports. The LLM is told "Date Range: Not detected" for every dataset. Silent — no log line |
| **D-02** | **High** | `/simulate` computes risk as `min(density × 100, 100)`, discarding the variance-spread term used by `/process`. Measured 37.3-point divergence on identical data | `python-service/main.py:315` vs `:146` | `SimulationPanel` shows a "before/after" risk delta that compares two different formulas. Misleading to decision-makers |
| **D-03** | **High** | `JSON.stringify(data, Object.keys(data).sort())` normalises only top-level key order; nested key order is BSON-order dependent | `lib/hash.ts:8` | Any field reordering (migration, `$rename`, driver change) marks an untampered report as `TAMPERED`. False-positive tamper alarms |
| **D-04** | **High** | `GET /api/reports/[reportId]` has **no auth** and returns the entire report — `snapshotData.user.email`, `hashPayload`, full AI output — for any UUID | `app/api/reports/[reportId]/route.ts:24` | PII disclosure; also leaks the exact hash input, weakening the tamper-evidence guarantee |
| **D-05** | **High** | `GET /api/farmer/[aadhaar]` returns the full profile including the 12-digit Aadhaar and phone. The comment on line 18 reads `// Mask phone for privacy` but **no masking is performed** | `app/api/farmer/[aadhaar]/route.ts:18-19` | Contradicts its own stated intent; Aadhaar is a sensitive identifier under the Aadhaar Act |
| **D-06** | **Medium** | No request-body validation on any POST route (no Zod, no manual shape checks beyond `if (!field)`) | all `app/api/**/route.ts` | Malformed `req.json()` shapes reach Groq prompt builders; `kpiKey` is allow-listed but other bodies are not |
| **D-07** | **Medium** | Fire-and-forget `/process` with no queue, retry, or status endpoint. Failure only `console.error`s | `app/api/upload/route.ts:56-63` | If Python is down, datasets stay `"processing"` indefinitely with no user-facing error. Users see an eternal spinner |
| **D-08** | **Medium** | Raw CSV stored as an unencrypted string in MongoDB, with no size limit on upload | `app/api/upload/route.ts:47`, `:43` | Unbounded document growth; 16 MB BSON ceiling will be hit silently on large CSVs; raw PII at rest |
| **D-09** | **Medium** | `LinkedFarmer` omits `annualIncomeINR`, so the dataset-embedded scheme engine cannot evaluate PM-KISAN's ₹12 lakh test and silently uses `landAcres > 0` only | `types/index.ts:62-74`, `FarmerLinkPanel.tsx:93-109` vs `farmer/page.tsx:94-117` | The same farmer appears PM-KISAN-eligible on a dataset page and possibly ineligible on the farmer portal — contradictory advice about government benefits |
| **D-10** | **Low** | `datetime.utcnow()` is deprecated from Python 3.12 | `python-service/main.py:211, 230` | Deprecation warnings on 3.13.1; breaks on removal |
| **D-11** | **Low** | Python CORS hardcoded to `http://localhost:3000` | `python-service/main.py:38` | Any non-localhost deployment cannot call `/process` or `/simulate` from the browser |
| **D-12** | **Low** | `requirements.txt` has no version pins | `python-service/requirements.txt` | Not reproducible; a pandas 2.x environment would behave differently from the verified 3.0.5 |
| **D-13** | **Low** | Public `/api/verify` returns owner name and dataset name | `app/api/verify/[reportId]/route.ts:29-30` | Owner PII on an unauthenticated endpoint; enumeration risk if IDs are guessable |
| **D-14** | **Low** | `README.md` states Next.js 15 (lines 30, 201); `package.json` pins 16.1.6 | `README.md:30, 201` | Setup instructions are misleading |
| **D-15** | **Low** | `app/layout.tsx:2` imports `Geist` but assigns `Inter` | `app/layout.tsx:2, 5` | Dead import; lint warning |
| **D-16** | **Low** | `/dashboard/settings` is an 18-line stub | `app/dashboard/settings/page.tsx` | Nav links to a dead page |
| **D-17** | **Low** | No declared MongoDB indexes; every query filters `userId` and sorts `createdAt` | all read routes | Full collection scans as `datasets`/`reports` grow |
| **D-18** | **Low** | Single shared `MOCK_USER` for all visitors | `lib/mockUser.ts:11-16` | On a public deployment, all users see and can delete each other's data |
| **D-19** | **Low** | Unescaped apostrophe; raw `<img>` for QR; 3 unused eslint-disable directives | see §6.2.1 | Lint errors; QR not optimised by `next/image` |
| **D-20** | **Low** | `python-multipart` required but unused; `python-service/.DS_Store` committed | `python-service/` | Unnecessary dependency; VCS noise |

### Architectural Risks (not defects)

| ID | Risk |
|---|---|
| **R-01** | **Single column drives global metrics.** Growth, forecast, and simulation all use the *first* numeric column. Column order in the CSV silently determines what "the trend" means. Reordering columns silently changes every reported number. |
| **R-02** | **`growthPercent` compares first row to last row.** For non-monotonic or unordered data this is arbitrary. It is labelled as a trend metric in the UI. |
| **R-03** | **News cards carry fabricated attributions.** Institutional source names are attached to LLM-generated text. Even though `DASHBOARD_PLAN.md` sanctions "synthetic" content, presenting `NITI Aayog Forecast Division` as a source for model output is a misrepresentation risk in a governance context. |
| **R-04** | **LLM temperature 0.4–0.5 means interpretation is not reproducible.** The analytics are deterministic; the narrative attached to a certified report is not. Two runs produce different text for identical statistics. |
| **R-05** | **`confidenceScore` defaults to 75** when the model omits it — a hardcoded value that flows into the certificate as `aiConfidenceScore` and is displayed as a ring indicator. |
| **R-06** | **No rate limiting** on any endpoint; six endpoints call Groq. A single user can exhaust the API quota. |

## 6.4 Recommended Test Cases

Not implemented; proposed for the next iteration.

### Analytics engine (pytest)

| ID | Case | Input | Expected |
|---|---|---|---|
| T-A1 | Date range extraction | CSV with ISO `date` column | `dateRange.min`/`.max` match min/max dates — **currently fails (D-01)** |
| T-A2 | Z-score boundary | 20 rows, one value at exactly 2.5σ | Not flagged (strict `>` comparison) |
| T-A3 | Minimum sample gate | 9 vs 10 rows with an outlier | 0 vs ≥1 anomaly |
| T-A4 | Forecast determinism | Same CSV processed twice | Identical forecast values |
| T-A5 | Zero-variance column | Constant column | No exception; no anomalies |
| T-A6 | Empty CSV | `""` | Explicit 4xx, not a swallowed 200 |
| T-A7 | Risk-score parity | Same CSV via `/process` and `/simulate` | Identical scores — **currently fails (D-02)** |
| T-A8 | No numeric columns | Text-only CSV | `riskScore == 0`, empty forecast |

### Integrity layer (vitest)

| ID | Case | Expected |
|---|---|---|
| T-H1 | Hash is deterministic | Same payload → identical 64-hex digest |
| T-H2 | Key reordering | Reordered nested keys → digest changes (**exposes D-03**) |
| T-H3 | Round-trip | `generateIntegrityHash(p) === verifyIntegrityHash(p, h)` for every report fixture |
| T-H4 | Single-field mutation | Any change to `analyticsHash` or `timestamp` → mismatch |
| T-H5 | Missing payload | Report without `hashPayload` → `isValid: false` |

### API layer

| ID | Endpoint | Case | Expected |
|---|---|---|---|
| T-R1 | `POST /api/upload` | non-CSV extension | 400 |
| T-R2 | `POST /api/upload` | 20 MB CSV | Rejected (currently accepted) |
| T-R3 | `POST /api/upload` | missing `category` | 400 (currently defaults to `"general"`) |
| T-R4 | `GET /api/datasets/[id]` | another user's ID | 404 (passes only because one user exists) |
| T-R5 | `GET /api/reports/[reportId]` | unauthenticated | 401 (currently 200 — D-04) |
| T-R6 | `POST /api/datasets/[id]/report` | `aiReport` absent | 400 "Run AI interpretation first" |
| T-R7 | `GET /api/verify/[unknown]` | random UUID | 404 |
| T-R8 | `POST /api/datasets/[id]/explain-kpi` | `kpiKey: "bogus"` | 400 "Invalid kpiKey" |
| T-R9 | `POST /api/datasets/[id]/chat` | `history` > 8 turns | Only last 8 forwarded |

### End-to-end (Playwright)

Upload a CSV → wait for `status: analyzed` → interpret → link farmer → simulate → generate report → scan-equivalent GET `/verify/{id}` → expect `integrityStatus: "verified"` → mutate `reports.integrityHash` in MongoDB → re-verify → expect `"tampered"`.

---

# 7. References

## 7.1 Framework and Runtime

1. Next.js — App Router, Route Handlers, and `next/font`. https://nextjs.org/docs
2. React 19 — Client Components, Server Components, `use client`. https://react.dev
3. React `eslint-plugin-react-hooks` — rules `exhaustive-deps`, `set-state-in-effect`. https://react.dev/reference/eslint-plugin-react-hooks
4. React `useEffect` guidance — "You Might Not Need an Effect". https://react.dev/learn/you-might-not-need-an-effect
5. Tailwind CSS v4. https://tailwindcss.com/docs
6. ESLint 9 — flat configuration (`eslint.config.mjs`). https://eslint.org/docs/latest/use/configure/configuration-files
7. Node.js `crypto` — `createHash`. https://nodejs.org/api/crypto.html

## 7.2 Data and Analytics

8. FastAPI — https://fastapi.tiangolo.com
9. Uvicorn — https://www.uvicorn.org
10. Pydantic v2 — https://docs.pydantic.dev/latest/
11. pandas — `read_csv`, `select_dtypes`, `rolling`, `to_datetime`. https://pandas.pydata.org/docs
12. pandas 3.0.0 release notes — removal of `infer_datetime_format` (**basis for D-01**). https://pandas.pydata.org/docs/whatsnew/v3.0.0.html
13. NumPy — `np.abs`, `np.where`, `np.mean`. https://numpy.org/doc/
14. SciPy `stats` — `zscore`, `linregress`. https://docs.scipy.org/doc/scipy/reference/stats.html
15. SciPy `linregress` return signature (includes `stderr`, `intercept_stderr` — discarded in §3.5.7). https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.linregress.html
16. MongoDB Node.js driver — https://mongodb.github.io/node-mongodb-native/
17. MongoDB Node.js driver — connection pooling / caching patterns. https://mongodb.github.io/node-mongodb-native/faq/#why-does-mongodbdb-com-recommend-reusing-the-mongodbclient-instances-what-are-the-benefits-of-reusing-a-mongodb-client
18. scikit-learn `IsolationForest` — **the method claimed in `context.md`, not implemented** (§5.1 Module 3). https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html

## 7.3 External Services

19. Groq API documentation — chat completions, JSON mode, `response_format`. https://console.groq.com/docs
20. Groq `llama-3.3-70b-versatile` model. https://console.groq.com/docs/model/llama-3.3-70b-versatile
21. Open-Meteo Forecast API — `current`, `daily`, `et0_fao_evapotranspiration`. https://open-meteo.com/en/docs
22. Open-Meteo WMO weather interpretation codes (basis for `weatherCodeDesc`). https://open-meteo.com/en/docs#weather_variable_documentation
23. `qrcode` (npm) — `toDataURL`. https://www.npmjs.com/package/qrcode
24. Recharts — https://recharts.org/en-US/guide

## 7.4 Browser Platform

25. MDN — `SpeechRecognition` / `webkitSpeechRecognition`. https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
26. MDN — `SpeechSynthesis` / `SpeechSynthesisUtterance`. https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis
27. MDN — Web Speech API browser compatibility (basis for the Chrome/Edge-only constraint). https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API

## 7.5 Cryptography and Standards

28. NIST FIPS 180-4 — Secure Hash Standard (SHA-256). https://csrc.nist.gov/pubs/fips/180-4/upd1/final
29. W3C WCAG 2.2 — accessibility guidance relevant to the multilingual and voice surfaces. https://www.w3.org/TR/WCAG22/

## 7.6 Domain and Governance

30. Pradhan Mantri Kisan Samman Nidhi (PM-KISAN) — https://pmkisan.gov.in
31. Pradhan Mantri Fasal Bima Yojana (PMFBY) — https://pmfby.gov.in
32. e-National Agriculture Market (e-NAM) — https://enam.gov.in
33. Mahatma Gandhi National Rural Employment Guarantee Scheme (MGNREGA) — https://nrega.nic.in
34. Soil Health Card Scheme — https://soilhealth.dac.gov.in
35. NABARD — Kisan Credit Card. https://www.nabard.org
36. UIDAI — Aadhaar, and the masking requirement relevant to D-05. https://uidai.gov.in
37. National Data & Analytics Platform (NDAP) — integration target named in `context.md:357`. https://www.ndap.gov.in/
38. Digital Personal Data Protection Act, 2023 — relevant to farmer PII handling (D-05, D-08). https://www.meity.gov.in/

## 7.7 Repository-Internal Sources

39. `README.md` (262 lines) — setup, architecture, feature list, evaluation notes
40. `DASHBOARD_PLAN.md` (447 lines) — product vision, data model, security model, roadmap, "Real vs AI vs Mock" taxonomy
41. `.github/context.md` (378 lines) — problem statement, personas, the nine module specifications, scalability vision
42. `python-service/README.md` (57 lines) — service setup and endpoint reference
43. `types/index.ts` (146 lines) — canonical TypeScript data contracts
44. `python-service/main.py` (327 lines) — canonical analytics implementation

---

# Appendix A — Complete File Inventory

58 first-party source files · 8,791 LOC (TypeScript, TSX, CSS, Python; excluding `node_modules` and `venv`)

| Area | Files | Lines |
|---|---:|---:|
| `app/api/` (Route Handlers) | 16 | 1,185 |
| `app/components/` (landing) | 10 | 469 |
| `app/components/dashboard/` | 11 | 3,332 |
| `app/dashboard/` (pages + layout) | 10 | 2,465 |
| `app/` root (`layout`, `page`, `globals.css`, `report/`, `verify/`) | 5 | 522 |
| `app/hooks/` | 2 | 159 |
| `lib/` | 5 | 186 |
| `types/` | 1 | 146 |
| `python-service/` | 1 | 327 |
| **Total** | **58** | **8,791** |

## A.1 Route Handlers — `app/api/` (16 files, 1,185 lines)

| LOC | Path |
|---:|---|
| 80 | `app/api/upload/route.ts` |
| 31 | `app/api/datasets/route.ts` |
| 56 | `app/api/datasets/[id]/route.ts` |
| 146 | `app/api/datasets/[id]/interpret/route.ts` |
| 81 | `app/api/datasets/[id]/chat/route.ts` |
| 118 | `app/api/datasets/[id]/explain-kpi/route.ts` |
| 100 | `app/api/datasets/[id]/simulate/route.ts` |
| 71 | `app/api/datasets/[id]/link-farmer/route.ts` |
| 125 | `app/api/datasets/[id]/report/route.ts` |
| 20 | `app/api/farmer/[aadhaar]/route.ts` |
| 70 | `app/api/farmer/weather/route.ts` |
| 117 | `app/api/farmer/insights/route.ts` |
| 74 | `app/api/farmer/voice-advisory/route.ts` |
| 28 | `app/api/reports/route.ts` |
| 29 | `app/api/reports/[reportId]/route.ts` |
| 39 | `app/api/verify/[reportId]/route.ts` |

## A.2 Dashboard Components — `app/components/dashboard/` (11 files, 3,332 lines)

| LOC | File |
|---:|---|
| 997 | `FarmerLinkPanel.tsx` |
| 355 | `KPICards.tsx` |
| 338 | `SimulationPanel.tsx` |
| 278 | `AnalyticsChart.tsx` |
| 271 | `SchemaPanel.tsx` |
| 256 | `DatasetChatbot.tsx` |
| 229 | `AIInsightPanel.tsx` |
| 200 | `NewsCorrelation.tsx` |
| 157 | `Sidebar.tsx` |
| 89 | `AnomalyTable.tsx` |
| 82 | `Pagination.tsx` |

## A.3 Pages (14 files)

| LOC | Path |
|---:|---|
| 890 | `app/dashboard/farmer/page.tsx` |
| 486 | `app/dashboard/verify/page.tsx` |
| 272 | `app/dashboard/datasets/[id]/page.tsx` |
| 250 | `app/report/[reportId]/page.tsx` |
| 209 | `app/dashboard/upload/page.tsx` |
| 209 | `app/dashboard/datasets/page.tsx` |
| 178 | `app/dashboard/datasets/[id]/generate-report/page.tsx` |
| 159 | `app/verify/[reportId]/page.tsx` |
| 119 | `app/dashboard/reports/page.tsx` |
| 63 | `app/dashboard/page.tsx` |
| 34 | `app/layout.tsx` |
| 25 | `app/page.tsx` |
| 21 | `app/dashboard/layout.tsx` |
| 18 | `app/dashboard/settings/page.tsx` ⚠ stub |

## A.4 Landing Components — `app/components/` (10 files, 469 lines)

| LOC | File |
|---:|---|
| 80 | `Hero.tsx` |
| 71 | `UseCases.tsx` |
| 67 | `Problem.tsx` |
| 57 | `Comparison.tsx` |
| 55 | `Navbar.tsx` |
| 52 | `HowItWorks.tsx` |
| 49 | `Features.tsx` |
| 49 | `Footer.tsx` |
| 36 | `CTA.tsx` |
| 33 | `GovernmentPartners.tsx` |

## A.5 Libraries, Hooks, Types (9 files)

| LOC | File | Purpose |
|---:|---|---|
| 104 | `lib/mockAadhaar.ts` | 5 hardcoded farmer records across 5 states |
| 33 | `lib/mongodb.ts` | Cached client, hardcoded DB `sarthi-ai` |
| 21 | `lib/hash.ts` | SHA-256 generate + verify |
| 16 | `lib/mockUser.ts` | Hardcoded identity |
| 12 | `lib/qr.ts` | QR → base64 data URL |
| 100 | `app/hooks/useSTT.ts` | `SpeechRecognition` wrapper |
| 59 | `app/hooks/useTTS.ts` | `speechSynthesis` + 6-language registry |
| 146 | `types/index.ts` | All shared TS contracts |
| 54 | `app/globals.css` | Tailwind import, tokens, 4 keyframes |

## A.6 Assets — `public/` (14 files)

Government partner marks: `CSC e-Gov.jpeg`, `Ministry of Agriculture.png`, `MyGov India.png`, `NABARD.png`, `NDAP.png`, `NHM.png`, `UIDAI.jpeg`. Plus `logo.jpeg` and 6 Next.js template SVGs (`file`, `globe`, `next`, `vercel`, `window`, `nic.png`) that appear unused.

## A.7 Configuration

| File | Notes |
|---|---|
| `package.json` | 8 runtime deps, 8 dev deps, 4 scripts |
| `tsconfig.json` | `strict: true`, `noEmit`, `moduleResolution: bundler`, path alias `@/* → ./*` |
| `next.config.ts` | **Empty** — no image domains, rewrites, headers, or i18n config |
| `eslint.config.mjs` | `core-web-vitals` + `typescript` presets |
| `postcss.config.mjs` | Tailwind v4 PostCSS plugin |
| `.env.local` | `MONGODB_URI`, `GROQ_API_KEY` (values not documented) |
| `.gitignore` | present |
| `python-service/requirements.txt` | 8 unpinned packages |
| `.github/context.md` | 378 lines — module specifications |

---

*End of document.*