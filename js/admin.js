/* =========================================
   KhoBau Digital — Admin Dashboard
   (Session-based PHP auth)
   ========================================= */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const formatPrice = (amount) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

function escapeAttr(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getStoredUser() {
    try {
        const data = localStorage.getItem('khobau_user');
        return data ? JSON.parse(data) : null;
    } catch (_) { return null; }
}

async function apiFetch(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };

    // Separate route from query params — prevents double-? in URL
    let route = path.startsWith('/') ? path.substring(1) : path;
    let extraParams = '';
    const qIdx = route.indexOf('?');
    if (qIdx !== -1) {
        extraParams = '&' + route.substring(qIdx + 1);
        route = route.substring(0, qIdx);
    }

    const res = await fetch(`/api/index.php?route=${route}${extraParams}`, {
        ...options,
        headers,
        credentials: 'same-origin',
    });
    const data = await res.json();

    // Session expired
    if (res.status === 401) {
        localStorage.removeItem('khobau_user');
        window.location.href = '/';
        return;
    }

    if (!res.ok) throw { status: res.status, ...data };
    return data;
}

let toastTimer = null;
function showToast(message) {
    const toast = $('#toast');
    toast.innerHTML = `✓ ${message}`;
    clearTimeout(toastTimer);
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

/* =========================================
   AUTH GUARD
   ========================================= */
function checkAdminAuth() {
    const user = getStoredUser();
    if (!user || user.role !== 'admin') {
        window.location.href = '/';
        return false;
    }
    $('#admin-email').textContent = user.email;
    return true;
}

/* =========================================
   INIT
   ========================================= */
document.addEventListener('DOMContentLoaded', () => {
    if (!checkAdminAuth()) return;

    // Navigation
    $$('.admin-nav-item').forEach((btn) => {
        btn.addEventListener('click', () => {
            $$('.admin-nav-item').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            loadSection(btn.dataset.section);
        });
    });

    // Logout
    $('#admin-logout').addEventListener('click', () => {
        fetch('/api/index.php?route=auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
        localStorage.removeItem('khobau_user');
        window.location.href = '/';
    });

    // Modal close
    $('#admin-modal-overlay').addEventListener('click', (e) => {
        if (e.target === $('#admin-modal-overlay')) closeAdminModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAdminModal();
    });

    // Load default section
    loadSection('dashboard');
});

function openAdminModal() {
    $('#admin-modal-overlay').classList.add('open');
}

function closeAdminModal() {
    $('#admin-modal-overlay').classList.remove('open');
}

/* =========================================
   SECTION LOADER
   ========================================= */
let currentDashboardPeriod = '30';

function loadSection(section) {
    const main = $('#admin-main');
    main.innerHTML = '<div class="admin-loading"><p>Loading...</p></div>';

    switch (section) {
        case 'dashboard': loadDashboard(); break;
        case 'products': loadProducts(); break;
        case 'users': loadUsers(); break;
        case 'orders': loadOrders(); break;
        case 'vouchers': loadVouchers(); break;
        case 'chat': loadChat(); break;
    }
}

/* =========================================
   PRODUCTS
   ========================================= */
async function loadProducts() {
    try {
        const data = await apiFetch('/admin/products');
        const products = data.products;

        const activeCount = products.filter((p) => p.is_active).length;
        const totalStock = products.reduce((s, p) => s + p.stock_quantity, 0);

        $('#admin-main').innerHTML = `
      <div class="admin-section-header">
        <h2>Products</h2>
        <button class="btn-primary-sm" id="add-product-btn">+ Add Product</button>
      </div>
      <div class="admin-stats">
        <div class="stat-card"><div class="stat-label">Total Products</div><div class="stat-value">${products.length}</div></div>
        <div class="stat-card"><div class="stat-label">Active</div><div class="stat-value">${activeCount}</div></div>
        <div class="stat-card"><div class="stat-label">Total Stock</div><div class="stat-value">${totalStock}</div></div>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr>
            <th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th>
          </tr></thead>
          <tbody>
            ${products.map((p) => `<tr>
              <td><img class="product-thumb" src="${p.image_url}" alt="" /></td>
              <td><strong>${p.name}</strong></td>
              <td>${p.category}</td>
              <td>${formatPrice(p.price)}</td>
              <td>${p.stock_quantity}</td>
              <td><span class="status-badge ${p.is_active ? 'status-active' : 'status-blocked'}">${p.is_active ? 'Active' : 'Inactive'}</span></td>
              <td>
                <button class="action-btn edit-product" data-id="${p.id}">Edit</button>
                ${p.is_active
                ? `<button class="action-btn danger deactivate-product" data-id="${p.id}">Deactivate</button>`
                : `<button class="action-btn activate-product" data-id="${p.id}">Activate</button>`}
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

        // Event listeners
        $('#add-product-btn').addEventListener('click', () => showProductForm());

        document.querySelectorAll('.edit-product').forEach((btn) => {
            btn.addEventListener('click', () => {
                const p = products.find((x) => x.id == btn.dataset.id);
                if (p) showProductForm(p);
            });
        });

        document.querySelectorAll('.deactivate-product').forEach((btn) => {
            btn.addEventListener('click', async () => {
                await apiFetch(`/admin/products/${btn.dataset.id}`, { method: 'DELETE' });
                showToast('Product deactivated');
                loadProducts();
            });
        });

        document.querySelectorAll('.activate-product').forEach((btn) => {
            btn.addEventListener('click', async () => {
                await apiFetch(`/admin/products/${btn.dataset.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ is_active: 1 }),
                });
                showToast('Product activated');
                loadProducts();
            });
        });
    } catch (err) {
        console.error(err);
        $('#admin-main').innerHTML = `<p style="color:var(--danger)">Failed to load products</p>`;
    }
}

function showProductForm(product = null) {
    const isEdit = !!product;
    const modal = $('#admin-modal');

    modal.innerHTML = `
    <h3>${isEdit ? 'Edit Product' : 'Add Product'}</h3>
    <form id="product-form">
      <div class="form-group">
        <label>Name</label>
        <input type="text" name="name" value="${escapeAttr(product?.name)}" required />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Category</label>
          <select name="category">
            <option value="Streaming" ${product?.category === 'Streaming' ? 'selected' : ''}>Streaming</option>
            <option value="Productivity" ${product?.category === 'Productivity' ? 'selected' : ''}>Productivity</option>
            <option value="Learning" ${product?.category === 'Learning' ? 'selected' : ''}>Learning</option>
            <option value="Cloud Storage" ${product?.category === 'Cloud Storage' ? 'selected' : ''}>Cloud Storage</option>
          </select>
        </div>
        <div class="form-group">
          <label>Price (VND)</label>
          <input type="number" name="price" value="${product?.price || ''}" required />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Stock Quantity</label>
          <input type="number" name="stock_quantity" value="${product?.stock_quantity ?? 50}" />
        </div>
        <div class="form-group">
          <label>Duration Label</label>
          <input type="text" name="duration_label" value="${escapeAttr(product?.duration_label || '30 Days')}" />
        </div>
      </div>
      <div class="form-group">
        <label>Short Description</label>
        <input type="text" name="short_description" value="${escapeAttr(product?.short_description)}" />
      </div>
      <div class="form-group">
        <label>Full Description</label>
        <textarea name="description">${escapeHtml(product?.description)}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Image URL</label>
          <input type="text" name="image_url" value="${escapeAttr(product?.image_url || '/assets/products/')}" />
        </div>
        <div class="form-group">
          <label>Delivery Method</label>
          <input type="text" name="delivery_method" value="${escapeAttr(product?.delivery_method)}" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Activation Time</label>
          <input type="text" name="activation_time" value="${escapeAttr(product?.activation_time || '5 - 30 Minutes')}" />
        </div>
        <div class="form-group">
          <label>Support Note</label>
          <input type="text" name="support_note" value="${escapeAttr(product?.support_note)}" />
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-sm" onclick="closeAdminModal()">Cancel</button>
        <button type="submit" class="btn-primary-sm">${isEdit ? 'Save Changes' : 'Create Product'}</button>
      </div>
    </form>`;

    openAdminModal();

    $('#product-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd.entries());
        body.price = parseFloat(body.price);
        body.stock_quantity = parseInt(body.stock_quantity, 10);

        try {
            if (isEdit) {
                await apiFetch(`/admin/products/${product.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(body),
                });
                showToast('Product updated');
            } else {
                await apiFetch('/admin/products', {
                    method: 'POST',
                    body: JSON.stringify(body),
                });
                showToast('Product created');
            }
            closeAdminModal();
            loadProducts();
        } catch (err) {
            showToast(err.error || 'Failed to save product');
        }
    });
}

/* =========================================
   USERS
   ========================================= */
async function loadUsers() {
    try {
        const data = await apiFetch('/admin/users');
        const users = data.users;

        const activeCount = users.filter((u) => u.status === 'active').length;

        $('#admin-main').innerHTML = `
      <div class="admin-section-header">
        <h2>Users</h2>
      </div>
      <div class="admin-stats">
        <div class="stat-card"><div class="stat-label">Total Users</div><div class="stat-value">${users.length}</div></div>
        <div class="stat-card"><div class="stat-label">Active</div><div class="stat-value">${activeCount}</div></div>
        <div class="stat-card"><div class="stat-label">Blocked</div><div class="stat-value">${users.length - activeCount}</div></div>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr>
            <th>Email</th><th>Name</th><th>Role</th><th>Status</th><th>Orders</th><th>Last Login</th><th>Actions</th>
          </tr></thead>
          <tbody>
            ${users.map((u) => `<tr>
              <td>${u.email}</td>
              <td>${u.display_name || '—'}</td>
              <td><span class="status-badge ${u.role === 'admin' ? 'status-active' : 'status-pending'}">${u.role}</span></td>
              <td><span class="status-badge status-${u.status}">${u.status}</span></td>
              <td>${u.order_count}</td>
              <td>${u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('vi-VN') : '—'}</td>
              <td>
                ${u.status === 'active'
                ? `<button class="action-btn danger block-user" data-id="${u.id}">Block</button>`
                : `<button class="action-btn unblock-user" data-id="${u.id}">Unblock</button>`}
                <button class="action-btn reset-pw" data-id="${u.id}" data-email="${u.email}">Reset PW</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

        document.querySelectorAll('.block-user').forEach((btn) => {
            btn.addEventListener('click', async () => {
                await apiFetch(`/admin/users/${btn.dataset.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ status: 'blocked' }),
                });
                showToast('User blocked');
                loadUsers();
            });
        });

        document.querySelectorAll('.unblock-user').forEach((btn) => {
            btn.addEventListener('click', async () => {
                await apiFetch(`/admin/users/${btn.dataset.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ status: 'active' }),
                });
                showToast('User unblocked');
                loadUsers();
            });
        });

        document.querySelectorAll('.reset-pw').forEach((btn) => {
            btn.addEventListener('click', () => showResetPasswordForm(btn.dataset.id, btn.dataset.email));
        });
    } catch (err) {
        console.error(err);
        $('#admin-main').innerHTML = `<p style="color:var(--danger)">Failed to load users</p>`;
    }
}

function showResetPasswordForm(userId, email) {
    const modal = $('#admin-modal');
    modal.innerHTML = `
    <h3>Reset Password</h3>
    <p style="color:var(--text-secondary);font-size:14px;margin-bottom:20px">${email}</p>
    <form id="reset-pw-form">
      <div class="form-group">
        <label>New Password</label>
        <input type="text" name="new_password" minlength="6" required placeholder="Min 6 characters" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-sm" onclick="closeAdminModal()">Cancel</button>
        <button type="submit" class="btn-primary-sm">Reset Password</button>
      </div>
    </form>`;

    openAdminModal();

    $('#reset-pw-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPassword = e.target.new_password.value;

        try {
            await apiFetch(`/admin/users/${userId}/reset-password`, {
                method: 'PUT',
                body: JSON.stringify({ new_password: newPassword }),
            });
            showToast('Password reset successfully');
            closeAdminModal();
        } catch (err) {
            showToast(err.error || 'Failed to reset password');
        }
    });
}

