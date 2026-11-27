// public/js/cart.js
// Handles loading cart items, updating quantities, removing items, and showing the bill breakdown.

/**
 * Fetches the user's cart from GET /api/cart and renders the cart + bill summary.
 */
async function loadCart() {
  const container = document.getElementById('cartContainer');
  if (!container) return;

  const { escapeHtml, formatCurrency, showToast, refreshCartBadge } = window.FoodX;

  try {
    const res = await fetch('/api/cart', { credentials: 'include' });

    // If user is not logged in, prompt them to log in
    if (res.status === 401) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-lock"></i>
          <h2>Please Log In to View Your Cart</h2>
          <p style="margin: 10px 0 20px; color: var(--text-muted);">
            Your cart items are saved securely to your FoodX account.
          </p>
          <a href="/login.html" class="btn btn-primary">Login Now</a>
        </div>
      `;
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      container.innerHTML = `<p>${escapeHtml(data.error || 'Failed to load cart.')}</p>`;
      return;
    }

    const { items, summary } = data;

    if (!items || items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-shopping-basket"></i>
          <h2>Your Cart is Empty</h2>
          <p style="margin: 10px 0 20px; color: var(--text-muted);">
            Looks like you haven't added any delicious dishes yet!
          </p>
          <a href="/menu.html" class="btn btn-primary">Browse Menu</a>
        </div>
      `;
      await refreshCartBadge();
      return;
    }

    const itemsHtml = items.map((item) => {
      const lineTotal = Number(item.price) * Number(item.quantity);
      return `
        <div class="cart-item">
          <img
            src="${escapeHtml(item.image_url)}"
            alt="${escapeHtml(item.name)}"
            onerror="this.onerror=null; this.src='/images/food-placeholder.svg';"
          />
          <div class="cart-item-info">
            <h3>${escapeHtml(item.name)}</h3>
            <p style="font-size: 0.84rem; color: var(--text-muted);">
              ${item.is_veg ? '🟢 Veg' : '🔴 Non-Veg'} &bull; ${formatCurrency(item.price)} each
            </p>
          </div>
          <div class="qty-controls">
            <button class="qty-btn qty-dec" data-id="${item.id}" data-qty="${item.quantity}">-</button>
            <span>${item.quantity}</span>
            <button class="qty-btn qty-inc" data-id="${item.id}" data-qty="${item.quantity}">+</button>
          </div>
          <div style="min-width: 90px; text-align: right;">
            <div class="cart-item-price">${formatCurrency(lineTotal)}</div>
          </div>
          <button class="btn btn-danger btn-sm remove-cart-btn" data-id="${item.id}" title="Remove item">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      `;
    }).join('');

    const deliveryDisplay = summary.deliveryCharge === 0
      ? '<span style="color: var(--veg-green); font-weight: 600;">FREE</span>'
      : formatCurrency(summary.deliveryCharge);

    container.innerHTML = `
      <div class="cart-layout">
        <div class="panel-card">
          <h2 style="margin-bottom: 12px;">Cart Items (${data.itemCount})</h2>
          ${itemsHtml}
        </div>

        <div class="panel-card">
          <h2 style="margin-bottom: 14px;">Bill Summary</h2>
          <div class="promo-note">
            🎉 Orders ₹500 or above get <strong>10% OFF</strong> and <strong>FREE Delivery</strong>!
          </div>

          <div class="bill-row">
            <span>Item Subtotal</span>
            <span>${formatCurrency(summary.subtotal)}</span>
          </div>
          <div class="bill-row">
            <span>GST / Tax (5%)</span>
            <span>${formatCurrency(summary.gst)}</span>
          </div>
          <div class="bill-row">
            <span>Delivery Charge</span>
            <span>${deliveryDisplay}</span>
          </div>
          <div class="bill-row discount">
            <span>Discount</span>
            <span>- ${formatCurrency(summary.discount)}</span>
          </div>
          <div class="bill-row grand-total">
            <span>Grand Total</span>
            <span>${formatCurrency(summary.grandTotal)}</span>
          </div>

          <a href="/checkout.html" class="btn btn-primary btn-block" style="margin-top: 18px;">
            Proceed to Checkout <i class="fas fa-arrow-right"></i>
          </a>
          <a href="/menu.html" class="btn btn-outline btn-block" style="margin-top: 10px;">
            Add More Items
          </a>
        </div>
      </div>
    `;

    // Attach quantity update handlers
    container.querySelectorAll('.qty-dec').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const newQty = Number(btn.dataset.qty) - 1;
        updateCartItemQuantity(id, newQty);
      });
    });

    container.querySelectorAll('.qty-inc').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const newQty = Number(btn.dataset.qty) + 1;
        updateCartItemQuantity(id, newQty);
      });
    });

    // Attach remove item handlers
    container.querySelectorAll('.remove-cart-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        removeCartItem(id);
      });
    });

    await refreshCartBadge();
  } catch (error) {
    showToast('Error loading cart.');
  }
}

/**
 * Calls PUT /api/cart/:id to update the quantity of a cart item.
 */
async function updateCartItemQuantity(cartId, quantity) {
  const { showToast } = window.FoodX;

  try {
    const res = await fetch(`/api/cart/${cartId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ quantity })
    });

    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not update quantity.');
      return;
    }

    await loadCart();
  } catch (error) {
    showToast('Failed to update cart.');
  }
}

/**
 * Calls DELETE /api/cart/:id to remove an item from the cart.
 */
async function removeCartItem(cartId) {
  const { showToast } = window.FoodX;

  try {
    const res = await fetch(`/api/cart/${cartId}`, {
      method: 'DELETE',
      credentials: 'include'
    });

    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not remove item.');
      return;
    }

    showToast('Item removed from cart.');
    await loadCart();
  } catch (error) {
    showToast('Failed to remove item.');
  }
}

document.addEventListener('DOMContentLoaded', loadCart);
