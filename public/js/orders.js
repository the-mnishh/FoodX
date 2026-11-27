// public/js/orders.js
// Handles the Checkout flow (placing orders + bill confirmation) and the My Orders history page.

/**
 * Initializes the Checkout page: checks login, displays cart summary, and submits the order.
 */
async function initCheckoutPage() {
  const checkoutSection = document.getElementById('checkoutSection');
  const summaryCard = document.getElementById('checkoutSummaryCard');
  const confirmationSection = document.getElementById('orderConfirmationSection');
  const checkoutForm = document.getElementById('checkoutForm');
  if (!checkoutSection || !summaryCard || !checkoutForm) return;

  const { getCurrentUser, escapeHtml, formatCurrency, showFormAlert, refreshCartBadge } = window.FoodX;

  const user = await getCurrentUser();
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  // Pre-fill the customer's phone number if available
  const phoneInput = document.getElementById('deliveryPhone');
  if (phoneInput && user.phone) {
    phoneInput.value = user.phone;
  }

  // Load current cart to show order summary
  // Declared here (before the try block) so QR code can read the actual total
  let cartGrandTotal = 0;

  try {
    const res = await fetch('/api/cart', { credentials: 'include' });
    const data = await res.json();

    if (!res.ok || !data.items || data.items.length === 0) {
      checkoutSection.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <i class="fas fa-shopping-cart"></i>
          <h2>Your Cart is Empty</h2>
          <p style="margin: 10px 0 20px; color: var(--text-muted);">
            Add some food items before proceeding to checkout.
          </p>
          <a href="/menu.html" class="btn btn-primary">Explore Menu</a>
        </div>
      `;
      return;
    }

    const { items, summary } = data;
    // Store grand total so the QR code can embed the exact amount
    cartGrandTotal = summary.grandTotal;
    const itemsHtml = items.map((item) => `
      <div class="order-item-row">
        <span>${escapeHtml(item.name)} &times; ${item.quantity}</span>
        <span>${formatCurrency(Number(item.price) * Number(item.quantity))}</span>
      </div>
    `).join('');

    summaryCard.innerHTML = `
      <h2 style="margin-bottom: 14px;">Order Summary</h2>
      <div class="order-items-mini" style="border-bottom: 1px solid var(--border-warm); padding-bottom: 12px; margin-bottom: 14px;">
        ${itemsHtml}
      </div>
      <div class="bill-row">
        <span>Subtotal</span>
        <span>${formatCurrency(summary.subtotal)}</span>
      </div>
      <div class="bill-row">
        <span>GST / Tax (5%)</span>
        <span>${formatCurrency(summary.gst)}</span>
      </div>
      <div class="bill-row">
        <span>Delivery Charge</span>
        <span>${summary.deliveryCharge === 0 ? 'FREE' : formatCurrency(summary.deliveryCharge)}</span>
      </div>
      <div class="bill-row discount">
        <span>Discount</span>
        <span>- ${formatCurrency(summary.discount)}</span>
      </div>
      <div class="bill-row grand-total">
        <span>Grand Total</span>
        <span>${formatCurrency(summary.grandTotal)}</span>
      </div>
    `;
  } catch (error) {
    showFormAlert('checkoutError', 'Unable to load cart summary.');
  }

  // Payment mode & online channel state
  let selectedPaymentMode = 'Cash on Delivery';
  let selectedOnlineChannel = 'UPI';
  let selectedUpiSub = 'id'; // 'id' or 'qr'
  let upiQrInstance = null; // holds the QRCode object

  const MERCHANT_UPI = 'rajbharm022-2@okhdfcbank';
  const MERCHANT_NAME = 'Manish Kumar Rajbhar';

  const paymentOptionCards = document.querySelectorAll('#paymentModeOptions .payment-option-card');
  const onlinePanel = document.getElementById('onlinePaymentPanel');
  const channelTabs = document.querySelectorAll('#onlineChannelTabs .payment-subtab');
  const placeOrderBtn = document.getElementById('placeOrderBtn');

  const channelFieldContainers = {
    UPI: document.getElementById('onlineFieldsUPI'),
    Card: document.getElementById('onlineFieldsCard'),
    'Net Banking': document.getElementById('onlineFieldsNetBanking')
  };

  function updatePlaceOrderButtonLabel(disabled = false) {
    if (!placeOrderBtn) return;
    placeOrderBtn.disabled = disabled;
    if (disabled) {
      placeOrderBtn.textContent = selectedPaymentMode === 'Online Payment'
        ? 'Processing Payment...'
        : 'Placing Order...';
      return;
    }
    placeOrderBtn.innerHTML = selectedPaymentMode === 'Online Payment'
      ? '<i class="fas fa-lock"></i> Pay &amp; Place Order'
      : '<i class="fas fa-check-circle"></i> Place Order';
  }

  /** Builds the UPI deep-link string and renders/refreshes the QR canvas. */
  function renderUpiQr(amount) {
    const qrCanvasEl = document.getElementById('upiQrCanvas');
    const qrAmountEl = document.getElementById('qrAmountDisplay');
    if (!qrCanvasEl) return;

    const amountFixed = Number(amount || 0).toFixed(2);
    if (qrAmountEl) {
      qrAmountEl.textContent = `Amount to pay: ₹${amountFixed}`;
    }

    const upiString =
      `upi://pay?pa=${encodeURIComponent(MERCHANT_UPI)}` +
      `&pn=${encodeURIComponent(MERCHANT_NAME)}` +
      `&am=${amountFixed}` +
      `&cu=INR` +
      `&tn=${encodeURIComponent('FoodX Order')}`;

    // Clear previous QR
    qrCanvasEl.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      upiQrInstance = new QRCode(qrCanvasEl, {
        text: upiString,
        width: 200,
        height: 200,
        colorDark: '#3E2723',
        colorLight: '#FFFFFF',
        correctLevel: QRCode.CorrectLevel.M
      });
    } else {
      qrCanvasEl.innerHTML = '<p style="color:var(--accent-red);">QR library not loaded. Please refresh.</p>';
    }
  }

  /** Shows/hides UPI sub-panels (Enter ID vs Scan QR). */
  function switchUpiSub(sub) {
    selectedUpiSub = sub;
    const idPanel = document.getElementById('upiPanelId');
    const qrPanel = document.getElementById('upiPanelQr');
    document.querySelectorAll('#upiSubTabs .payment-subtab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.upiSub === sub);
    });
    if (idPanel) idPanel.style.display = sub === 'id' ? 'block' : 'none';
    if (qrPanel) qrPanel.style.display = sub === 'qr' ? 'block' : 'none';
    if (sub === 'qr') renderUpiQr(cartGrandTotal);
  }

  // Bind UPI sub-tab buttons
  document.querySelectorAll('#upiSubTabs .payment-subtab').forEach((btn) => {
    btn.addEventListener('click', () => switchUpiSub(btn.dataset.upiSub));
  });

  paymentOptionCards.forEach((card) => {
    const radio = card.querySelector('input[type="radio"]');
    card.addEventListener('click', () => {
      if (radio) radio.checked = true;
      selectedPaymentMode = radio ? radio.value : 'Cash on Delivery';
      paymentOptionCards.forEach((c) => c.classList.toggle('active', c === card));
      if (onlinePanel) {
        onlinePanel.style.display = selectedPaymentMode === 'Online Payment' ? 'block' : 'none';
      }
      updatePlaceOrderButtonLabel(false);
    });
  });

  channelTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      selectedOnlineChannel = tab.dataset.channel;
      channelTabs.forEach((t) => t.classList.toggle('active', t === tab));
      Object.entries(channelFieldContainers).forEach(([channel, el]) => {
        if (el) el.style.display = channel === selectedOnlineChannel ? 'block' : 'none';
      });
    });
  });

  // Quick UPI suffix chips (e.g., @okicici, @ybl, @paytm, @upi)
  const upiInput = document.getElementById('upiId');
  document.querySelectorAll('.upi-app-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (!upiInput) return;
      const suffix = chip.dataset.upiSuffix || '@upi';
      const prefix = (upiInput.value.split('@')[0] || 'foodxuser').trim();
      upiInput.value = `${prefix}${suffix}`;
      upiInput.focus();
    });
  });

  // Auto-format card number (groups of 4) and expiry (MM/YY)
  const cardNumberInput = document.getElementById('cardNumber');
  if (cardNumberInput) {
    cardNumberInput.addEventListener('input', () => {
      const digits = cardNumberInput.value.replace(/\D/g, '').slice(0, 16);
      cardNumberInput.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    });
  }

  const cardExpiryInput = document.getElementById('cardExpiry');
  if (cardExpiryInput) {
    cardExpiryInput.addEventListener('input', () => {
      const digits = cardExpiryInput.value.replace(/\D/g, '').slice(0, 4);
      cardExpiryInput.value = digits.length > 2
        ? `${digits.slice(0, 2)}/${digits.slice(2)}`
        : digits;
    });
  }

  // Handle Place Order form submission
  checkoutForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const address = document.getElementById('deliveryAddress').value.trim();
    const phone = document.getElementById('deliveryPhone').value.trim();
    const payment_method = selectedPaymentMode;

    if (address.length < 5) {
      showFormAlert('checkoutError', 'Please enter a complete delivery address.');
      return;
    }

    if (phone.replace(/\D/g, '').length < 10) {
      showFormAlert('checkoutError', 'Please enter a valid 10-digit phone number.');
      return;
    }

    let payment_details = null;
    if (payment_method === 'Online Payment') {
      if (selectedOnlineChannel === 'UPI') {
        if (selectedUpiSub === 'qr') {
          // QR payment: user has scanned and paid directly to merchant UPI
          payment_details = { channel: 'UPI', upiId: 'rajbharm022-2@okhdfcbank', via: 'QR' };
        } else {
          const upiId = (document.getElementById('upiId')?.value || '').trim();
          if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) {
            showFormAlert('checkoutError', 'Please enter a valid UPI ID (e.g., yourname@okicici).');
            return;
          }
          payment_details = { channel: 'UPI', upiId };
        }
      } else if (selectedOnlineChannel === 'Card') {
        const cardName = (document.getElementById('cardName')?.value || '').trim();
        const cardNumber = (document.getElementById('cardNumber')?.value || '').replace(/\D/g, '');
        const cardExpiry = (document.getElementById('cardExpiry')?.value || '').trim();
        const cardCvv = (document.getElementById('cardCvv')?.value || '').trim();

        if (cardName.length < 2) {
          showFormAlert('checkoutError', 'Please enter the cardholder name.');
          return;
        }
        if (!/^\d{16}$/.test(cardNumber)) {
          showFormAlert('checkoutError', 'Please enter a valid 16-digit card number.');
          return;
        }
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
          showFormAlert('checkoutError', 'Please enter a valid expiry date (MM/YY).');
          return;
        }
        if (!/^\d{3,4}$/.test(cardCvv)) {
          showFormAlert('checkoutError', 'Please enter a valid 3 or 4 digit CVV.');
          return;
        }
        payment_details = { channel: 'Card', cardName, cardNumber, cardExpiry, cardCvv };
      } else if (selectedOnlineChannel === 'Net Banking') {
        const bank = (document.getElementById('netBankingBank')?.value || '').trim();
        if (!bank) {
          showFormAlert('checkoutError', 'Please choose a bank for Net Banking.');
          return;
        }
        payment_details = { channel: 'Net Banking', bank };
      }
    }

    updatePlaceOrderButtonLabel(true);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ address, phone, payment_method, payment_details })
      });

      const data = await res.json();
      if (!res.ok) {
        showFormAlert('checkoutError', data.error || 'Could not place order.');
        updatePlaceOrderButtonLabel(false);
        return;
      }

      // Refresh navbar cart badge to 0
      await refreshCartBadge();

      // Show Order Confirmation with full bill
      const order = data.order;
      const bill = order.bill;
      const isOnlinePaid = String(order.payment_method || '').startsWith('Online Payment');
      const orderedItemsHtml = order.items.map((item) => `
        <div class="order-item-row">
          <span>${escapeHtml(item.name)} &times; ${item.quantity}</span>
          <span>${formatCurrency(Number(item.price) * Number(item.quantity))}</span>
        </div>
      `).join('');

      checkoutSection.style.display = 'none';
      confirmationSection.style.display = 'block';
      confirmationSection.innerHTML = `
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="font-size: 3rem; color: var(--veg-green); margin-bottom: 8px;">
            <i class="fas fa-check-circle"></i>
          </div>
          <h2>${isOnlinePaid ? 'Payment Successful & Order Confirmed! 🎉' : 'Order Confirmed! 🎉'}</h2>
          <p style="color: var(--text-muted);">
            Thank you for ordering with FoodX! Your order <strong>#${order.id}</strong> is currently <strong>${escapeHtml(order.status)}</strong>.
          </p>
        </div>

        <div style="background: var(--bg-cream); padding: 16px; border-radius: 12px; margin-bottom: 18px; font-size: 0.92rem;">
          <p><strong>Delivery Address:</strong> ${escapeHtml(order.address)}</p>
          <p>
            <strong>Payment Method:</strong> ${escapeHtml(order.payment_method)}
            <span class="payment-badge ${isOnlinePaid ? 'online' : 'cod'}">
              ${isOnlinePaid ? 'Paid Online' : 'Pay on Delivery'}
            </span>
          </p>
          ${order.transaction_id ? `<p><strong>Transaction ID:</strong> ${escapeHtml(order.transaction_id)}</p>` : ''}
        </div>

        <h3 style="margin-bottom: 10px;">Final Bill</h3>
        <div class="order-items-mini" style="border-bottom: 1px solid var(--border-warm); padding-bottom: 12px; margin-bottom: 12px;">
          ${orderedItemsHtml}
        </div>
        <div class="bill-row">
          <span>Subtotal</span>
          <span>${formatCurrency(bill.subtotal)}</span>
        </div>
        <div class="bill-row">
          <span>GST / Tax (5%)</span>
          <span>${formatCurrency(bill.gst)}</span>
        </div>
        <div class="bill-row">
          <span>Delivery Charge</span>
          <span>${bill.deliveryCharge === 0 ? 'FREE' : formatCurrency(bill.deliveryCharge)}</span>
        </div>
        <div class="bill-row discount">
          <span>Discount</span>
          <span>- ${formatCurrency(bill.discount)}</span>
        </div>
        <div class="bill-row grand-total">
          <span>${isOnlinePaid ? 'Total Paid' : 'Total Payable'}</span>
          <span>${formatCurrency(bill.grandTotal)}</span>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 22px;">
          <a href="/orders.html" class="btn btn-primary">View My Orders</a>
          <a href="/menu.html" class="btn btn-outline">Order More Food</a>
        </div>
      `;
    } catch (error) {
      showFormAlert('checkoutError', 'Server error while placing your order.');
      updatePlaceOrderButtonLabel(false);
    }
  });
}