/* =========================================
   ORDERS
   ========================================= */
async function loadOrders() {
    try {
        const data = await apiFetch('/admin/orders');
        const orders = data.orders;

        const totalRevenue = orders
            .filter((o) => o.payment_status === 'paid')
            .reduce((s, o) => s + o.total_amount, 0);

        const pendingCount = orders.filter((o) => o.status === 'pending').length;

        $('#admin-main').innerHTML = `
      <div class="admin-section-header">
        <h2>Orders</h2>
      </div>
      <div class="admin-stats">
        <div class="stat-card"><div class="stat-label">Total Orders</div><div class="stat-value">${orders.length}</div></div>
        <div class="stat-card"><div class="stat-label">Pending</div><div class="stat-value">${pendingCount}</div></div>
        <div class="stat-card"><div class="stat-label">Revenue (Paid)</div><div class="stat-value">${formatPrice(totalRevenue)}</div></div>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr>
            <th>Order Code</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th><th>Date</th><th>Actions</th>
          </tr></thead>
          <tbody>
            ${orders.length === 0 ? '<tr><td colspan="7" style="text-align:center;color:var(--text-muted)">No orders yet</td></tr>' : ''}
            ${orders.map((o) => `<tr>
              <td><strong>${o.order_code}</strong></td>
              <td>${o.user_name || o.user_email}</td>
              <td>${formatPrice(o.total_amount)}</td>
              <td><span class="status-badge status-${o.status}">${o.status}</span></td>
              <td><span class="status-badge status-${o.payment_status}">${o.payment_status}</span></td>
              <td>${new Date(o.created_at).toLocaleDateString('vi-VN')}</td>
              <td>
                <button class="action-btn view-order" data-id="${o.id}">View</button>
                <button class="action-btn update-order-status" data-id="${o.id}" data-status="${o.status}" data-payment="${o.payment_status}">Status</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

        document.querySelectorAll('.view-order').forEach((btn) => {
            btn.addEventListener('click', () => showOrderDetail(btn.dataset.id));
        });

        document.querySelectorAll('.update-order-status').forEach((btn) => {
            btn.addEventListener('click', () => showOrderStatusForm(btn.dataset.id, btn.dataset.status, btn.dataset.payment));
        });
    } catch (err) {
        console.error(err);
        $('#admin-main').innerHTML = `<p style="color:var(--danger)">Failed to load orders</p>`;
    }
}

