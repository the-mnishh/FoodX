// routes/auth.js
// Handles user registration (signup), login, logout, and checking the current session.

const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../config/db');

const router = express.Router();

/**
 * Helper to validate basic email format.
 */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Helper to validate a phone number (10 to 15 digits).
 */
function isValidPhone(phone) {
  const digitsOnly = phone.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
}

/**
 * POST /api/auth/signup
 * Registers a new customer account after validating inputs and hashing the password.
 */
router.post('/signup', async (req, res) => {
  try {
    const { name, email, phone, password, confirmPassword } = req.body;

    // 1. Check that all required fields are present
    if (!name || !email || !phone || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long.' });
    }

    if (!isValidEmail(trimmedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    if (!isValidPhone(trimmedPhone)) {
      return res.status(400).json({ error: 'Please enter a valid phone number (at least 10 digits).' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    // 2. Check if an account with this email already exists
    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE email = ?',
      [trimmedEmail]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // 3. Hash the password securely using bcrypt (10 salt rounds)
    const hashedPassword = await bcrypt.hash(password, 10);

    // 4. Insert the new user into the database (always defaults to 'customer')
    const [result] = await pool.query(
      'INSERT INTO users (name, email, phone, password, role) VALUES (?, ?, ?, ?, ?)',
      [trimmedName, trimmedEmail, trimmedPhone, hashedPassword, 'customer']
    );

    // 5. Save user info in the session so they are logged in right away
    const user = {
      id: result.insertId,
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      role: 'customer'
    };

    req.session.user = user;

    return res.status(201).json({
      message: 'Account created successfully!',
      user
    });
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ error: 'Server error during signup. Please try again.' });
  }
});

/**
 * POST /api/auth/login
 * Authenticates a user (customer or admin) by email and password and creates a session.
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Validate inputs
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const trimmedEmail = email.trim().toLowerCase();

    // 2. Look up user by email
    const [rows] = await pool.query(
      'SELECT id, name, email, phone, password, role FROM users WHERE email = ?',
      [trimmedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const foundUser = rows[0];

    // 3. Verify password against the stored bcrypt hash
    const isMatch = await bcrypt.compare(password, foundUser.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // 4. Store safe user details (excluding password) in the session
    const user = {
      id: foundUser.id,
      name: foundUser.name,
      email: foundUser.email,
      phone: foundUser.phone,
      role: foundUser.role
    };

    req.session.user = user;

    return res.json({
      message: 'Logged in successfully!',
      user
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Server error during login. Please try again.' });
  }
});

/**
 * POST /api/auth/logout
 * Destroys the active session and clears the session cookie.
 */
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err);
      return res.status(500).json({ error: 'Could not log out. Please try again.' });
    }
    res.clearCookie('connect.sid');
    return res.json({ message: 'Logged out successfully.' });
  });
});

/**
 * GET /api/auth/me
 * Returns the currently logged-in user from the session, or null if not logged in.
 */
router.get('/me', (req, res) => {
  if (req.session && req.session.user) {
    return res.json({
      loggedIn: true,
      user: req.session.user
    });
  }
  return res.json({
    loggedIn: false,
    user: null
  });
});

module.exports = router;