/**
 * Loads past orders for the logged-in user on orders.html.
 */
async function initOrdersPage() {
  const ordersList = document.getElementById('ordersList');
  if (!ordersList) return;

  const { escapeHtml, formatCurrency } = window.FoodX;

  try {
    const res = await fetch('/api/orders', { credentials: 'include' });

    if (res.status === 401) {
      ordersList.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-lock"></i>
          <h2>Please Log In to View Your Orders</h2>
          <p style="margin: 10px 0 20px; color: var(--text-muted);">
            Sign in to track your current and past FoodX orders.
          </p>
          <a href="/login.html" class="btn btn-primary">Login Now</a>
        </div>
      `;
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      ordersList.innerHTML = `<p>${escapeHtml(data.error || 'Failed to load orders.')}</p>`;
      return;
    }

    if (!data.orders || data.orders.length === 0) {
      ordersList.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-box-open"></i>
          <h2>No Orders Yet</h2>
          <p style="margin: 10px 0 20px; color: var(--text-muted);">
            You haven't placed any orders yet. Explore our menu and order something tasty!
          </p>
          <a href="/menu.html" class="btn btn-primary">Explore Menu</a>
        </div>
      `;
      return;
    }

    ordersList.innerHTML = data.orders.map((order) => {
      const orderDate = new Date(order.created_at).toLocaleString();
      const isOnlinePaid = String(order.payment_method || '').startsWith('Online Payment');
      const itemsHtml = (order.items || []).map((item) => `
        <div class="order-item-row">
          <span>${escapeHtml(item.food_name)} &times; ${item.quantity}</span>
          <span>${formatCurrency(Number(item.price) * Number(item.quantity))}</span>
        </div>
      `).join('');

      return `
        <article class="order-card">
          <div class="order-header">
            <div>
              <h3>Order #${order.id}</h3>
              <small style="color: var(--text-muted);">${escapeHtml(orderDate)}</small>
            </div>
            <span class="status-badge status-${escapeHtml(order.status)}">${escapeHtml(order.status)}</span>
          </div>

          <div class="order-items-mini">
            ${itemsHtml}
          </div>

          <div style="border-top: 1px solid var(--border-warm); padding-top: 12px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; font-size: 0.9rem;">
            <div>
              <p><strong>Address:</strong> ${escapeHtml(order.address)}</p>
              <p>
                <strong>Payment:</strong> ${escapeHtml(order.payment_method)}
                <span class="payment-badge ${isOnlinePaid ? 'online' : 'cod'}">
                  ${isOnlinePaid ? 'Paid Online' : 'COD'}
                </span>
              </p>
            </div>
            <div style="font-size: 1.15rem; font-weight: 700; color: var(--accent-red);">
              Total: ${formatCurrency(order.total_amount)}
            </div>
          </div>
        </article>
      `;
    }).join('');
  } catch (error) {
    ordersList.innerHTML = '<p>Unable to load your orders. Please try again later.</p>';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCheckoutPage();
  initOrdersPage();
});
