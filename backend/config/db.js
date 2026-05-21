// ============================================================
// Database Configuration — Amazon RDS MySQL Connection
// ============================================================
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
    host:            process.env.DB_HOST,
    port:            parseInt(process.env.DB_PORT) || 3306,
    user:            process.env.DB_USER,
    password:        process.env.DB_PASSWORD,
    database:        process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit:    10,
    queueLimit:         0,
    enableKeepAlive:    true,
    keepAliveInitialDelay: 0
});

// Test connection on startup
pool.getConnection()
    .then(conn => {
        console.log('✅ Connected to Amazon RDS MySQL successfully');
        conn.release();
    })
    .catch(err => {
        console.error('❌ Failed to connect to RDS MySQL:', err.message);
    });

module.exports = pool;