async function showOrderDetail(orderId) {
    try {
        const data = await apiFetch(`/admin/orders/${orderId}`);
        const o = data.order;

        const modal = $('#admin-modal');
        modal.innerHTML = `
      <h3>Order ${o.order_code}</h3>
      <div style="font-size:14px;color:var(--text-secondary);margin-bottom:16px">
        <p>Customer: ${o.user_name || o.user_email}</p>
        <p>Date: ${new Date(o.created_at).toLocaleString('vi-VN')}</p>
        <p>Status: <span class="status-badge status-${o.status}">${o.status}</span>
          Payment: <span class="status-badge status-${o.payment_status}">${o.payment_status}</span></p>
        ${o.note ? `<p>Note: ${o.note}</p>` : ''}
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Product</th><th>Price</th><th>Qty</th><th>Subtotal</th></tr></thead>
          <tbody>
            ${o.items.map((i) => `<tr>
              <td>${i.name}</td>
              <td>${formatPrice(i.price)}</td>
              <td>${i.quantity}</td>
              <td>${formatPrice(i.price * i.quantity)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <p style="text-align:right;font-size:16px;font-weight:600;margin-top:16px">
        Total: ${formatPrice(o.total_amount)}
      </p>
      <div class="modal-actions">
        <button class="btn-sm" onclick="closeAdminModal()">Close</button>
      </div>`;

        openAdminModal();
    } catch (err) {
        showToast(err.error || 'Failed to load order');
    }
}

function showOrderStatusForm(orderId, currentStatus, currentPayment) {
    const modal = $('#admin-modal');
    modal.innerHTML = `
    <h3>Update Order Status</h3>
    <form id="order-status-form">
      <div class="form-row">
        <div class="form-group">
          <label>Order Status</label>
          <select name="status">
            ${['pending', 'processing', 'completed', 'cancelled'].map((s) =>
        `<option value="${s}" ${s === currentStatus ? 'selected' : ''}>${s}</option>`
    ).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Payment Status</label>
          <select name="payment_status">
            ${['unpaid', 'paid', 'refunded'].map((s) =>
        `<option value="${s}" ${s === currentPayment ? 'selected' : ''}>${s}</option>`
    ).join('')}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Note</label>
        <textarea name="note" placeholder="Optional note..."></textarea>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-sm" onclick="closeAdminModal()">Cancel</button>
        <button type="submit" class="btn-primary-sm">Update</button>
      </div>
    </form>`;

    openAdminModal();

    $('#order-status-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd.entries());

        try {
            await apiFetch(`/admin/orders/${orderId}`, {
                method: 'PUT',
                body: JSON.stringify(body),
            });
            showToast('Order status updated');
            closeAdminModal();
            loadOrders();
        } catch (err) {
            showToast(err.error || 'Failed to update order');
        }
    });
}

/* =========================================
   VOUCHERS SECTION
   ========================================= */
async function loadVouchers() {
    try {
        const data = await apiFetch('/admin/vouchers');
        renderVouchers(data.vouchers || []);
    } catch (err) {
        $('#admin-main').innerHTML = `<div class="admin-empty"><p>Failed to load vouchers</p></div>`;
    }
}

function renderVouchers(vouchers) {
    const main = $('#admin-main');

    let rows = '';
    vouchers.forEach(v => {
        const remaining = v.max_uses - v.used_count;
        const statusClass = v.is_active ? 'status-active' : 'status-blocked';
        const statusLabel = v.is_active ? 'Active' : 'Inactive';

        let productsLabel = '<span style="color:#5a5a60">All products</span>';
        if (v.products && v.products.length > 0) {
            productsLabel = v.products.map(p => p.product_name).join(', ');
        }

        rows += `
            <tr>
                <td><code class="voucher-code">${v.code}</code></td>
                <td>${formatPrice(v.discount_amount)}</td>
                <td style="max-width:180px;font-size:12px;color:#c8c4bc">${productsLabel}</td>
                <td>${v.used_count} / ${v.max_uses}</td>
                <td><span class="admin-status ${statusClass}">${statusLabel}</span></td>
                <td>
                    <button class="btn-sm" onclick="toggleVoucher(${v.id}, ${v.is_active ? 0 : 1})">
                        ${v.is_active ? 'Disable' : 'Enable'}
                    </button>
                </td>
            </tr>`;
    });

    if (!rows) {
        rows = '<tr><td colspan="7" style="text-align:center;color:#5a5a60;padding:32px">No vouchers yet</td></tr>';
    }

    main.innerHTML = `
        <div class="admin-section-header">
            <h2>Vouchers</h2>
            <button class="btn-accent" id="create-voucher-btn">+ New Voucher</button>
        </div>
        <div class="admin-table-wrap">
            <table class="admin-table">
                <thead>
                    <tr>
                        <th>Code</th>
                        <th>Discount</th>
                        <th>Applies To</th>
                        <th>Used / Max</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>`;

    $('#create-voucher-btn').addEventListener('click', openCreateVoucherModal);
}

async function openCreateVoucherModal() {
    // Load products for selection
    let allProducts = [];
    try {
        const data = await apiFetch('/products');
        allProducts = data.products || [];
    } catch (_) {}

    let productCheckboxes = '';
    allProducts.forEach(p => {
        productCheckboxes += `
            <label style="display:flex;align-items:center;gap:8px;padding:6px 0;cursor:pointer;font-size:13px;color:#c8c4bc">
                <input type="checkbox" class="v-product-cb" value="${p.id}" style="accent-color:#C8A97E" />
                ${p.name}
            </label>`;
    });

    const modal = $('#admin-modal');
    modal.innerHTML = `
        <div class="admin-modal-header">
            <h3>Create Voucher</h3>
            <button class="admin-modal-close" id="modal-close">&times;</button>
        </div>
        <form id="voucher-form" class="admin-modal-body">
            <div class="form-group">
                <label>Voucher Code</label>
                <input type="text" id="v-code" placeholder="e.g. SAVE20K" required
                       style="text-transform:uppercase;font-family:monospace;letter-spacing:0.06em" />
            </div>
            <div class="form-group">
                <label>Discount Amount (₫)</label>
                <input type="number" id="v-discount" placeholder="e.g. 20000" min="1" required />
            </div>
            <div class="form-group">
                <label>Max Uses</label>
                <input type="number" id="v-max-uses" placeholder="e.g. 50" min="1" value="50" required />
            </div>
            <div class="form-group">
                <label>Applies To</label>
                <p style="font-size:12px;color:#5a5a60;margin-bottom:8px">Select specific products, or leave all unchecked for a global voucher.</p>
                <div style="max-height:200px;overflow-y:auto;border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:8px 12px">
                    ${productCheckboxes || '<p style="color:#5a5a60;font-size:13px">No products found</p>'}
                </div>
            </div>
            <div class="form-actions">
                <button type="button" class="btn-sm" id="modal-cancel">Cancel</button>
                <button type="submit" class="btn-accent">Create Voucher</button>
            </div>
        </form>`;

    openAdminModal();

    $('#modal-close').addEventListener('click', closeAdminModal);
    $('#modal-cancel').addEventListener('click', closeAdminModal);

    $('#voucher-form').addEventListener('submit', async (e) => {
        e.preventDefault();

        const code = $('#v-code').value.trim().toUpperCase();
        const discount = parseInt($('#v-discount').value, 10);
        const maxUses = parseInt($('#v-max-uses').value, 10);

        // Collect selected product IDs
        const selectedProducts = [];
        document.querySelectorAll('.v-product-cb:checked').forEach(cb => {
            selectedProducts.push(parseInt(cb.value, 10));
        });

        if (!code || !discount || !maxUses) {
            showToast('Please fill all fields');
            return;
        }

        try {
            await apiFetch('/admin/vouchers', {
                method: 'POST',
                body: JSON.stringify({
                    code: code,
                    discount_amount: discount,
                    max_uses: maxUses,
                    product_ids: selectedProducts,
                }),
            });
            showToast(`Voucher ${code} created!`);
            closeAdminModal();
            loadVouchers();
        } catch (err) {
            showToast(err.error || 'Failed to create voucher');
        }
    });
}

async function toggleVoucher(id, newState) {
    try {
        await apiFetch(`/admin/vouchers/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ is_active: newState }),
        });
        showToast(newState ? 'Voucher enabled' : 'Voucher disabled');
        loadVouchers();
    } catch (err) {
        showToast(err.error || 'Failed to update voucher');
    }
}

