// Configuration
const API_BASE_URL = 'http://localhost:5000/api';

// ========== FORM TOGGLE ==========
function toggleForms() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    loginForm.classList.toggle('active');
    registerForm.classList.toggle('active');

    // Clear messages when toggling
    hideMessage();
}

// ========== MESSAGE DISPLAY ==========
function showMessage(message, type = 'error') {
    const messageContainer = document.getElementById('messageContainer');
    const messageContent = document.getElementById('messageContent');

    messageContent.textContent = message;
    messageContent.className = `message ${type}`;
    messageContainer.style.display = 'block';

    // Auto-hide after 5 seconds
    setTimeout(() => {
        hideMessage();
    }, 5000);
}

function hideMessage() {
    const messageContainer = document.getElementById('messageContainer');
    messageContainer.style.display = 'none';
}

// ========== LOADING SPINNER ==========
function showLoading() {
    document.getElementById('loadingSpinner').style.display = 'flex';
}

function hideLoading() {
    document.getElementById('loadingSpinner').style.display = 'none';
}

// ========== VALIDATION ==========
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function validatePassword(password) {
    return password.length >= 6;
}

// ========== LOGIN HANDLER ==========
async function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    // Validation
    if (!validateEmail(email)) {
        showMessage('Veuillez entrer une adresse email valide', 'error');
        return;
    }

    if (!password) {
        showMessage('Veuillez entrer votre mot de passe', 'error');
        return;
    }

    showLoading();
    hideMessage();

    try {
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Erreur de connexion');
        }

        // Store token and user info
        localStorage.setItem('jwt_token', data.token);
        localStorage.setItem('user_info', JSON.stringify(data.user));

        showMessage('Connexion réussie ! Redirection...', 'success');

        // Redirect to main app after 1 second
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);

    } catch (error) {
        console.error('Login error:', error);
        showMessage(error.message, 'error');
    } finally {
        hideLoading();
    }
}

// ========== REGISTRATION HANDLER ==========
async function handleRegister(event) {
    event.preventDefault();

    const username = document.getElementById('registerUsername').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;
    const passwordConfirm = document.getElementById('registerPasswordConfirm').value;

    // Validation
    if (!username) {
        showMessage('Veuillez entrer un nom d\'utilisateur', 'error');
        return;
    }

    if (username.length < 3) {
        showMessage('Le nom d\'utilisateur doit contenir au moins 3 caractères', 'error');
        return;
    }

    if (!validateEmail(email)) {
        showMessage('Veuillez entrer une adresse email valide', 'error');
        return;
    }

    if (!validatePassword(password)) {
        showMessage('Le mot de passe doit contenir au moins 6 caractères', 'error');
        return;
    }

    if (password !== passwordConfirm) {
        showMessage('Les mots de passe ne correspondent pas', 'error');
        return;
    }

    showLoading();
    hideMessage();

    try {
        const response = await fetch(`${API_BASE_URL}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username, email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Erreur d\'inscription');
        }

        // Store token and user info
        localStorage.setItem('jwt_token', data.token);
        localStorage.setItem('user_info', JSON.stringify(data.user));

        showMessage('Inscription réussie ! Redirection...', 'success');

        // Redirect to main app after 1 second
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);

    } catch (error) {
        console.error('Registration error:', error);
        showMessage(error.message, 'error');
    } finally {
        hideLoading();
    }
}

// ========== EVENT LISTENERS ==========
document.addEventListener('DOMContentLoaded', () => {
    // Check if already logged in
    const token = localStorage.getItem('jwt_token');
    if (token) {
        // Verify token is still valid
        fetch(`${API_BASE_URL}/verify`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
            .then(response => {
                if (response.ok) {
                    // Token is valid, redirect to main app
                    window.location.href = 'index.html';
                } else {
                    // Token is invalid, clear it
                    localStorage.removeItem('jwt_token');
                    localStorage.removeItem('user_info');
                }
            })
            .catch(error => {
                console.error('Token verification error:', error);
                localStorage.removeItem('jwt_token');
                localStorage.removeItem('user_info');
            });
    }

    // Attach form handlers
    document.getElementById('loginFormElement').addEventListener('submit', handleLogin);
    document.getElementById('registerFormElement').addEventListener('submit', handleRegister);

    console.log('Authentication page loaded');
    console.log('API URL:', API_BASE_URL);
});
