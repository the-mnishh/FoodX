// public/js/admin.js
// Handles Admin login, adding/editing/deleting food items, and updating customer order statuses.

let cachedFoods = [];

/**
 * Checks if the logged-in user is an admin and renders either the Admin Login card or the Dashboard.
 */
async function initAdminPage() {
  const adminLoginCard = document.getElementById('adminLoginCard');
  const adminDashboard = document.getElementById('adminDashboard');
  if (!adminLoginCard || !adminDashboard) return;

  const { getCurrentUser, showFormAlert } = window.FoodX;
  const user = await getCurrentUser();

  if (!user || user.role !== 'admin') {
    adminLoginCard.style.display = 'block';
    adminDashboard.style.display = 'none';

    if (user && user.role !== 'admin') {
      showFormAlert('adminLoginAlert', 'You are currently logged in as a customer. Please log in with an admin account.');
    }

    initAdminLoginForm();
    return;
  }

  adminLoginCard.style.display = 'none';
  adminDashboard.style.display = 'block';

  initAdminTabs();
  initAdminFoodForm();
  await loadCategoriesDropdown();
  await loadAdminFoods();
  await loadAdminOrders();
}

/**
 * Handles Admin login form submission right on admin.html.
 */
function initAdminLoginForm() {
  const form = document.getElementById('adminLoginForm');
  if (!form) return;

  const { showFormAlert } = window.FoodX;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('adminEmail').value.trim();
    const password = document.getElementById('adminPassword').value;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        showFormAlert('adminLoginAlert', data.error || 'Login failed.');
        return;
      }

      if (data.user.role !== 'admin') {
        showFormAlert('adminLoginAlert', 'This account does not have admin privileges.');
        return;
      }

      window.location.reload();
    } catch (error) {
      showFormAlert('adminLoginAlert', 'Server error during admin login.');
    }
  });
}

/**
 * Switches between "Manage Food Items" and "Manage Orders" tabs.
 */
function initAdminTabs() {
  const tabFoodsBtn = document.getElementById('tabFoodsBtn');
  const tabOrdersBtn = document.getElementById('tabOrdersBtn');
  const foodsTab = document.getElementById('adminFoodsTab');
  const ordersTab = document.getElementById('adminOrdersTab');

  tabFoodsBtn.addEventListener('click', () => {
    foodsTab.style.display = 'grid';
    ordersTab.style.display = 'none';
    tabFoodsBtn.className = 'btn btn-primary';
    tabOrdersBtn.className = 'btn btn-outline';
  });

  tabOrdersBtn.addEventListener('click', () => {
    foodsTab.style.display = 'none';
    ordersTab.style.display = 'block';
    tabOrdersBtn.className = 'btn btn-primary';
    tabFoodsBtn.className = 'btn btn-outline';
    loadAdminOrders();
  });
}

/**
 * Fetches categories from GET /api/foods/categories and populates the category <select>.
 */
async function loadCategoriesDropdown() {
  const select = document.getElementById('foodCategory');
  if (!select) return;

  const { escapeHtml } = window.FoodX;

  try {
    const res = await fetch('/api/foods/categories');
    const data = await res.json();
    if (res.ok && data.categories) {
      select.innerHTML = data.categories
        .map((cat) => `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`)
        .join('');
    }
  } catch (error) {
    console.error('Failed to load categories:', error);
  }
}

/**
 * Fetches all food items (including unavailable ones) and renders the admin food table.
 */