/* =========================================
   DASHBOARD
   ========================================= */
async function loadDashboard(period) {
    if (period) currentDashboardPeriod = period;
    const p = currentDashboardPeriod;

    try {
        const data = await apiFetch(`/admin/dashboard?period=${p}`);
        renderDashboard(data);
    } catch (err) {
        console.error(err);
        $('#admin-main').innerHTML = `<p style="color:var(--danger)">Failed to load dashboard</p>`;
    }
}

function calcChange(current, previous) {
    if (previous === 0 && current === 0) return { pct: 0, direction: 'flat' };
    if (previous === 0) return { pct: 100, direction: 'up' };
    const pct = ((current - previous) / previous) * 100;
    return {
        pct: Math.abs(pct).toFixed(1),
        direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat',
    };
}

function renderDashboard(data) {
    const kpi = data.kpi;
    const p = currentDashboardPeriod;

    const revChange = calcChange(kpi.total_revenue, kpi.prev_revenue);
    const pendChange = calcChange(kpi.pending_revenue, kpi.prev_pending);
    const ordChange = calcChange(kpi.total_orders, kpi.prev_orders);
    const usrChange = calcChange(kpi.new_users, kpi.prev_users);

    const periodLabel = p === '7' ? '7 ngày' : p === '30' ? '30 ngày' : 'Tất cả';
    const prevLabel = p === '7' ? '7 ngày trước' : p === '30' ? '30 ngày trước' : '';

    function trendArrow(change) {
        if (p === 'all') return '';
        const arrow = change.direction === 'up' ? '↑' : change.direction === 'down' ? '↓' : '→';
        const cls = change.direction === 'up' ? 'trend-up' : change.direction === 'down' ? 'trend-down' : 'trend-flat';
        return `<span class="kpi-trend ${cls}">${arrow} ${change.pct}% vs ${prevLabel}</span>`;
    }

    // Status breakdown for insight
    const statusMap = {};
    (data.status_breakdown || []).forEach(s => statusMap[s.status] = s.count);
    const completedPct = kpi.total_orders > 0
        ? ((statusMap['completed'] || 0) / kpi.total_orders * 100).toFixed(0)
        : 0;

    // Low stock alert badge
    const lowStockCount = (data.low_stock || []).length;
    const lowStockBadge = lowStockCount > 0
        ? `<span class="dash-alert-badge">${lowStockCount}</span>`
        : '';

    const main = $('#admin-main');
    main.innerHTML = `
    <div class="admin-section-header">
        <h2>Dashboard</h2>
        <div class="dash-period-filter">
            <button class="dash-period-btn ${p === '7' ? 'active' : ''}" data-period="7">7 ngày</button>
            <button class="dash-period-btn ${p === '30' ? 'active' : ''}" data-period="30">30 ngày</button>
            <button class="dash-period-btn ${p === 'all' ? 'active' : ''}" data-period="all">Tất cả</button>
        </div>
    </div>

    <!-- KPI ROW -->
    <div class="dash-kpi-row">
        <div class="dash-kpi-card">
            <div class="kpi-label">Doanh thu đã thu</div>
            <div class="kpi-value kpi-highlight">${formatPrice(kpi.total_revenue)}</div>
            ${trendArrow(revChange)}
        </div>
        <div class="dash-kpi-card">
            <div class="kpi-label">Đang chờ thanh toán</div>
            <div class="kpi-value kpi-pending">${formatPrice(kpi.pending_revenue)}</div>
            ${trendArrow(pendChange)}
        </div>
        <div class="dash-kpi-card">
            <div class="kpi-label">Đơn hàng</div>
            <div class="kpi-value">${kpi.total_orders}</div>
            ${trendArrow(ordChange)}
            <span class="kpi-sub">${completedPct}% hoàn thành</span>
        </div>
        <div class="dash-kpi-card">
            <div class="kpi-label">Khách hàng mới</div>
            <div class="kpi-value">${kpi.new_users}</div>
            ${trendArrow(usrChange)}
        </div>
        <div class="dash-kpi-card">
            <div class="kpi-label">Giá trị đơn TB</div>
            <div class="kpi-value">${formatPrice(kpi.avg_order_value || 0)}</div>
            <span class="kpi-sub">Trên đơn đã thanh toán</span>
        </div>
    </div>

    <!-- TREND ROW: Charts -->
    <div class="dash-charts-row">
        <div class="dash-chart-card dash-chart-wide">
            <div class="dash-chart-header">
                <h3 class="dash-chart-title">Xu hướng đơn hàng & Doanh thu</h3>
                <div class="dash-chart-legend">
                    <span class="legend-item"><span class="legend-dot" style="background:#C8A97E"></span>Đơn hàng</span>
                    <span class="legend-item"><span class="legend-dot" style="background:#5CB85C"></span>Doanh thu</span>
                </div>
            </div>
            <div class="dash-chart-body">
                <canvas id="order-trend-chart"></canvas>
            </div>
        </div>
        <div class="dash-chart-card">
            <div class="dash-chart-header">
                <h3 class="dash-chart-title">Sản phẩm bán chạy nhất</h3>
            </div>
            <div class="dash-chart-body">
                <div id="best-selling-chart"></div>
            </div>
        </div>
    </div>

    <!-- DETAIL ROW -->
    <div class="dash-detail-row">
        <div class="dash-detail-card dash-detail-wide">
            <div class="dash-chart-header">
                <h3 class="dash-chart-title">Đơn hàng gần đây</h3>
                <button class="action-btn" id="dash-view-all-orders">Xem tất cả →</button>
            </div>
            <div class="admin-table-wrap">
                <table class="admin-table">
                    <thead><tr>
                        <th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Trạng thái</th><th>Thanh toán</th><th>Ngày</th>
                    </tr></thead>
                    <tbody>
                        ${data.recent_orders.length === 0
                            ? '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px">Chưa có đơn hàng</td></tr>'
                            : data.recent_orders.map(o => `<tr>
                                <td><strong>${o.order_code}</strong></td>
                                <td>${o.user_name || o.user_email}</td>
                                <td>${formatPrice(o.total_amount)}</td>
                                <td><span class="status-badge status-${o.status}">${o.status}</span></td>
                                <td><span class="status-badge status-${o.payment_status}">${o.payment_status}</span></td>
                                <td>${new Date(o.created_at).toLocaleDateString('vi-VN')}</td>
                            </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
        <div class="dash-detail-card">
            <div class="dash-chart-header">
                <h3 class="dash-chart-title">Phân bổ trạng thái</h3>
            </div>
            <div id="status-breakdown">
                ${renderStatusBreakdown(data.status_breakdown, kpi.total_orders)}
            </div>
        </div>
    </div>

    <!-- LOW STOCK ALERT ROW -->
    ${(data.low_stock && data.low_stock.length > 0) ? `
    <div class="dash-alert-row">
        <div class="dash-alert-card">
            <div class="dash-chart-header">
                <h3 class="dash-chart-title">⚠ Sản phẩm sắp hết hàng ${lowStockBadge}</h3>
                <button class="action-btn" id="dash-view-products">Quản lý →</button>
            </div>
            <div class="dash-low-stock-list">
                ${data.low_stock.map(p => `
                    <div class="low-stock-item">
                        <img class="low-stock-img" src="${p.image_url}" alt="" />
                        <div class="low-stock-info">
                            <span class="low-stock-name">${p.name}</span>
                            <span class="low-stock-qty ${p.stock_quantity === 0 ? 'out-of-stock' : ''}">
                                ${p.stock_quantity === 0 ? 'Hết hàng' : `Còn ${p.stock_quantity}`}
                            </span>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>
    ` : ''}`;

    // Period filter listeners
    document.querySelectorAll('.dash-period-btn').forEach(btn => {
        btn.addEventListener('click', () => loadDashboard(btn.dataset.period));
    });

    // View all orders
    const viewAllBtn = $('#dash-view-all-orders');
    if (viewAllBtn) {
        viewAllBtn.addEventListener('click', () => {
            $$('.admin-nav-item').forEach(b => b.classList.remove('active'));
            const ordersBtn = document.querySelector('[data-section="orders"]');
            if (ordersBtn) ordersBtn.classList.add('active');
            loadSection('orders');
        });
    }

    // View products
    const viewProductsBtn = $('#dash-view-products');
    if (viewProductsBtn) {
        viewProductsBtn.addEventListener('click', () => {
            $$('.admin-nav-item').forEach(b => b.classList.remove('active'));
            const productsBtn = document.querySelector('[data-section="products"]');
            if (productsBtn) productsBtn.classList.add('active');
            loadSection('products');
        });
    }

    // Render charts
    renderOrderTrendChart(data.order_trend);
    renderBestSellingChart(data.best_selling);
}

function renderStatusBreakdown(breakdown, total) {
    if (!breakdown || breakdown.length === 0) {
        return '<p style="color:var(--text-muted);padding:20px;text-align:center">Không có dữ liệu</p>';
    }

    const statusColors = {
        pending: '#C8A97E',
        paid: '#5CB85C',
        processing: '#4A9FD9',
        completed: '#5CB85C',
        cancelled: '#E54D4D',
    };

    const statusLabels = {
        pending: 'Chờ xử lý',
        paid: 'Đã thanh toán',
        processing: 'Đang xử lý',
        completed: 'Hoàn thành',
        cancelled: 'Đã hủy',
    };

    return breakdown.map(s => {
        const pct = total > 0 ? (s.count / total * 100).toFixed(1) : 0;
        const color = statusColors[s.status] || '#94949A';
        return `
        <div class="status-bar-row">
            <div class="status-bar-label">
                <span class="status-bar-dot" style="background:${color}"></span>
                <span>${statusLabels[s.status] || s.status}</span>
            </div>
            <div class="status-bar-track">
                <div class="status-bar-fill" style="width:${pct}%;background:${color}"></div>
            </div>
            <span class="status-bar-count">${s.count} <span class="status-bar-pct">(${pct}%)</span></span>
        </div>`;
    }).join('');
}

/* --- Dual-axis Line Chart (Canvas) — Orders + Revenue --- */
function renderOrderTrendChart(trendData) {
    const canvas = document.getElementById('order-trend-chart');
    if (!canvas || !trendData || trendData.length === 0) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const W = rect.width;
    const H = 220;

    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);

    const pad = { top: 20, right: 60, bottom: 32, left: 50 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;

    const counts = trendData.map(d => d.count);
    const revenues = trendData.map(d => d.revenue || 0);
    const maxCount = Math.max(...counts, 1);
    const maxRevenue = Math.max(...revenues, 1);

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const gridSteps = 4;
    for (let i = 0; i <= gridSteps; i++) {
        const y = pad.top + (chartH / gridSteps) * i;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(W - pad.right, y);
        ctx.stroke();

        // Left Y-axis labels (orders)
        const val = Math.round(maxCount - (maxCount / gridSteps) * i);
        ctx.fillStyle = '#5A5A60';
        ctx.font = '11px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(val, pad.left - 8, y + 4);

        // Right Y-axis labels (revenue in K)
        const revVal = maxRevenue - (maxRevenue / gridSteps) * i;
        const revLabel = revVal >= 1000000 ? (revVal / 1000000).toFixed(1) + 'M' : (revVal / 1000).toFixed(0) + 'K';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(92, 184, 92, 0.6)';
        ctx.fillText(revLabel, W - pad.right + 8, y + 4);
    }

    const stepX = chartW / Math.max(trendData.length - 1, 1);

    // --- Revenue area + line (draw first, behind) ---
    const revPoints = trendData.map((d, i) => ({
        x: pad.left + i * stepX,
        y: pad.top + chartH - ((d.revenue || 0) / maxRevenue) * chartH,
    }));

    const revGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
    revGrad.addColorStop(0, 'rgba(92, 184, 92, 0.08)');
    revGrad.addColorStop(1, 'rgba(92, 184, 92, 0)');

    ctx.beginPath();
    ctx.moveTo(revPoints[0].x, pad.top + chartH);
    revPoints.forEach((p, i) => {
        if (i === 0) { ctx.lineTo(p.x, p.y); return; }
        const prev = revPoints[i - 1];
        const cpx = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cpx, prev.y, cpx, p.y, p.x, p.y);
    });
    ctx.lineTo(revPoints[revPoints.length - 1].x, pad.top + chartH);
    ctx.closePath();
    ctx.fillStyle = revGrad;
    ctx.fill();

    ctx.beginPath();
    revPoints.forEach((p, i) => {
        if (i === 0) { ctx.moveTo(p.x, p.y); return; }
        const prev = revPoints[i - 1];
        const cpx = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cpx, prev.y, cpx, p.y, p.x, p.y);
    });
    ctx.strokeStyle = 'rgba(92, 184, 92, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // --- Orders area + line (draw on top) ---
    const points = trendData.map((d, i) => ({
        x: pad.left + i * stepX,
        y: pad.top + chartH - (d.count / maxCount) * chartH,
    }));

    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
    grad.addColorStop(0, 'rgba(200, 169, 126, 0.15)');
    grad.addColorStop(1, 'rgba(200, 169, 126, 0)');

    ctx.beginPath();
    ctx.moveTo(points[0].x, pad.top + chartH);
    points.forEach((p, i) => {
        if (i === 0) { ctx.lineTo(p.x, p.y); return; }
        const prev = points[i - 1];
        const cpx = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cpx, prev.y, cpx, p.y, p.x, p.y);
    });
    ctx.lineTo(points[points.length - 1].x, pad.top + chartH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    points.forEach((p, i) => {
        if (i === 0) { ctx.moveTo(p.x, p.y); return; }
        const prev = points[i - 1];
        const cpx = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cpx, prev.y, cpx, p.y, p.x, p.y);
    });
    ctx.strokeStyle = '#C8A97E';
    ctx.lineWidth = 2;
    ctx.stroke();

    // X-axis labels
    const labelInterval = Math.max(Math.floor(trendData.length / 6), 1);
    ctx.fillStyle = '#5A5A60';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    trendData.forEach((d, i) => {
        if (i % labelInterval === 0 || i === trendData.length - 1) {
            const date = new Date(d.day);
            const label = `${date.getDate()}/${date.getMonth() + 1}`;
            ctx.fillText(label, points[i].x, H - 8);
        }
    });

    // Dot on last point
    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#C8A97E';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(200, 169, 126, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
}

