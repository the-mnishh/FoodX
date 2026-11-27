// public/js/auth.js
// Shared authentication helpers, navbar state, toast notifications, and login/signup forms.

/**
 * Escapes HTML special characters to prevent XSS when inserting database text into HTML.
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats a numeric price in Indian Rupees.
 */
function formatCurrency(amount) {
  return `₹${Number(amount || 0).toFixed(2)}`;
}

/**
 * Displays a short floating toast message at the bottom-right corner.
 */
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}

/**
 * Displays an error or success alert inside a form alert box.
 */
function showFormAlert(elementId, message, type = 'error') {
  const alertEl = document.getElementById(elementId);
  if (!alertEl) return;
  alertEl.textContent = message;
  alertEl.className = `alert alert-${type} show`;
}

/**
 * Fetches the currently logged-in user from the backend session.
 */
async function getCurrentUser() {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.loggedIn ? data.user : null;
  } catch (error) {
    console.error('Error checking auth status:', error);
    return null;
  }
}

/**
 * Fetches the cart item count for the logged-in user and updates the navbar badge.
 */
async function refreshCartBadge() {
  const badge = document.getElementById('navCartCount');
  if (!badge) return;

  try {
    const res = await fetch('/api/cart', { credentials: 'include' });
    if (!res.ok) {
      badge.textContent = '0';
      return;
    }
    const data = await res.json();
    badge.textContent = data.itemCount || 0;
  } catch (error) {
    badge.textContent = '0';
  }
}

/**
 * Logs out the current user and redirects to the login page.
 */
async function logoutUser() {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include'
    });
    window.location.href = '/login.html';
  } catch (error) {
    showToast('Failed to log out. Please try again.');
  }
}

/**
 * Updates the navigation bar based on whether a user or admin is logged in.
 */
async function initNavbar() {
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const navLinks = document.getElementById('navLinks');

  if (hamburgerBtn && navLinks) {
    hamburgerBtn.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });
  }

  const navAuthArea = document.getElementById('navAuthArea');
  const navAdminLink = document.getElementById('navAdminLink');
  if (!navAuthArea) return;

  const user = await getCurrentUser();

  if (user) {
    if (navAdminLink && user.role === 'admin') {
      navAdminLink.style.display = 'inline-flex';
    }

    navAuthArea.innerHTML = `
      <span class="nav-user-pill">Hi, ${escapeHtml(user.name.split(' ')[0])}</span>
      <button type="button" class="nav-btn btn-nav-primary" id="logoutBtn">Logout</button>
    `;

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', logoutUser);
    }

    await refreshCartBadge();
  } else {
    navAuthArea.innerHTML = `<a href="/login.html" class="btn-nav-primary">Login</a>`;
    const badge = document.getElementById('navCartCount');
    if (badge) badge.textContent = '0';
  }
}

/**
 * Handles the Login form submission on login.html.
 */
function initLoginForm() {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
      showFormAlert('loginAlert', 'Please enter both email and password.');
      return;
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        showFormAlert('loginAlert', data.error || 'Login failed.');
        return;
      }

      if (data.user.role === 'admin') {
        window.location.href = '/admin.html';
      } else {
        window.location.href = '/index.html';
      }
    } catch (error) {
      showFormAlert('loginAlert', 'Network error. Please make sure the server is running.');
    }
  });
}

/**
 * Handles the Signup form submission with client-side validation on signup.html.
 */
function initSignupForm() {
  const signupForm = document.getElementById('signupForm');
  if (!signupForm) return;

  signupForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const name = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const phone = document.getElementById('signupPhone').value.trim();
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('signupConfirmPassword').value;

    // Client-side validation
    if (name.length < 2) {
      showFormAlert('signupAlert', 'Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFormAlert('signupAlert', 'Please enter a valid email address.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      showFormAlert('signupAlert', 'Please enter a valid 10-digit phone number.');
      return;
    }
    if (password.length < 6) {
      showFormAlert('signupAlert', 'Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      showFormAlert('signupAlert', 'Passwords do not match.');
      return;
    }

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, phone, password, confirmPassword })
      });

      const data = await res.json();
      if (!res.ok) {
        showFormAlert('signupAlert', data.error || 'Signup failed.');
        return;
      }

      window.location.href = '/index.html';
    } catch (error) {
      showFormAlert('signupAlert', 'Network error. Please make sure the server is running.');
    }
  });
}

// Expose shared utilities globally for other page scripts
window.FoodX = {
  escapeHtml,
  formatCurrency,
  showToast,
  showFormAlert,
  getCurrentUser,
  refreshCartBadge,
  logoutUser
};

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initLoginForm();
  initSignupForm();
});
