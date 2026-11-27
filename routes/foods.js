// routes/foods.js
// Handles browsing food categories/items (public) and managing food items (admin only).

const express = require('express');
const pool = require('../config/db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/foods/categories
 * Returns all food categories sorted by ID.
 */
router.get('/categories', async (req, res) => {
  try {
    const [categories] = await pool.query('SELECT id, name FROM categories ORDER BY id ASC');
    return res.json({ categories });
  } catch (error) {
    console.error('Error fetching categories:', error);
    return res.status(500).json({ error: 'Failed to load categories.' });
  }
});

/**
 * GET /api/foods
 * Lists food items with optional filtering by category, search keyword, and price sorting.
 * Query params: ?category=Pizza&search=burger&sort=price_asc|price_desc&all=true
 */
router.get('/', async (req, res) => {
  try {
    const { category, search, sort, all } = req.query;

    let sql = `
      SELECT f.id, f.category_id, c.name AS category_name, f.name, f.description,
             f.price, f.image_url, f.is_veg, f.is_available
      FROM food_items f
      INNER JOIN categories c ON f.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Unless admin requests ?all=true, only show available dishes to customers
    const isAdminRequest = all === 'true' && req.session?.user?.role === 'admin';
    if (!isAdminRequest) {
      sql += ' AND f.is_available = TRUE';
    }

    // Filter by category name (e.g., "Pizza") or numeric category ID
    if (category && category.toLowerCase() !== 'all') {
      if (/^\d+$/.test(category)) {
        sql += ' AND f.category_id = ?';
        params.push(Number(category));
      } else {
        sql += ' AND LOWER(c.name) = LOWER(?)';
        params.push(category.trim());
      }
    }

    // Filter by search text in dish name or description
    if (search && search.trim() !== '') {
      const keyword = `%${search.trim()}%`;
      sql += ' AND (f.name LIKE ? OR f.description LIKE ?)';
      params.push(keyword, keyword);
    }

    // Apply sorting
    if (sort === 'price_asc') {
      sql += ' ORDER BY f.price ASC';
    } else if (sort === 'price_desc') {
      sql += ' ORDER BY f.price DESC';
    } else {
      sql += ' ORDER BY f.id ASC';
    }

    const [foods] = await pool.query(sql, params);
    return res.json({ foods });
  } catch (error) {
    console.error('Error fetching food items:', error);
    return res.status(500).json({ error: 'Failed to load food items.' });
  }
});

/**
 * GET /api/foods/:id
 * Returns details for a single food item by its ID.
 */
router.get('/:id', async (req, res) => {
  try {
    const foodId = Number(req.params.id);
    if (!Number.isInteger(foodId) || foodId <= 0) {
      return res.status(400).json({ error: 'Invalid food ID.' });
    }

    const [rows] = await pool.query(
      `SELECT f.id, f.category_id, c.name AS category_name, f.name, f.description,
              f.price, f.image_url, f.is_veg, f.is_available
       FROM food_items f
       INNER JOIN categories c ON f.category_id = c.id
       WHERE f.id = ?`,
      [foodId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Food item not found.' });
    }

    return res.json({ food: rows[0] });
  } catch (error) {
    console.error('Error fetching food item:', error);
    return res.status(500).json({ error: 'Failed to load food item.' });
  }
});

/**
 * POST /api/foods (Admin only)
 * Adds a new food item to the menu.
 */
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { category_id, name, description, price, image_url, is_veg, is_available } = req.body;

    if (!category_id || !name || !description || price === undefined || !image_url) {
      return res.status(400).json({ error: 'Category, name, description, price, and image URL are required.' });
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: 'Price must be a positive number.' });
    }

    const vegFlag = is_veg === undefined ? true : Boolean(is_veg);
    const availableFlag = is_available === undefined ? true : Boolean(is_available);

    const [result] = await pool.query(
      `INSERT INTO food_items (category_id, name, description, price, image_url, is_veg, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id),
        name.trim(),
        description.trim(),
        numericPrice.toFixed(2),
        image_url.trim(),
        vegFlag,
        availableFlag
      ]
    );

    const [createdRows] = await pool.query(
      `SELECT f.*, c.name AS category_name
       FROM food_items f
       INNER JOIN categories c ON f.category_id = c.id
       WHERE f.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      message: 'Food item added successfully!',
      food: createdRows[0]
    });
  } catch (error) {
    console.error('Error adding food item:', error);
    return res.status(500).json({ error: 'Failed to add food item.' });
  }
});

/**
 * PUT /api/foods/:id (Admin only)
 * Updates an existing food item's details.
 */
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const foodId = Number(req.params.id);
    if (!Number.isInteger(foodId) || foodId <= 0) {
      return res.status(400).json({ error: 'Invalid food ID.' });
    }

    const { category_id, name, description, price, image_url, is_veg, is_available } = req.body;

    if (!category_id || !name || !description || price === undefined || !image_url) {
      return res.status(400).json({ error: 'All food fields are required.' });
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: 'Price must be a positive number.' });
    }

    const [result] = await pool.query(
      `UPDATE food_items
       SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, is_veg = ?, is_available = ?
       WHERE id = ?`,
      [
        Number(category_id),
        name.trim(),
        description.trim(),
        numericPrice.toFixed(2),
        image_url.trim(),
        Boolean(is_veg),
        is_available === undefined ? true : Boolean(is_available),
        foodId
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Food item not found.' });
    }

    const [updatedRows] = await pool.query(
      `SELECT f.*, c.name AS category_name
       FROM food_items f
       INNER JOIN categories c ON f.category_id = c.id
       WHERE f.id = ?`,
      [foodId]
    );

    return res.json({
      message: 'Food item updated successfully!',
      food: updatedRows[0]
    });
  } catch (error) {
    console.error('Error updating food item:', error);
    return res.status(500).json({ error: 'Failed to update food item.' });
  }
});

/**
 * DELETE /api/foods/:id (Admin only)
 * Deletes a food item from the menu.
 */
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const foodId = Number(req.params.id);
    if (!Number.isInteger(foodId) || foodId <= 0) {
      return res.status(400).json({ error: 'Invalid food ID.' });
    }

    const [result] = await pool.query('DELETE FROM food_items WHERE id = ?', [foodId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Food item not found.' });
    }

    return res.json({ message: 'Food item deleted successfully!' });
  } catch (error) {
    // Handle case where food item is linked to past customer orders
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        error: 'This dish is part of existing customer orders and cannot be deleted. You can mark it as unavailable instead.'
      });
    }
    console.error('Error deleting food item:', error);
    return res.status(500).json({ error: 'Failed to delete food item.' });
  }
});

module.exports = router;
