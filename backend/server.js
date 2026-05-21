// ============================================================
// Enterprise Document & Policy Hub (DocuVault) — Express.js Backend API
// Deployed on: Amazon EC2 behind Application Load Balancer
// ============================================================

const express    = require('express');
const cors       = require('cors');
const morgan     = require('morgan');
const multer     = require('multer');
const path       = require('path');
const { v4: uuidv4 } = require('uuid');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
require('dotenv').config();

const pool = require('./config/db');

const app  = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// Middleware
// ============================================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined'));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ============================================================
// AWS S3 Client Configuration
// ============================================================
const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'ap-south-1',
    credentials: {
        accessKeyId:     process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

const S3_BUCKET = process.env.S3_BUCKET_NAME || 'enterprise-docs-bucket';

// ============================================================
// Multer — File Upload Configuration (memory storage for S3)
// ============================================================
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain'
        ];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only PDF, DOC, DOCX, and TXT files are allowed'));
        }
    }
});

// ============================================================
// HEALTH CHECK — Required by ALB Target Group
// ============================================================
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status:    'healthy',
        service:   'DocuVault Document Management API',
        timestamp: new Date().toISOString(),
        uptime:    process.uptime()
    });
});

// ============================================================
// USER ENDPOINTS
// ============================================================

// GET /api/users — List all users with their collection associations
app.get('/api/users', async (req, res) => {
    try {
        const [users] = await pool.query(`
            SELECT u.user_id, u.first_name, u.last_name, u.email,
                   u.role_title, u.department, u.created_at
            FROM users u
            ORDER BY u.first_name ASC
        `);

        // Fetch collection associations for each user
        for (let usr of users) {
            const [collections] = await pool.query(`
                SELECT c.collection_id, c.collection_name, uc.permission_level
                FROM user_collections uc
                JOIN collections c ON uc.collection_id = c.collection_id
                WHERE uc.user_id = ?
            `, [usr.user_id]);
            usr.collections = collections;
        }

        res.json({ success: true, data: users });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch users' });
    }
});

// POST /api/users — Create a new user
app.post('/api/users', async (req, res) => {
    try {
        const { first_name, last_name, email, role_title, department } = req.body;

        if (!first_name || !last_name || !email) {
            return res.status(400).json({ success: false, error: 'first_name, last_name, and email are required' });
        }

        const [result] = await pool.query(
            'INSERT INTO users (first_name, last_name, email, role_title, department) VALUES (?, ?, ?, ?, ?)',
            [first_name, last_name, email, role_title || null, department || null]
        );

        res.status(201).json({
            success: true,
            data: { user_id: result.insertId, first_name, last_name, email, role_title, department }
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, error: 'User with this email already exists' });
        }
        console.error('Error creating user:', error);
        res.status(500).json({ success: false, error: 'Failed to create user' });
    }
});

// ============================================================
// COLLECTION ENDPOINTS
// ============================================================

// GET /api/collections — List all collections
app.get('/api/collections', async (req, res) => {
    try {
        const [collections] = await pool.query(`
            SELECT c.collection_id, c.collection_name, c.description, c.created_at,
                   COUNT(uc.user_id) AS member_count
            FROM collections c
            LEFT JOIN user_collections uc ON c.collection_id = uc.collection_id
            GROUP BY c.collection_id
            ORDER BY c.collection_name ASC
        `);
        res.json({ success: true, data: collections });
    } catch (error) {
        console.error('Error fetching collections:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch collections' });
    }
});

// POST /api/collections — Create a new collection
app.post('/api/collections', async (req, res) => {
    try {
        const { collection_name, description } = req.body;

        if (!collection_name) {
            return res.status(400).json({ success: false, error: 'collection_name is required' });
        }

        const [result] = await pool.query(
            'INSERT INTO collections (collection_name, description) VALUES (?, ?)',
            [collection_name, description || null]
        );

        res.status(201).json({
            success: true,
            data: { collection_id: result.insertId, collection_name, description }
        });
    } catch (error) {
        console.error('Error creating collection:', error);
        res.status(500).json({ success: false, error: 'Failed to create collection' });
    }
});

