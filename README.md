# 🔒 DocuVault — Enterprise Document & Compliance Policy Hub on AWS

DocuVault is a secure, cloud-native enterprise document management and policy compliance portal. Built on a robust, scalable Amazon Web Services (AWS) architecture, it enables organizations to upload, organize, audit, and distribute policies, standard operating procedures, and compliance logs in a secure, central system.

---

## 🏗️ System Architecture

DocuVault utilizes AWS native services to achieve high availability, strict security boundary control, and serverless background event-driven auditing:

```
                    ┌─────────────────────────────────┐
                    │      AWS Cloud Environment      │
                    │         Dedicated VPC           │
                    │                                 │
  User ──→ Internet Gateway ──→ ALB (Public Subnet)   │
                    │              │                   │
                    │    ┌─────────▼──────────┐        │
                    │    │  EC2 Node.js Hub   │        │
                    │    │   Private Subnet    │        │
                    │    └───┬────────────┬────┘        │
                    │        │            │             │
                    │   ┌────▼────┐  ┌────▼────┐       │
                    │   │   RDS   │  │   S3    │       │
                    │   │ MySQL DB│  │ Bucket  │       │
                    │   └────▲────┘  └─────────┘       │
                    │        │                         │
                    │   ┌────┴─────────────┐           │
                    │   │  Lambda Auditor  │◄── EventBridge Rule (Hourly)
                    │   └──────────────────┘           │
                    └─────────────────────────────────┘
```

### Infrastructure Workflow & Pipeline
1. **Client Dispatch**: The client connects to the web interface (built using high-fidelity dark glassmorphism and modern responsive layout tokens) and uploads a document.
2. **REST API Gateway**: Requests route through an AWS Application Load Balancer (ALB) that acts as the entry point and routes traffic to auto-scaled private EC2 nodes.
3. **Encrypted S3 Repository**: Secure payloads (e.g., PDFs, DOCXs) are transmitted to an encrypted Amazon S3 bucket with strict public access blocks.
4. **Metadata Index**: The document's index, user association, and upload status are persisted in an Amazon RDS MySQL database.
5. **Background Serverless Audit**: An AWS Lambda function is triggered hourly via an Amazon EventBridge Rule (or programmatically) to audit documents, calculate word/page statistics, and flag status updates.

---

## 🛠️ AWS Services Utilized

| Service | Architecture Role | Configuration Details |
|---------|-------------------|-----------------------|
| **Amazon VPC** | Network isolation | 2 Public Subnets + 2 Private Subnets across 2 AZs, NAT gateway, VPC S3 Endpoint |
| **Amazon EC2** | Web Server Host | Node.js Express REST API server running on Ubuntu 22.04 LTS (t2.micro) |
| **Amazon RDS** | Relational Database | MySQL 8.0 instance storing relational metadata schemas, user details, and index files |
| **Amazon S3** | Secure Object Store | Private bucket for documents with default SSE-S3 encryption and strict public access block |
| **AWS Lambda** | Background Auditor | Serverless Python 3.12 script calculating word count/pages and performing validation check |
| **Amazon EventBridge** | Event Engine | Cron rule triggering background Lambda auditor function every hour |
| **Application Load Balancer** | Traffic Management | Distributes HTTP (Port 80) traffic to target groups forwarding to Port 3000 on private EC2 instances |

---

## 📁 Repository Structure

```
├── database/
│   └── schema.sql                   # MySQL schema tables and initial seed data
│
├── backend/
│   ├── server.js                    # Express API router (10 primary endpoints)
│   ├── config/db.js                 # Database connection pool setup
│   ├── package.json                 # Node.js dependencies
│   └── .env.example                 # Dev environment setup variables
│
├── lambda/
│   ├── document_processor.py        # Python serverless document validator & auditor
│   └── requirements.txt             # PyMySQL serverless dependencies
│
├── frontend/
│   ├── index.html                   # High-fidelity Dashboard layout
│   ├── styles.css                   # Custom neon purple glassmorphism stylesheet
│   └── app.js                       # Frontend DOM bindings and API fallback clients
│
├── infrastructure/
│   ├── vpc-setup.md                 # Details on public/private subnets and security rules
│   ├── alb-setup.md                 # Setup details for Load Balancers and Target Groups
│   └── eventbridge-rule.json        # Rule configuration for cron execution
│
└── README.md
```

---

## 🗄️ Relational Database Design

The relational model implements a strict corporate governance mapping:
- A **User** belongs to multiple **Collections** (workspaces) via the junction table **User Collections** mapping permissions.
- A **Document** is uploaded by a single **User** and categorized under a specific **Collection**.

```
    USERS (1) ──────── (M) USER_COLLECTIONS (M) ──────── (1) COLLECTIONS
        │                                                     │
        └───────── (1) ───── (M) DOCUMENTS (M) ───── (1) ─────┘
```

### Table Dictionary
- `users`: User identity details, department metadata, and corporate credentials.
- `collections`: Logical folders or workspaces (e.g., "Standard Operating Procedures", "Financial Audits").
- `user_collections`: Junction mapping table resolving many-to-many associations between users and collections.
- `documents`: Indexed file names, S3 URIs, document sizes, audit state (`pending`, `processing`, `processed`, `failed`), word/page count metrics.

---

## 🔌 Core API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Service status checks (used by ALB) |
| `GET` | `/api/users` | List all registered users along with their collections |
| `POST` | `/api/users` | Create a new user account |
| `GET` | `/api/collections` | List all collections with active member counts |
| `POST` | `/api/collections` | Create a new collection workspace |
| `GET` | `/api/collections/:id/members` | List members registered to a collection |
| `POST` | `/api/documents/upload` | Upload file payload to S3 and insert RDS record |
| `GET` | `/api/documents` | List all metadata for files uploaded to the hub |
| `GET` | `/api/documents/:id` | Fetch metadata records for a single document |
| `GET` | `/api/documents/:id/download` | Acquire a secure, signed S3 download link for a file |
| `GET` | `/api/dashboard/stats` | Aggregated dashboard telemetry stats |

---

## 🚀 Quick Start (Local Development)

The frontend is fully equipped with local mock-data fallbacks. If the MySQL database or AWS endpoints are offline, the dashboard falls back to interactive simulated states so you can explore the user interface out-of-the-box.

### 1. Clone & Set Up Directory
```bash
git clone <your-repository-url>
cd team-report-management-aws-main
```

### 2. Configure Backend Service
```bash
cd backend
cp .env.example .env
# Edit .env variables to connect to your local MySQL/RDS instance or S3 bucket
npm install
npm run dev
```
The REST API server will run at `http://localhost:3000`.

### 3. Open Frontend Dashboard
Open `frontend/index.html` in any browser or launch it using a local static server. It will automatically connect to your backend at `http://localhost:3000/api` or use high-fidelity offline mock data if the API server is unavailable.

---

## 🔒 Security Posture

- **Network Containment**: Database, processing lambdas, and host application servers are hidden in private subnets, only accessible via ALB routes or VPC endpoints.
- **Security Groups**: Micro-perimeter rules block all port access; the EC2 node accepts inbound traffic *only* from the Application Load Balancer security group reference.
- **S3 Bucket Encryption**: Standard Server-Side Encryption (SSE-S3) + strict public access block + HTTPS transit encryption enforced.

---

## 📝 License
This project is licensed under the MIT License - see the LICENSE file for details.
