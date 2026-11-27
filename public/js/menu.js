// public/js/menu.js
// Handles displaying featured dishes on Home page and search/filter/sort on Menu page.

/**
 * Builds the HTML markup for a single food card.
 */
function createFoodCardHtml(food) {
  const { escapeHtml, formatCurrency } = window.FoodX;
  const vegLabel = food.is_veg ? 'Veg' : 'Non-Veg';
  const vegClass = food.is_veg ? 'veg' : 'nonveg';

  return `
    <article class="food-card">
      <div class="food-img-wrap">
        <img
          src="${escapeHtml(food.image_url)}"
          alt="${escapeHtml(food.name)}"
          onerror="this.onerror=null; this.src='/images/food-placeholder.svg';"
        />
        <span class="veg-badge">
          <span class="veg-dot ${vegClass}"></span> ${vegLabel}
        </span>
        <span class="category-pill">${escapeHtml(food.category_name)}</span>
      </div>
      <div class="food-body">
        <h3 class="food-title">${escapeHtml(food.name)}</h3>
        <p class="food-desc">${escapeHtml(food.description)}</p>
        <div class="food-footer">
          <span class="food-price">${formatCurrency(food.price)}</span>
          <button class="btn btn-primary btn-sm add-cart-btn" data-id="${food.id}">
            <i class="fas fa-cart-plus"></i> Add to Cart
          </button>
        </div>
      </div>
    </article>
  `;
}

/**
 * Sends a POST /api/cart request to add a dish to the logged-in user's cart.
 */
async function handleAddToCart(foodId) {
  const { showToast, refreshCartBadge } = window.FoodX;

  try {
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ food_id: foodId, quantity: 1 })
    });

    if (res.status === 401) {
      showToast('Please log in first to add items to your cart.');
      setTimeout(() => {
        window.location.href = '/login.html';
      }, 1000);
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not add item to cart.');
      return;
    }

    showToast(data.message || 'Added to cart!');
    await refreshCartBadge();
  } catch (error) {
    showToast('Server error. Could not add item.');
  }
}

/**
 * Binds click events on all "Add to Cart" buttons inside a container.
 */
function bindAddToCartButtons(container) {
  container.querySelectorAll('.add-cart-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const foodId = Number(button.dataset.id);
      handleAddToCart(foodId);
    });
  });
}

/**
 * Loads up to 6 featured dishes on index.html.
 */
async function loadFeaturedFoods() {
  const featuredGrid = document.getElementById('featuredGrid');
  if (!featuredGrid) return;

  try {
    const res = await fetch('/api/foods');
    const data = await res.json();

    if (!res.ok || !data.foods || data.foods.length === 0) {
      featuredGrid.innerHTML = '<p>No featured dishes available right now.</p>';
      return;
    }

    // Pick 6 dishes across different items for the home page showcase
    const featured = data.foods.slice(0, 6);
    featuredGrid.innerHTML = featured.map(createFoodCardHtml).join('');
    bindAddToCartButtons(featuredGrid);
  } catch (error) {
    featuredGrid.innerHTML = '<p>Unable to load dishes. Please try again later.</p>';
  }
}

/**
 * Loads and filters the full menu on menu.html.
 */
async function initMenuPage() {
  const menuGrid = document.getElementById('menuGrid');
  if (!menuGrid) return;

  const searchInput = document.getElementById('searchInput');
  const sortSelect = document.getElementById('sortSelect');
  const chipButtons = document.querySelectorAll('#categoryChips .chip');

  // Check if URL has ?category=... (e.g. from clicking a category card on Home page)
  const urlParams = new URLSearchParams(window.location.search);
  let activeCategory = urlParams.get('category') || 'all';

  // Highlight the active category chip
  chipButtons.forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.category.toLowerCase() === activeCategory.toLowerCase());
  });

  /**
   * Queries /api/foods with current search, category, and sort parameters.
   */
  async function fetchAndRenderMenu() {
    const params = new URLSearchParams();
    if (activeCategory && activeCategory !== 'all') {
      params.set('category', activeCategory);
    }
    if (searchInput && searchInput.value.trim() !== '') {
      params.set('search', searchInput.value.trim());
    }
    if (sortSelect && sortSelect.value !== '') {
      params.set('sort', sortSelect.value);
    }

    try {
      const res = await fetch(`/api/foods?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        menuGrid.innerHTML = '<p>Failed to load menu items.</p>';
        return;
      }

      if (data.foods.length === 0) {
        menuGrid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <i class="fas fa-utensils"></i>
            <h3>No Dishes Found</h3>
            <p>Try a different search keyword or category filter.</p>
          </div>
        `;
        return;
      }

      menuGrid.innerHTML = data.foods.map(createFoodCardHtml).join('');
      bindAddToCartButtons(menuGrid);
    } catch (error) {
      menuGrid.innerHTML = '<p>Error loading menu. Please check server connection.</p>';
    }
  }

  // Category chip clicks
  chipButtons.forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCategory = chip.dataset.category;
      chipButtons.forEach((btn) => btn.classList.remove('active'));
      chip.classList.add('active');
      fetchAndRenderMenu();
    });
  });

  // Search input with small debounce so typing feels smooth
  let searchTimer;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(fetchAndRenderMenu, 250);
    });
  }

  // Price sort change
  if (sortSelect) {
    sortSelect.addEventListener('change', fetchAndRenderMenu);
  }

  fetchAndRenderMenu();
}

document.addEventListener('DOMContentLoaded', () => {
  loadFeaturedFoods();
  initMenuPage();
});