/* --- Horizontal Bar Chart — Best Selling --- */
function renderBestSellingChart(products) {
    const container = document.getElementById('best-selling-chart');
    if (!container || !products || products.length === 0) {
        if (container) container.innerHTML = '<p style="color:var(--text-muted);padding:20px;text-align:center">Không có dữ liệu</p>';
        return;
    }

    const maxSold = Math.max(...products.map(p => p.total_sold));

    container.innerHTML = products.map(p => {
        const pct = maxSold > 0 ? (p.total_sold / maxSold * 100) : 0;
        return `
        <div class="bar-chart-row">
            <div class="bar-chart-label" title="${p.name}">${truncate(p.name, 22)}</div>
            <div class="bar-chart-track">
                <div class="bar-chart-fill" style="width:${pct}%"></div>
            </div>
            <span class="bar-chart-value">${p.total_sold}</span>
        </div>`;
    }).join('');
}

function truncate(str, len) {
    return str.length > len ? str.substring(0, len) + '…' : str;
}

/* =========================================
   CHAT INBOX
   ========================================= */
let chatConvPollTimer = null;
let chatMsgPollTimer = null;
let chatActiveConvId = null;
let chatLastMsgId = 0;

function stopChatPolling() {
    if (chatConvPollTimer) { clearInterval(chatConvPollTimer); chatConvPollTimer = null; }
    if (chatMsgPollTimer) { clearInterval(chatMsgPollTimer); chatMsgPollTimer = null; }
    chatActiveConvId = null;
    chatLastMsgId = 0;
}

