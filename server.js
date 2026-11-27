// server.js
// Main entry point for the FoodX Express backend server.

const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
require('dotenv').config();

// Import route modules
const authRoutes = require('./routes/auth');
const foodRoutes = require('./routes/foods');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== MIDDLEWARE ====================

// Allow cross-origin requests while preserving session cookies
app.use(cors({
  origin: true,
  credentials: true
}));

// Parse incoming JSON and URL-encoded form payloads
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configure express-session to keep track of logged-in users
app.use(session({
  secret: process.env.SESSION_SECRET || 'foodx_default_secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false, // Set to true when using HTTPS in production
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Serve all frontend HTML, CSS, JS, and image files from the public/ directory
app.use(express.static(path.join(__dirname, 'public')));

// ==================== API ROUTES ====================

app.use('/api/auth', authRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);

// Health check endpoint to verify the server is running
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'FoodX' });
});

// Return JSON 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler for unexpected server errors
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

// ==================== START SERVER ====================

app.listen(PORT, () => {
  console.log(`FoodX server is running at http://localhost:${PORT}`);
});
