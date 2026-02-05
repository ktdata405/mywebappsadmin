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

        const featureBadges = userFeatures.length > 0 
            ? userFeatures.map(f => `<span class="feature-badge">${f}</span>`).join('') 
            : '<span>-</span>';
            
        const statusClass = user.status === 'Active' ? 'status-active' : 'status-inactive';
        
        let fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email || "Unknown";
        const userInitial = fullName.charAt(0).toUpperCase();

        card.innerHTML = `
            <div class="user-card-header">
                <div class="avatar">${userInitial}</div>
                <div class="user-card-info">
                    <h3>${fullName}</h3>
                    <p>${user.email || ""}</p>
                </div>
            </div>
            <div class="status-pill ${statusClass}">
                <span class="dot"></span> ${user.status}
            </div>
            <div class="privileges-section">
                <h4>Privileges</h4>
                <div class="feature-badges">${featureBadges}</div>
            </div>
            <div class="user-card-footer">
                <button class="action-btn" onclick="openEditUserModal('${user.id}')">Edit</button>
                <button class="action-btn" onclick="deleteUser('${user.id}')">Delete</button>
            </div>
        `;
        grid.appendChild(card);
    });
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
        groupDiv.innerHTML = `<div class="feature-group-title">${groupName}</div>`;
        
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
        groupDiv.appendChild(grid);
        container.appendChild(groupDiv);
    }
}

function closeModal() {
    document.getElementById('userModal').style.display = "none";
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
    document.getElementById('loader-overlay').style.display = 'flex';
}

function hideLoader() {
    document.getElementById('loader-overlay').style.display = 'none';
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

window.onclick = function(e) {
    if (e.target == document.getElementById('userModal')) {
        closeModal();
    }
}

function checkAuth() {
    // Mock implementation
}