async function loadChat() {
    stopChatPolling();

    $('#admin-main').innerHTML = `
    <div class="admin-section-header">
        <h2>Chat Support</h2>
    </div>
    <div class="chat-inbox">
        <div class="chat-conv-list" id="chat-conv-list">
            <div class="chat-conv-header">Conversations</div>
            <div class="chat-conv-search">
                <input type="text" id="chat-conv-search" placeholder="Search by name or email..." />
            </div>
            <div class="chat-conv-items" id="chat-conv-items">
                <div class="chat-thread-empty">Loading...</div>
            </div>
        </div>
        <div class="chat-thread hidden" id="chat-thread">
            <div class="chat-thread-header">
                <button class="chat-thread-back" id="chat-thread-back">←</button>
                <span class="chat-thread-name" id="chat-thread-name">Select a conversation</span>
                <span class="chat-thread-email" id="chat-thread-email"></span>
            </div>
            <div class="chat-thread-messages" id="chat-thread-messages">
                <div class="chat-thread-empty">Select a conversation to start</div>
            </div>
            <div class="chat-thread-input" id="chat-thread-input" style="display:none">
                <textarea id="chat-thread-textarea" placeholder="Type a reply..." rows="1" maxlength="1000"></textarea>
                <button id="chat-thread-send">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                </button>
            </div>
        </div>
    </div>`;

    // Search filter
    let searchTerm = '';
    $('#chat-conv-search').addEventListener('input', (e) => {
        searchTerm = e.target.value.toLowerCase();
        renderConversationList();
    });

    // Back button (mobile)
    $('#chat-thread-back').addEventListener('click', () => {
        $('#chat-conv-list').classList.remove('hidden');
        $('#chat-thread').classList.add('hidden');
    });

    // Send
    $('#chat-thread-send').addEventListener('click', chatSendReply);
    const textarea = $('#chat-thread-textarea');
    textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            chatSendReply();
        }
    });
    textarea.addEventListener('input', () => {
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 80) + 'px';
    });

    // Initial load + polling
    let allConversations = [];
    await refreshConversations();
    chatConvPollTimer = setInterval(refreshConversations, 3000);

    // Pause polling when tab hidden
    document.addEventListener('visibilitychange', chatVisHandler);

    async function refreshConversations() {
        try {
            const data = await apiFetch('/admin/chat');
            allConversations = data.conversations || [];
            renderConversationList();
            updateNavBadge();
        } catch (e) { /* silent */ }
    }

    function updateNavBadge() {
        const total = allConversations.reduce((s, c) => s + c.unread_count, 0);
        const badge = $('#admin-chat-nav-badge');
        if (badge) {
            if (total > 0) {
                badge.textContent = total > 9 ? '9+' : total;
                badge.classList.add('visible');
            } else {
                badge.classList.remove('visible');
            }
        }
    }

    function chatRelTime(dateStr) {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        const now = new Date();
        const diff = Math.floor((now - d) / 1000);
        if (diff < 60) return 'now';
        if (diff < 3600) return Math.floor(diff / 60) + 'm';
        if (diff < 86400) return Math.floor(diff / 3600) + 'h';
        return Math.floor(diff / 86400) + 'd';
    }

    function renderConversationList() {
        const container = $('#chat-conv-items');
        let filtered = allConversations;
        if (searchTerm) {
            filtered = filtered.filter(c =>
                (c.user_name || '').toLowerCase().includes(searchTerm) ||
                (c.user_email || '').toLowerCase().includes(searchTerm)
            );
        }

        if (filtered.length === 0) {
            container.innerHTML = '<div class="chat-thread-empty">No conversations yet</div>';
            return;
        }

        container.innerHTML = filtered.map(c => {
            const initial = (c.user_name || 'U').charAt(0);
            const preview = c.last_message ? truncate(c.last_message, 40) : 'No messages';
            const hasUnread = c.unread_count > 0;
            const activeClass = c.id === chatActiveConvId ? 'active' : '';
            const unreadClass = hasUnread ? 'has-unread' : '';
            const unreadBadge = hasUnread
                ? `<span class="chat-conv-unread">${c.unread_count}</span>` : '';

            return `<div class="chat-conv-item ${activeClass} ${unreadClass}" data-conv-id="${c.id}">
                <div class="chat-conv-avatar">${escapeHtml(initial)}</div>
                <div class="chat-conv-info">
                    <div class="chat-conv-name">${escapeHtml(c.user_name || 'User')}</div>
                    <div class="chat-conv-preview">${escapeHtml(preview)}</div>
                </div>
                <div class="chat-conv-meta">
                    <span class="chat-conv-time">${chatRelTime(c.last_message_at)}</span>
                    ${unreadBadge}
                </div>
            </div>`;
        }).join('');

        // Bind clicks
        container.querySelectorAll('.chat-conv-item').forEach(el => {
            el.addEventListener('click', () => {
                const convId = parseInt(el.dataset.convId);
                const conv = allConversations.find(c => c.id === convId);
                if (conv) openThread(conv);
            });
        });
    }

    async function openThread(conv) {
        chatActiveConvId = conv.id;
        chatLastMsgId = 0;

        // Update UI
        $('#chat-thread-name').textContent = conv.user_name || 'User';
        $('#chat-thread-email').textContent = conv.user_email || '';
        $('#chat-thread-messages').innerHTML = '<div class="chat-thread-empty">Loading...</div>';
        $('#chat-thread-input').style.display = '';

        // Mobile: show thread, hide list
        $('#chat-conv-list').classList.add('hidden');
        $('#chat-thread').classList.remove('hidden');

        // Highlight active
        document.querySelectorAll('.chat-conv-item').forEach(el => {
            el.classList.toggle('active', parseInt(el.dataset.convId) === conv.id);
        });

        // Load messages
        await loadThreadMessages(true);

        // Mark read
        try { await apiFetch(`/admin/chat/${conv.id}/read`, { method: 'PUT' }); } catch(e) {}

        // Start message polling
        if (chatMsgPollTimer) clearInterval(chatMsgPollTimer);
        chatMsgPollTimer = setInterval(() => loadThreadMessages(false), 2000);
    }

    function chatBubbleTime(dateStr) {
        const d = new Date(dateStr);
        return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
    }

    function chatDayLabel(dateStr) {
        const d = new Date(dateStr);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        const diff = (today - msgDay) / 86400000;
        if (diff === 0) return 'Today';
        if (diff === 1) return 'Yesterday';
        return d.toLocaleDateString();
    }

    async function loadThreadMessages(fullLoad) {
        if (!chatActiveConvId) return;
        try {
            const afterId = fullLoad ? 0 : chatLastMsgId;
            const data = await apiFetch(`/admin/chat/${chatActiveConvId}?after=${afterId}`);
            const msgs = data.messages || [];

            if (msgs.length === 0 && fullLoad) {
                $('#chat-thread-messages').innerHTML =
                    '<div class="chat-thread-empty">No messages in this conversation</div>';
                return;
            }

            if (msgs.length > 0) {
                const container = $('#chat-thread-messages');

                if (fullLoad) {
                    let html = '';
                    let lastDay = '';
                    msgs.forEach(m => {
                        const day = chatDayLabel(m.created_at);
                        if (day !== lastDay) {
                            html += `<div class="chat-thread-day">${day}</div>`;
                            lastDay = day;
                        }
                        const cls = m.sender_type === 'admin' ? 'from-admin' : 'from-user';
                        html += `<div class="chat-thread-bubble ${cls}" data-msg-id="${m.id}">
                            ${escapeHtml(m.content)}
                            <div class="chat-thread-bubble-time">${chatBubbleTime(m.created_at)}</div>
                        </div>`;
                    });
                    container.innerHTML = html;
                } else {
                    // Incremental — dedup: skip already-displayed messages
                    msgs.forEach(m => {
                        if (container.querySelector(`[data-msg-id="${m.id}"]`)) return;
                        // Remove any temp bubbles
                        container.querySelectorAll('[data-msg-id^="temp-"]').forEach(el => el.remove());
                        const cls = m.sender_type === 'admin' ? 'from-admin' : 'from-user';
                        container.insertAdjacentHTML('beforeend',
                            `<div class="chat-thread-bubble ${cls}" data-msg-id="${m.id}">
                                ${escapeHtml(m.content)}
                                <div class="chat-thread-bubble-time">${chatBubbleTime(m.created_at)}</div>
                            </div>`);
                    });
                }
                chatLastMsgId = msgs[msgs.length - 1].id;

                // Scroll to bottom
                requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });

                // Refresh conversation list to update unread
                if (!fullLoad) refreshConversations();
            }
        } catch (e) { /* silent */ }
    }

    let isChatSending = false;
    async function chatSendReply() {
        const textarea = $('#chat-thread-textarea');
        const text = textarea.value.trim();
        if (!text || !chatActiveConvId || isChatSending) return;

        isChatSending = true;
        textarea.value = '';
        textarea.style.height = 'auto';

        // Optimistic bubble with temp ID
        const tempId = 'temp-' + Date.now();
        const container = $('#chat-thread-messages');
        container.insertAdjacentHTML('beforeend',
            `<div class="chat-thread-bubble from-admin" data-msg-id="${tempId}" style="opacity:0.5">
                ${escapeHtml(text)}
                <div class="chat-thread-bubble-time">now</div>
            </div>`
        );
        requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });

        try {
            const data = await apiFetch('/admin/chat/send', {
                method: 'POST',
                body: JSON.stringify({ conversation_id: chatActiveConvId, content: text }),
            });
            // Replace temp bubble with real ID
            const temp = container.querySelector(`[data-msg-id="${tempId}"]`);
            if (temp) {
                temp.style.opacity = '1';
                temp.dataset.msgId = data.message.id;
            }
            chatLastMsgId = Math.max(chatLastMsgId, data.message.id);
        } catch (e) {
            const temp = container.querySelector(`[data-msg-id="${tempId}"]`);
            if (temp) temp.style.opacity = '1';
        }
        isChatSending = false;
    }
}

function chatVisHandler() {
    if (document.hidden) {
        if (chatConvPollTimer) { clearInterval(chatConvPollTimer); chatConvPollTimer = null; }
        if (chatMsgPollTimer) { clearInterval(chatMsgPollTimer); chatMsgPollTimer = null; }
    }
}