// GET /api/collections/:id/members — Get members of a specific collection
app.get('/api/collections/:id/members', async (req, res) => {
    try {
        const [members] = await pool.query(`
            SELECT u.user_id, u.first_name, u.last_name, u.email,
                   u.role_title, uc.permission_level, uc.joined_at
            FROM user_collections uc
            JOIN users u ON uc.user_id = u.user_id
            WHERE uc.collection_id = ?
            ORDER BY uc.permission_level DESC, u.first_name ASC
        `, [req.params.id]);

        res.json({ success: true, data: members });
    } catch (error) {
        console.error('Error fetching collection members:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch collection members' });
    }
});

// POST /api/collections/:id/members — Assign user to collection
app.post('/api/collections/:id/members', async (req, res) => {
    try {
        const { user_id, permission_level } = req.body;
        const collection_id = req.params.id;

        await pool.query(
            'INSERT INTO user_collections (user_id, collection_id, permission_level) VALUES (?, ?, ?)',
            [user_id, collection_id, permission_level || 'Viewer']
        );

        res.status(201).json({ success: true, message: 'User assigned to collection' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, error: 'User is already in this collection' });
        }
        console.error('Error assigning member:', error);
        res.status(500).json({ success: false, error: 'Failed to assign user to collection' });
    }
});

// ============================================================
// DOCUMENT ENDPOINTS
// ============================================================

// GET /api/documents — List all documents with user and collection info
app.get('/api/documents', async (req, res) => {
    try {
        const [documents] = await pool.query(`
            SELECT d.document_id, d.title, d.description, d.file_name, d.file_type,
                   d.file_size_bytes, d.status, d.word_count, d.page_count,
                   d.created_at, d.processed_at,
                   CONCAT(u.first_name, ' ', u.last_name) AS uploaded_by,
                   u.email AS uploader_email,
                   c.collection_name
            FROM documents d
            JOIN users u ON d.user_id = u.user_id
            JOIN collections c ON d.collection_id = c.collection_id
            ORDER BY d.created_at DESC
        `);
        res.json({ success: true, data: documents });
    } catch (error) {
        console.error('Error fetching documents:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch documents' });
    }
});

// GET /api/documents/:id — Get specific document details
app.get('/api/documents/:id', async (req, res) => {
    try {
        const [documents] = await pool.query(`
            SELECT d.*, 
                   CONCAT(u.first_name, ' ', u.last_name) AS uploaded_by,
                   u.email AS uploader_email,
                   c.collection_name
            FROM documents d
            JOIN users u ON d.user_id = u.user_id
            JOIN collections c ON d.collection_id = c.collection_id
            WHERE d.document_id = ?
        `, [req.params.id]);

        if (documents.length === 0) {
            return res.status(404).json({ success: false, error: 'Document not found' });
        }

        res.json({ success: true, data: documents[0] });
    } catch (error) {
        console.error('Error fetching document:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch document' });
    }
});

