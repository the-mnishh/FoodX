// routes/orders.js
// Handles placing new orders, viewing customer orders, and admin order management.

const express = require('express');
const pool = require('../config/db');
const { requireLogin, requireAdmin } = require('../middleware/auth');
const { calculateBill } = require('./cart');

const router = express.Router();

const ALLOWED_STATUSES = ['Pending', 'Preparing', 'Delivered'];
const ONLINE_CHANNELS = ['UPI', 'Card', 'Net Banking'];

/**
 * Validates payment method and online payment details without persisting sensitive fields.
 * Returns either { error } or { paymentMethod, isOnline, transactionId }.
 */
function validatePaymentSelection(paymentMethod, paymentDetails) {
  const rawMethod = (paymentMethod || 'Cash on Delivery').trim();

  if (rawMethod === 'Cash on Delivery') {
    return {
      paymentMethod: 'Cash on Delivery',
      isOnline: false,
      transactionId: null
    };
  }

  if (rawMethod !== 'Online Payment') {
    return { error: 'Unsupported payment method selected.' };
  }

  const channel = paymentDetails && typeof paymentDetails.channel === 'string'
    ? paymentDetails.channel.trim()
    : '';

  if (!ONLINE_CHANNELS.includes(channel)) {
    return { error: 'Please select an online payment option (UPI, Card, or Net Banking).' };
  }

  if (channel === 'UPI') {
    const upiId = (paymentDetails.upiId || '').trim();
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) {
      return { error: 'Please enter a valid UPI ID (e.g., yourname@okicici).' };
    }
  } else if (channel === 'Card') {
    const cardName = (paymentDetails.cardName || '').trim();
    const cardDigits = (paymentDetails.cardNumber || '').replace(/\D/g, '');
    const expiry = (paymentDetails.cardExpiry || '').trim();
    const cvv = (paymentDetails.cardCvv || '').trim();

    if (cardName.length < 2) {
      return { error: 'Please enter the cardholder name.' };
    }
    if (!/^\d{16}$/.test(cardDigits)) {
      return { error: 'Please enter a valid 16-digit card number.' };
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      return { error: 'Please enter a valid card expiry date in MM/YY format.' };
    }
    if (!/^\d{3,4}$/.test(cvv)) {
      return { error: 'Please enter a valid 3 or 4 digit CVV.' };
    }
  } else if (channel === 'Net Banking') {
    const bank = (paymentDetails.bank || '').trim();
    if (!bank) {
      return { error: 'Please select a bank for Net Banking.' };
    }
  }

  const transactionId = `FXPAY-${Date.now().toString(36).toUpperCase()}`;
  return {
    paymentMethod: `Online Payment (${channel})`,
    isOnline: true,
    transactionId
  };
}

/**
 * POST /api/orders
 * Places a new order from the logged-in user's cart inside a database transaction.
 */
