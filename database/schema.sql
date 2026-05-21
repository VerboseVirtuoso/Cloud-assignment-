-- ============================================================
-- Enterprise Document & Policy Hub (DocuVault) — Database Schema
-- Database: Amazon RDS (MySQL 8.0)
-- ============================================================

-- Create the database
CREATE DATABASE IF NOT EXISTS docu_vault_db;
USE docu_vault_db;

-- ============================================================
-- 1. USERS TABLE
-- Stores user information
-- ============================================================
CREATE TABLE users (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    first_name    VARCHAR(50)  NOT NULL,
    last_name     VARCHAR(50)  NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    role_title    VARCHAR(100),
    department    VARCHAR(100),
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 2. COLLECTIONS TABLE
-- Stores collection/folder information
-- ============================================================
CREATE TABLE collections (
    collection_id   INT AUTO_INCREMENT PRIMARY KEY,
    collection_name VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 3. USER_COLLECTIONS JUNCTION TABLE (Many-to-Many)
-- A user can belong to/collaborate on multiple collections
-- A collection can have multiple users collaborating
-- ============================================================
CREATE TABLE user_collections (
    user_id          INT NOT NULL,
    collection_id    INT NOT NULL,
    joined_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    permission_level ENUM('Viewer', 'Editor', 'Admin') DEFAULT 'Viewer',
    PRIMARY KEY (user_id, collection_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (collection_id) REFERENCES collections(collection_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 4. DOCUMENTS TABLE
-- Stores document metadata; actual files are in Amazon S3
-- ============================================================
CREATE TABLE documents (
    document_id     INT AUTO_INCREMENT PRIMARY KEY,
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    user_id         INT NOT NULL,
    collection_id   INT NOT NULL,
    s3_bucket       VARCHAR(255) NOT NULL,
    s3_key          VARCHAR(500) NOT NULL,
    file_name       VARCHAR(255) NOT NULL,
    file_size_bytes BIGINT,
    file_type       VARCHAR(100),
    status          ENUM('pending', 'processing', 'processed', 'failed') 
                    DEFAULT 'pending',
    processed_at    TIMESTAMP NULL,
    word_count      INT NULL,
    page_count      INT NULL,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (collection_id) REFERENCES collections(collection_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 5. INDEXES for Performance
-- ============================================================
CREATE INDEX idx_documents_status ON documents(status);
CREATE INDEX idx_documents_user ON documents(user_id);
CREATE INDEX idx_documents_collection ON documents(collection_id);
CREATE INDEX idx_user_collections_collection ON user_collections(collection_id);

-- ============================================================
-- 6. SEED DATA — Sample Users
-- ============================================================
INSERT INTO users (first_name, last_name, email, role_title, department) VALUES
('Amit',    'Sharma',    'amit.sharma@company.com',    'Software Architect',     'Engineering'),
('Priya',   'Patel',     'priya.patel@company.com',    'Lead Analyst',           'Analytics'),
('Rahul',   'Verma',     'rahul.verma@company.com',    'Product Manager',        'Management'),
('Sneha',   'Gupta',     'sneha.gupta@company.com',    'Security Engineer',      'Security & Compliance'),
('Vikram',  'Singh',     'vikram.singh@company.com',   'QA Lead',                'Quality Assurance'),
('Neha',    'Reddy',     'neha.reddy@company.com',     'Lead UI Designer',       'Product Design'),
('Arjun',   'Kumar',     'arjun.kumar@company.com',    'Principal Engineer',     'Engineering'),
('Kavita',  'Joshi',     'kavita.joshi@company.com',   'Operations Specialist',  'Operations');

-- ============================================================
-- 7. SEED DATA — Sample Collections
-- ============================================================
INSERT INTO collections (collection_name, description) VALUES
('Standard Operating Procedures', 'Company-wide standard guidelines and procedures'),
('Product Design Guidelines',     'Figma assets, UI/UX templates, and design guidelines'),
('Security & Compliance Policies', 'System auditing protocols, HIPAA/SOC2 checkbooks'),
('Q1 Financial Audits',           'Quarterly financial analysis and review files'),
('Devops Deployment Playbooks',   'Playbooks and guides for setting up environments on AWS');

-- ============================================================
-- 8. SEED DATA — User-Collection Assignments (Many-to-Many)
-- ============================================================
INSERT INTO user_collections (user_id, collection_id, permission_level) VALUES
(1, 1, 'Editor'),        -- Amit → SOPs
(1, 5, 'Admin'),         -- Amit → DevOps (as Admin)
(2, 4, 'Admin'),         -- Priya → Financial Audits (as Admin)
(3, 1, 'Admin'),         -- Rahul → SOPs (as Admin)
(3, 2, 'Editor'),        -- Rahul → Product Design
(4, 3, 'Admin'),         -- Sneha → Security & Compliance (as Admin)
(4, 5, 'Editor'),        -- Sneha → DevOps
(5, 5, 'Viewer'),        -- Vikram → DevOps
(5, 1, 'Viewer'),        -- Vikram → SOPs
(6, 2, 'Admin'),         -- Neha → Product Design (as Admin)
(6, 4, 'Viewer'),        -- Neha → Financial Audits
(7, 5, 'Admin'),         -- Arjun → DevOps (as Admin)
(7, 3, 'Editor'),        -- Arjun → Security & Compliance
(8, 1, 'Editor'),        -- Kavita → SOPs
(8, 4, 'Editor');        -- Kavita → Financial Audits

-- ============================================================
-- 9. SEED DATA — Sample Documents
-- ============================================================
INSERT INTO documents (title, description, user_id, collection_id, s3_bucket, s3_key, file_name, file_size_bytes, file_type, status) VALUES
('Q1 Cloud Migration Roadmap',       'Quarterly roadmap on cloud migration checkpoints',  1, 1, 'enterprise-docs-bucket', 'docs/1/q1-cloud-migration.pdf',      'q1-cloud-migration.pdf',      204800, 'application/pdf', 'pending'),
('Sales Data Model Audit',           'Review of the core sales tables and ingestion data', 2, 4, 'enterprise-docs-bucket', 'docs/4/sales-analytics-audit.pdf',   'sales-analytics-audit.pdf',   153600, 'application/pdf', 'pending'),
('Core System Security Checklist',   'SOC2 Type II validation points and safeguards',     4, 3, 'enterprise-docs-bucket', 'docs/3/system-security-check.pdf',   'system-security-check.pdf',   307200, 'application/pdf', 'processed'),
('AWS Multi-Region Pipeline Guide',  'How-to guide for configuring AWS CodePipeline',      7, 5, 'enterprise-docs-bucket', 'docs/5/multiregion-pipeline-guide.pdf', 'multiregion-pipeline-guide.pdf', 102400, 'application/pdf', 'pending'),
('Mobile App Dark Theme Guidelines', 'Color scales and component libraries for dark UI',  6, 2, 'enterprise-docs-bucket', 'docs/2/mobile-dark-theme-guidelines.pdf', 'mobile-dark-theme-guidelines.pdf', 256000, 'application/pdf', 'pending');

-- ============================================================
-- 10. USEFUL VIEWS
-- ============================================================

-- View: User with their collections
CREATE VIEW vw_user_collections AS
SELECT 
    u.user_id,
    CONCAT(u.first_name, ' ', u.last_name) AS user_name,
    u.email,
    u.role_title,
    c.collection_id,
    c.collection_name,
    uc.permission_level,
    uc.joined_at
FROM users u
JOIN user_collections uc ON u.user_id = uc.user_id
JOIN collections c ON uc.collection_id = c.collection_id
ORDER BY u.user_id, c.collection_name;

-- View: Document details with user and collection info
CREATE VIEW vw_document_details AS
SELECT 
    d.document_id,
    d.title AS document_title,
    d.status,
    CONCAT(u.first_name, ' ', u.last_name) AS uploaded_by,
    u.email,
    c.collection_name,
    d.file_name,
    d.file_size_bytes,
    d.created_at AS uploaded_at,
    d.processed_at
FROM documents d
JOIN users u ON d.user_id = u.user_id
JOIN collections c ON d.collection_id = c.collection_id
ORDER BY d.created_at DESC;
