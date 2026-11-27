// routes/cart.js
// Handles reading, adding, updating, and removing items from a logged-in user's cart.

const express = require('express');
const pool = require('../config/db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

/**
 * Calculates the itemized bill summary for a list of cart/order items.
 * - GST/Tax: 5% of subtotal
 * - Delivery Charge: ₹40 (Free on orders ₹500 or above)
 * - Discount: 10% off on orders ₹500 or above
 */
function calculateBill(items) {
  const subtotal = items.reduce((sum, item) => {
    return sum + Number(item.price) * Number(item.quantity);
  }, 0);

  const roundedSubtotal = Number(subtotal.toFixed(2));
  const gst = Number((roundedSubtotal * 0.05).toFixed(2));
  const deliveryCharge = roundedSubtotal === 0 ? 0 : (roundedSubtotal >= 500 ? 0 : 40);
  const discount = roundedSubtotal >= 500 ? Number((roundedSubtotal * 0.10).toFixed(2)) : 0;
  const grandTotal = Number((roundedSubtotal + gst + deliveryCharge - discount).toFixed(2));

  return {
    subtotal: roundedSubtotal,
    gst,
    deliveryCharge,
    discount,
    grandTotal
  };
}

/**
 * GET /api/cart
 * Returns all cart items, total item count, and calculated bill summary for the logged-in user.
 */
router.get('/', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const [items] = await pool.query(
      `SELECT c.id, c.food_id, c.quantity, f.name, f.description, f.price,
              f.image_url, f.is_veg, cat.name AS category_name
       FROM cart c
       INNER JOIN food_items f ON c.food_id = f.id
       INNER JOIN categories cat ON f.category_id = cat.id
       WHERE c.user_id = ?
       ORDER BY c.id DESC`,
      [userId]
    );

    const itemCount = items.reduce((total, item) => total + item.quantity, 0);
    const summary = calculateBill(items);

    return res.json({
      items,
      itemCount,
      summary
    });
  } catch (error) {
    console.error('Error fetching cart:', error);
    return res.status(500).json({ error: 'Failed to load cart.' });
  }
});

/**
 * POST /api/cart
 * Adds a food item to the logged-in user's cart or increases its quantity if already present.
 */
router.post('/', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const foodId = Number(req.body.food_id);
    const quantity = req.body.quantity ? Number(req.body.quantity) : 1;

    if (!Number.isInteger(foodId) || foodId <= 0) {
      return res.status(400).json({ error: 'Valid food_id is required.' });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
    }

    // Verify the food item exists and is available
    const [foodRows] = await pool.query(
      'SELECT id, name, is_available FROM food_items WHERE id = ?',
      [foodId]
    );

    if (foodRows.length === 0 || !foodRows[0].is_available) {
      return res.status(404).json({ error: 'Food item is unavailable or does not exist.' });
    }

    // Insert new cart row, or increment quantity if the item is already in the cart
    await pool.query(
      `INSERT INTO cart (user_id, food_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [userId, foodId, quantity]
    );

    // Fetch updated cart count for the navbar badge
    const [countRows] = await pool.query(
      'SELECT COALESCE(SUM(quantity), 0) AS itemCount FROM cart WHERE user_id = ?',
      [userId]
    );

    return res.status(201).json({
      message: `${foodRows[0].name} added to cart!`,
      itemCount: Number(countRows[0].itemCount)
    });
  } catch (error) {
    console.error('Error adding to cart:', error);
    return res.status(500).json({ error: 'Failed to add item to cart.' });
  }
});

/**
 * PUT /api/cart/:id
 * Updates the quantity of a specific cart row (or removes it if quantity <= 0).
 */
router.put('/:id', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const cartId = Number(req.params.id);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(cartId) || cartId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item ID.' });
    }

    if (!Number.isInteger(quantity)) {
      return res.status(400).json({ error: 'Valid quantity is required.' });
    }

    // If quantity drops to 0 or below, delete the item from the cart
    if (quantity <= 0) {
      const [delResult] = await pool.query(
        'DELETE FROM cart WHERE id = ? AND user_id = ?',
        [cartId, userId]
      );
      if (delResult.affectedRows === 0) {
        return res.status(404).json({ error: 'Cart item not found.' });
      }
      return res.json({ message: 'Item removed from cart.' });
    }

    const [result] = await pool.query(
      'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
      [quantity, cartId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    return res.json({ message: 'Cart quantity updated.' });
  } catch (error) {
    console.error('Error updating cart:', error);
    return res.status(500).json({ error: 'Failed to update cart item.' });
  }
});

/**
 * DELETE /api/cart/:id
 * Removes a single item from the logged-in user's cart.
 */
router.delete('/:id', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const cartId = Number(req.params.id);

    if (!Number.isInteger(cartId) || cartId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item ID.' });
    }

    const [result] = await pool.query(
      'DELETE FROM cart WHERE id = ? AND user_id = ?',
      [cartId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    return res.json({ message: 'Item removed from cart.' });
  } catch (error) {
    console.error('Error deleting cart item:', error);
    return res.status(500).json({ error: 'Failed to remove item from cart.' });
  }
});

// Attach calculateBill so orders.js can reuse the exact same billing rules
router.calculateBill = calculateBill;

module.exports = router;