router.post('/', requireLogin, async (req, res) => {
  let connection;

  try {
    const userId = req.session.user.id;
    const { address, phone, payment_method, payment_details } = req.body;

    // 1. Validate checkout inputs
    if (!address || address.trim().length < 5) {
      return res.status(400).json({ error: 'Please enter a valid delivery address (at least 5 characters).' });
    }

    if (!phone || phone.replace(/\D/g, '').length < 10) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit contact phone number.' });
    }

    const paymentCheck = validatePaymentSelection(payment_method, payment_details);
    if (paymentCheck.error) {
      return res.status(400).json({ error: paymentCheck.error });
    }

    const selectedPayment = paymentCheck.paymentMethod;

    // 2. Start a transaction so order creation and cart clearing happen atomically
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // 3. Get the user's current cart items with authoritative prices from food_items
    const [cartItems] = await connection.query(
      `SELECT c.food_id, c.quantity, f.name, f.price, f.image_url, f.is_veg
       FROM cart c
       INNER JOIN food_items f ON c.food_id = f.id
       WHERE c.user_id = ?`,
      [userId]
    );

    if (cartItems.length === 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Your cart is empty. Add some food before checking out.' });
    }

    // 4. Calculate the grand total using the shared bill helper
    const bill = calculateBill(cartItems);
    const fullAddress = `${address.trim()} | Phone: ${phone.trim()}`;

    // 5. Insert the order record
    const [orderResult] = await connection.query(
      `INSERT INTO orders (user_id, total_amount, address, payment_method, status)
       VALUES (?, ?, ?, ?, 'Pending')`,
      [userId, bill.grandTotal, fullAddress, selectedPayment]
    );

    const orderId = orderResult.insertId;

    // 6. Insert each cart item into order_items
    for (const item of cartItems) {
      await connection.query(
        `INSERT INTO order_items (order_id, food_id, quantity, price)
         VALUES (?, ?, ?, ?)`,
        [orderId, item.food_id, item.quantity, item.price]
      );
    }

    // 7. Clear the user's cart
    await connection.query('DELETE FROM cart WHERE user_id = ?', [userId]);

    await connection.commit();

    return res.status(201).json({
      message: 'Order placed successfully!',
      order: {
        id: orderId,
        total_amount: bill.grandTotal,
        address: fullAddress,
        payment_method: selectedPayment,
        payment_status: paymentCheck.isOnline ? 'Paid' : 'Pending',
        transaction_id: paymentCheck.transactionId,
        status: 'Pending',
        created_at: new Date().toISOString(),
        items: cartItems,
        bill
      }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('Error placing order:', error);
    return res.status(500).json({ error: 'Failed to place order. Please try again.' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

/**
 * GET /api/orders
 * Returns orders for the logged-in customer.
 * If an admin passes ?all=true, returns all orders across all customers.
 */
router.get('/', requireLogin, async (req, res) => {
  try {
    const isAdminAll = req.query.all === 'true' && req.session.user.role === 'admin';

    let ordersQuery = `
      SELECT o.id, o.user_id, u.name AS customer_name, u.email AS customer_email,
             o.total_amount, o.address, o.payment_method, o.status, o.created_at
      FROM orders o
      INNER JOIN users u ON o.user_id = u.id
    `;
    const params = [];

    if (!isAdminAll) {
      ordersQuery += ' WHERE o.user_id = ?';
      params.push(req.session.user.id);
    }

    ordersQuery += ' ORDER BY o.created_at DESC, o.id DESC';

    const [orders] = await pool.query(ordersQuery, params);

    // Fetch all items for the returned orders in a single query
    if (orders.length > 0) {
      const orderIds = orders.map((order) => order.id);
      const [orderItems] = await pool.query(
        `SELECT oi.order_id, oi.food_id, oi.quantity, oi.price,
                f.name AS food_name, f.image_url, f.is_veg
         FROM order_items oi
         INNER JOIN food_items f ON oi.food_id = f.id
         WHERE oi.order_id IN (?)`,
        [orderIds]
      );

      // Group items by order_id
      const itemsByOrder = {};
      for (const item of orderItems) {
        if (!itemsByOrder[item.order_id]) {
          itemsByOrder[item.order_id] = [];
        }
        itemsByOrder[item.order_id].push(item);
      }

      for (const order of orders) {
        order.items = itemsByOrder[order.id] || [];
      }
    }

    return res.json({ orders });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return res.status(500).json({ error: 'Failed to load orders.' });
  }
});

/**
 * PUT /api/orders/:id/status (Admin only)
 * Updates an order's status to Pending, Preparing, or Delivered.
 */
router.put('/:id/status', requireAdmin, async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}`
      });
    }

    const [result] = await pool.query(
      'UPDATE orders SET status = ? WHERE id = ?',
      [status, orderId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    return res.json({
      message: `Order #${orderId} status updated to ${status}.`,
      status
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({ error: 'Failed to update order status.' });
  }
});

module.exports = router;