// POST /api/documents/upload — Upload document file to S3 and save metadata to RDS
app.post('/api/documents/upload', upload.single('document_file'), async (req, res) => {
    try {
        const { title, description, user_id, collection_id } = req.body;
        const file = req.file;

        if (!title || !user_id || !collection_id || !file) {
            return res.status(400).json({
                success: false,
                error: 'title, user_id, collection_id, and document_file are required'
            });
        }

        // Generate unique S3 key
        const fileExtension = path.extname(file.originalname);
        const s3Key = `docs/${collection_id}/${Date.now()}-${uuidv4()}${fileExtension}`;

        // Upload file to Amazon S3
        const uploadParams = {
            Bucket:      S3_BUCKET,
            Key:         s3Key,
            Body:        file.buffer,
            ContentType: file.mimetype,
            Metadata: {
                'uploaded-by': user_id.toString(),
                'collection-id': collection_id.toString(),
                'original-name': file.originalname
            }
        };

        await s3Client.send(new PutObjectCommand(uploadParams));
        console.log(`✅ File uploaded to S3: s3://${S3_BUCKET}/${s3Key}`);

        // Save document metadata to RDS
        const [result] = await pool.query(
            `INSERT INTO documents (title, description, user_id, collection_id, 
                                    s3_bucket, s3_key, file_name, file_size_bytes, file_type, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
            [title, description || null, user_id, collection_id,
             S3_BUCKET, s3Key, file.originalname, file.size, file.mimetype]
        );

        res.status(201).json({
            success: true,
            data: {
                document_id: result.insertId,
                title,
                file_name:   file.originalname,
                file_size:   file.size,
                s3_location: `s3://${S3_BUCKET}/${s3Key}`,
                status:      'pending'
            }
        });
    } catch (error) {
        console.error('Error uploading document:', error);
        res.status(500).json({ success: false, error: 'Failed to upload document' });
    }
});

// GET /api/documents/:id/download — Get pre-signed URL for document download
app.get('/api/documents/:id/download', async (req, res) => {
    try {
        const [documents] = await pool.query(
            'SELECT s3_bucket, s3_key, file_name FROM documents WHERE document_id = ?',
            [req.params.id]
        );

        if (documents.length === 0) {
            return res.status(404).json({ success: false, error: 'Document not found' });
        }

        const { s3_bucket, s3_key, file_name } = documents[0];

        const command = new GetObjectCommand({
            Bucket: s3_bucket,
            Key:    s3_key,
            ResponseContentDisposition: `attachment; filename="${file_name}"`
        });

        const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });

        res.json({ success: true, data: { download_url: signedUrl, file_name } });
    } catch (error) {
        console.error('Error generating download URL:', error);
        res.status(500).json({ success: false, error: 'Failed to generate download URL' });
    }
});

// GET /api/dashboard/stats — Dashboard statistics
app.get('/api/dashboard/stats', async (req, res) => {
    try {
        const [[{ total_users }]]       = await pool.query('SELECT COUNT(*) as total_users FROM users');
        const [[{ total_collections }]] = await pool.query('SELECT COUNT(*) as total_collections FROM collections');
        const [[{ total_documents }]]   = await pool.query('SELECT COUNT(*) as total_documents FROM documents');
        const [[{ pending_documents }]] = await pool.query("SELECT COUNT(*) as pending_documents FROM documents WHERE status = 'pending'");
        const [[{ processed_documents }]] = await pool.query("SELECT COUNT(*) as processed_documents FROM documents WHERE status = 'processed'");

        const [recentDocuments] = await pool.query(`
            SELECT d.document_id, d.title, d.status, d.created_at,
                   CONCAT(u.first_name, ' ', u.last_name) AS uploaded_by,
                   c.collection_name
            FROM documents d
            JOIN users u ON d.user_id = u.user_id
            JOIN collections c ON d.collection_id = c.collection_id
            ORDER BY d.created_at DESC
            LIMIT 5
        `);

        res.json({
            success: true,
            data: {
                total_users,
                total_collections,
                total_documents,
                pending_documents,
                processed_documents,
                recent_documents: recentDocuments
            }
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ success: false, error: 'Failed to fetch dashboard stats' });
    }
});

// ============================================================
// Catch-all — Serve frontend
// ============================================================
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ============================================================
// Error handling middleware
// ============================================================
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ success: false, error: 'File size exceeds 10MB limit' });
        }
        return res.status(400).json({ success: false, error: err.message });
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
});

// ============================================================
// Start Server
// ============================================================
app.listen(PORT, '0.0.0.0', () => {
    console.log(`
    ╔═══════════════════════════════════════════════════╗
    ║   DocuVault Document Management API               ║
    ║   Running on port: ${PORT}                           ║
    ║   Environment: ${process.env.NODE_ENV || 'development'}                  ║
    ╚═══════════════════════════════════════════════════╝
    `);
});

module.exports = app;
