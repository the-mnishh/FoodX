// config/db.js
// This file creates and exports a MySQL connection pool using mysql2/promise.
// Using a pool allows the server to reuse database connections efficiently.

const mysql = require('mysql2/promise');
require('dotenv').config();

// Create a MySQL connection pool with settings from the .env file
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',
  port: Number(process.env.DB_PORT) || 4000,
  user: process.env.DB_USER || '2nJmd4Q4wZZVZc9.root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'foodx_db',
  // Cloud MySQL (TiDB Cloud etc.) needs SSL. Set DB_SSL=true to enable it.
  ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test the database connection once when the server starts
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('Connected to MySQL database successfully.');
    connection.release();
  } catch (error) {
    console.error('Database connection failed:', error.message);
  }
}

testConnection();

module.exports = pool;