async function loadAdminFoods() {
  const tbody = document.getElementById('adminFoodsTableBody');
  if (!tbody) return;

  const { escapeHtml, formatCurrency } = window.FoodX;

  try {
    const res = await fetch('/api/foods?all=true', { credentials: 'include' });
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = '<tr><td colspan="5">Failed to load food items.</td></tr>';
      return;
    }

    cachedFoods = data.foods || [];

    if (cachedFoods.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5">No food items found.</td></tr>';
      return;
    }

    tbody.innerHTML = cachedFoods.map((food) => `
      <tr>
        <td>
          <strong>${escapeHtml(food.name)}</strong><br />
          <small style="color: var(--text-muted);">${food.is_veg ? '🟢 Veg' : '🔴 Non-Veg'}</small>
        </td>
        <td>${escapeHtml(food.category_name)}</td>
        <td>${formatCurrency(food.price)}</td>
        <td>${food.is_available ? 'Available' : 'Unavailable'}</td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-outline btn-sm edit-food-btn" data-id="${food.id}">Edit</button>
            <button class="btn btn-danger btn-sm delete-food-btn" data-id="${food.id}">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');

    // Bind Edit buttons
    tbody.querySelectorAll('.edit-food-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const food = cachedFoods.find((f) => f.id === Number(btn.dataset.id));
        if (food) populateFoodFormForEdit(food);
      });
    });

    // Bind Delete buttons
    tbody.querySelectorAll('.delete-food-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteFoodItem(Number(btn.dataset.id));
      });
    });
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="5">Error loading menu items.</td></tr>';
  }
}

/**
 * Fills the Admin Food Form with an existing dish's values for editing.
 */
function populateFoodFormForEdit(food) {
  document.getElementById('editFoodId').value = food.id;
  document.getElementById('foodName').value = food.name;
  document.getElementById('foodCategory').value = food.category_id;
  document.getElementById('foodPrice').value = food.price;
  document.getElementById('foodImage').value = food.image_url;
  document.getElementById('foodDescription').value = food.description;
  document.getElementById('foodIsVeg').checked = Boolean(food.is_veg);
  document.getElementById('foodIsAvailable').checked = Boolean(food.is_available);

  document.getElementById('foodFormTitle').textContent = `Edit: ${food.name}`;
  document.getElementById('saveFoodBtn').textContent = 'Update Food Item';
  document.getElementById('cancelEditBtn').style.display = 'inline-flex';
}

/**
 * Resets the Admin Food Form back to "Add New Food Item" mode.
 */
function resetFoodForm() {
  document.getElementById('adminFoodForm').reset();
  document.getElementById('editFoodId').value = '';
  document.getElementById('foodIsVeg').checked = true;
  document.getElementById('foodIsAvailable').checked = true;
  document.getElementById('foodFormTitle').textContent = 'Add New Food Item';
  document.getElementById('saveFoodBtn').textContent = 'Save Food Item';
  document.getElementById('cancelEditBtn').style.display = 'none';
}

/**
 * Handles creating or updating a food item via POST /api/foods or PUT /api/foods/:id.
 */
function initAdminFoodForm() {
  const form = document.getElementById('adminFoodForm');
  const cancelBtn = document.getElementById('cancelEditBtn');
  if (!form) return;

  const { showFormAlert, showToast } = window.FoodX;

  cancelBtn.addEventListener('click', resetFoodForm);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const editId = document.getElementById('editFoodId').value;
    const payload = {
      name: document.getElementById('foodName').value.trim(),
      category_id: Number(document.getElementById('foodCategory').value),
      price: Number(document.getElementById('foodPrice').value),
      image_url: document.getElementById('foodImage').value.trim(),
      description: document.getElementById('foodDescription').value.trim(),
      is_veg: document.getElementById('foodIsVeg').checked,
      is_available: document.getElementById('foodIsAvailable').checked
    };

    const url = editId ? `/api/foods/${editId}` : '/api/foods';
    const method = editId ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        showFormAlert('foodFormAlert', data.error || 'Could not save food item.', 'error');
        return;
      }

      showFormAlert('foodFormAlert', data.message || 'Saved successfully!', 'success');
      showToast(data.message || 'Food item saved!');
      resetFoodForm();
      await loadAdminFoods();
    } catch (error) {
      showFormAlert('foodFormAlert', 'Server error while saving food item.', 'error');
    }
  });
}

/**
 * Deletes a food item via DELETE /api/foods/:id.
 */
async function deleteFoodItem(foodId) {
  if (!confirm('Are you sure you want to delete this food item?')) return;

  const { showToast, showFormAlert } = window.FoodX;

  try {
    const res = await fetch(`/api/foods/${foodId}`, {
      method: 'DELETE',
      credentials: 'include'
    });

    const data = await res.json();
    if (!res.ok) {
      showFormAlert('foodFormAlert', data.error || 'Could not delete food item.', 'error');
      return;
    }

    showToast('Food item deleted.');
    await loadAdminFoods();
  } catch (error) {
    showToast('Error deleting food item.');
  }
}

/**
 * Loads all customer orders for the Admin Orders table and binds status dropdowns.
 */
async function loadAdminOrders() {
  const tbody = document.getElementById('adminOrdersTableBody');
  if (!tbody) return;

  const { escapeHtml, formatCurrency, showToast } = window.FoodX;

  try {
    const res = await fetch('/api/orders?all=true', { credentials: 'include' });
    const data = await res.json();

    if (!res.ok) {
      tbody.innerHTML = '<tr><td colspan="7">Failed to load orders.</td></tr>';
      return;
    }

    const orders = data.orders || [];
    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7">No customer orders yet.</td></tr>';
      return;
    }

    tbody.innerHTML = orders.map((order) => {
      const itemsList = (order.items || [])
        .map((i) => `${escapeHtml(i.food_name)} (${i.quantity})`)
        .join(', ');
      const isOnline = String(order.payment_method || '').startsWith('Online Payment');

      return `
        <tr>
          <td><strong>#${order.id}</strong></td>
          <td>
            ${escapeHtml(order.customer_name)}<br />
            <small style="color: var(--text-muted);">${escapeHtml(order.customer_email)}</small>
          </td>
          <td>${itemsList}</td>
          <td><strong>${formatCurrency(order.total_amount)}</strong></td>
          <td>
            ${escapeHtml(order.payment_method)}<br />
            <span class="payment-badge ${isOnline ? 'online' : 'cod'}" style="margin-left: 0; margin-top: 4px;">
              ${isOnline ? 'Paid Online' : 'COD'}
            </span>
          </td>
          <td>${escapeHtml(order.address)}</td>
          <td>
            <select class="filter-select admin-order-status" data-id="${order.id}">
              <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Preparing" ${order.status === 'Preparing' ? 'selected' : ''}>Preparing</option>
              <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
            </select>
          </td>
        </tr>
      `;
    }).join('');

    // Handle order status changes
    tbody.querySelectorAll('.admin-order-status').forEach((select) => {
      select.addEventListener('change', async () => {
        const orderId = Number(select.dataset.id);
        const status = select.value;

        try {
          const updateRes = await fetch(`/api/orders/${orderId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ status })
          });

          const updateData = await updateRes.json();
          if (!updateRes.ok) {
            showToast(updateData.error || 'Failed to update status.');
            return;
          }

          showToast(updateData.message || 'Order status updated!');
        } catch (error) {
          showToast('Server error updating order status.');
        }
      });
    });
  } catch (error) {
    tbody.innerHTML = '<tr><td colspan="7">Error loading orders.</td></tr>';
  }
}

document.addEventListener('DOMContentLoaded', initAdminPage);
