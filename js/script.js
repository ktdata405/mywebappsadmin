// Configuration
const API_URL = "https://script.google.com/macros/s/AKfycbyZuivGhPhf_i8yThSqqQbf_ewz0jRKt1hF2QVYFhl67N_YIVKAQuBB7QYspHBWZVTT/exec";

// State
let users = [];
let availableFeatures = [];

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    const searchBar = document.getElementById('search-bar');
    if (searchBar) {
        searchBar.addEventListener('input', (e) => renderUserGrid(e.target.value));
    }
});

// --- Dashboard & Data Management ---

async function loadDashboard() {
    checkAuth();
    showLoader();
    
    try {
        await fetchAllData();
        renderUserGrid();
    } catch (error) {
        showToast("Failed to load data. Please refresh.", "error");
    } finally {
        hideLoader();
    }
}

async function fetchAllData() {
    users = []; // Clear before fetch
    try {
        const response = await fetch(API_URL + "?action=getAllData");
        const data = await response.json();
        
        if (data.status === "success") {
            users = data.users;
            availableFeatures = data.features;
        } else {
            throw new Error(data.message || "Unknown error");
        }
    } catch (error) {
        throw error;
    }
}

function renderUserGrid(filter = '') {
    const grid = document.getElementById('user-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const filteredUsers = users.filter(user => 
        (user.firstName?.toLowerCase() || '').includes(filter.toLowerCase()) ||
        (user.lastName?.toLowerCase() || '').includes(filter.toLowerCase()) ||
        (user.email?.toLowerCase() || '').includes(filter.toLowerCase())
    );

    if (filteredUsers.length === 0) {
        grid.innerHTML = '<p>No users found.</p>';
        return;
    }

    filteredUsers.forEach(user => {
        const card = document.createElement('div');
        card.className = 'user-card';
        
        let userFeatures = Array.isArray(user.features) ? user.features : [];
        
        // Group features for the back of the card
        const groupedFeatures = {};
        userFeatures.forEach(feature => {
            const parts = feature.split('_');
            const groupName = parts[0];
            const featureName = parts.length > 1 ? parts.slice(1).join(' ') : parts[0]; 
            
            if (!groupedFeatures[groupName]) {
                groupedFeatures[groupName] = [];
            }
            groupedFeatures[groupName].push(featureName.replace(/_/g, ' '));
        });

        let featureListHtml = '';
        if (userFeatures.length === 0) {
             featureListHtml = '<div class="empty-state"><i class="fa-regular fa-folder-open"></i><p>No privileges assigned</p></div>';
        } else {
            for (const [group, list] of Object.entries(groupedFeatures)) {
                featureListHtml += `
                    <div class="feature-group-item">
                        <div class="group-header"><i class="fa-solid fa-layer-group"></i> ${group}</div>
                        <div class="group-tags">
                            ${list.map(f => `<span class="mini-tag">${f}</span>`).join('')}
                        </div>
                    </div>
                `;
            }
        }
            
        const statusClass = user.status === 'Active' ? 'status-active' : 'status-inactive';
        
        let fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email || "Unknown";
        const userInitial = fullName.charAt(0).toUpperCase();

        card.innerHTML = `
            <div class="user-card-inner">
                <!-- Front Side -->
                <div class="user-card-front">
                    <div class="card-front-header">
                        <div class="status-pill ${statusClass}">
                            <span class="dot"></span> ${user.status}
                        </div>
                        <div class="card-actions">
                            <button class="action-icon-btn edit" onclick="openEditUserModal('${user.id}')" title="Edit User">
                                <i class="fa-solid fa-pen-to-square"></i>
                            </button>
                            <button class="action-icon-btn delete" onclick="deleteUser('${user.id}')" title="Delete User">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </div>
                    
                    <div class="card-front-body">
                        <div class="avatar-large">${userInitial}</div>
                        <h3>${fullName}</h3>
                        <p class="email">${user.email || ""}</p>
                        
                        <div class="stats-row">
                            <div class="stat-item">
                                <span class="stat-value">${userFeatures.length}</span>
                                <span class="stat-label">Privileges</span>
                            </div>
                            <div class="stat-divider"></div>
                            <div class="stat-item">
                                <span class="stat-value">${Object.keys(groupedFeatures).length}</span>
                                <span class="stat-label">Modules</span>
                            </div>
                        </div>

                        <button class="view-access-btn" onclick="flipCard(this)">
                            View Access Details <i class="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>
                </div>

                <!-- Back Side -->
                <div class="user-card-back">
                    <div class="card-back-header">
                        <h4>Access Privileges</h4>
                        <button class="close-back-btn" onclick="unflipCard(this)">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <div class="card-back-body custom-scrollbar">
                        ${featureListHtml}
                    </div>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

// --- Card Flip Logic ---
function flipCard(btn) {
    const card = btn.closest('.user-card');
    card.classList.add('flipped');
}

function unflipCard(btn) {
    const card = btn.closest('.user-card');
    card.classList.remove('flipped');
}

// --- User Actions ---

function openAddUserModal() {
    document.getElementById('modal-title').textContent = "Add New User";
    document.getElementById('user-id').value = "";
    document.getElementById('user-firstname').value = "";
    document.getElementById('user-lastname').value = "";
    document.getElementById('user-email').value = "";
    document.getElementById('user-username').value = "";
    document.getElementById('user-pin').value = "";
    document.getElementById('user-username').disabled = false;
    
    renderFeatureCheckboxes([]);
    document.getElementById('userModal').style.display = "flex";
}

function openEditUserModal(userId) {
    const user = users.find(u => u.id == userId);
    if (!user) return;

    document.getElementById('modal-title').textContent = "Edit User";
    document.getElementById('user-id').value = user.id;
    document.getElementById('user-firstname').value = user.firstName || "";
    document.getElementById('user-lastname').value = user.lastName || "";
    document.getElementById('user-email').value = user.email;
    document.getElementById('user-username').value = user.userName || "";
    document.getElementById('user-pin').value = user.pin || "";
    document.getElementById('user-username').disabled = true; 
    
    renderFeatureCheckboxes(Array.isArray(user.features) ? user.features : []);
    document.getElementById('userModal').style.display = "flex";
}

function renderFeatureCheckboxes(selectedFeatures) {
    const container = document.getElementById('features-container');
    container.innerHTML = '';
    
    if (availableFeatures.length === 0) {
        container.innerHTML = '<p>No features available.</p>';
        return;
    }

    const groups = {};
    availableFeatures.forEach(feature => {
        const groupName = feature.split('_')[0];
        if (!groups[groupName]) {
            groups[groupName] = [];
        }
        groups[groupName].push(feature);
    });

    for (const [groupName, features] of Object.entries(groups)) {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'feature-group';
        
        const details = document.createElement('details');
        details.innerHTML = `<summary>${groupName}</summary>`;
        
        const grid = document.createElement('div');
        grid.className = 'checkbox-grid';
        
        features.forEach(feature => {
            const isChecked = selectedFeatures.includes(feature) ? 'checked' : '';
            grid.innerHTML += `
                <label class="custom-checkbox">
                    <input type="checkbox" name="features" value="${feature}" ${isChecked}>
                    <span>${feature.replace(/_/g, ' ')}</span>
                </label>
            `;
        });
        details.appendChild(grid);
        groupDiv.appendChild(details);
        container.appendChild(groupDiv);
    }
}

function closeModal() {
    const modal = document.getElementById('userModal');
    if(modal) modal.style.display = "none";
}

async function saveUser() {
    const id = document.getElementById('user-id').value;
    const firstName = document.getElementById('user-firstname').value;
    const lastName = document.getElementById('user-lastname').value;
    const email = document.getElementById('user-email').value;
    const userName = document.getElementById('user-username').value;
    const pin = document.getElementById('user-pin').value;
    
    const selectedFeatures = Array.from(document.querySelectorAll('input[name="features"]:checked'))
        .map(cb => cb.value);

    if (!firstName || !email) {
        showToast("First Name and Email are required", "error");
        return;
    }

    closeModal();
    showLoader();

    const payload = {
        action: id ? "updateUser" : "addUser",
        id: id,
        name: `${firstName} ${lastName}`.trim(), 
        email: email,
        userName: userName,
        pin: pin,
        features: selectedFeatures.join(','),
    };

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        });
        
        const result = await response.json();
        
        if (result.status === "success") {
            showToast(id ? "User updated successfully" : "User created successfully", "success");
            await loadDashboard();
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        showToast("Error: " + error.message, "error");
    } finally {
        hideLoader();
    }
}

async function deleteUser(userId) {
    if (!confirm("Are you sure you want to delete this user?")) return;

    showLoader();

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: "deleteUser", id: userId })
        });
        
        const result = await response.json();
        
        if (result.status === "success") {
            showToast("User deleted successfully", "success");
            await loadDashboard();
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
        showToast("Error: " + error.message, "error");
    } finally {
        hideLoader();
    }
}

// --- Utilities ---

function showLoader() {
    const loader = document.getElementById('loader-overlay');
    if (loader) loader.style.display = 'flex';
}

function hideLoader() {
    const loader = document.getElementById('loader-overlay');
    if (loader) loader.style.display = 'none';
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

window.onclick = function(e) {
    const modal = document.getElementById('userModal');
    if (e.target == modal) {
        closeModal();
    }
}

// --- Authentication ---

function checkAuth() {
    if (sessionStorage.getItem('isAuthenticated') !== 'true') {
        window.location.href = 'index.html';
    }
}

async function login() {
    const username = document.getElementById('username').value;
    const pin = document.getElementById('pin').value;

    if (!username || !pin) {
        showMessage("Please enter both username and PIN.", "error");
        return;
    }

    if (username === "KT" && pin === "0405") {
        sessionStorage.setItem('isAuthenticated', 'true');
        window.location.href = "dashboard.html";
    } else {
        showMessage("Invalid Credentials", "error");
    }
}

function showMessage(message, type = "error") {
    const errorMsg = document.getElementById('error-msg');
    if (!errorMsg) return;
    errorMsg.textContent = message;
    errorMsg.className = `error-message ${type}`;
    errorMsg.style.display = "block";
}

function logout() {
    sessionStorage.removeItem('isAuthenticated');
    window.location.href = "index.html";
}
