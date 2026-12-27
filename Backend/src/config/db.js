// Cấu hình Connection Pool kết nối tới MySQL (laptop_store_db)
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'laptop_store_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
});

const testConnection = async () => {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    console.log('Kết nối MySQL (laptop_store_db) thành công!');
  } finally {
    connection.release();
  }
};

module.exports = pool;
module.exports.testConnection = testConnection;
