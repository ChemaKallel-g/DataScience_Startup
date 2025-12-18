// Configuration de l'API
const API_BASE_URL = 'http://localhost:5000/api';

// ========== AUTHENTICATION UTILITIES ==========
function getAuthToken() {
    return localStorage.getItem('jwt_token');
}

function getUserInfo() {
    const userInfo = localStorage.getItem('user_info');
    return userInfo ? JSON.parse(userInfo) : null;
}

function redirectToLogin() {
    window.location.href = 'auth.html';
}

function handleLogout() {
    console.log('Logout initiated');
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_info');
    console.log('Tokens cleared, redirecting...');
    window.location.href = 'auth.html';
}

// Make it explicitly global for the onclick attribute
window.handleLogout = handleLogout;

function checkAuthentication() {
    const token = getAuthToken();

    if (!token) {
        redirectToLogin();
        return false;
    }

    // Verify token with backend
    fetch(`${API_BASE_URL}/verify`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
        .then(response => {
            if (!response.ok) {
                throw new Error('Token invalide');
            }
            return response.json();
        })
        .then(data => {
            console.log('✅ Authentification vérifiée:', data);
            displayUserInfo();
        })
        .catch(error => {
            console.error('❌ Erreur d\'authentification:', error);
            localStorage.removeItem('jwt_token');
            localStorage.removeItem('user_info');
            redirectToLogin();
        });

    return true;
}

function displayUserInfo() {
    const userInfo = getUserInfo();
    if (userInfo) {
        const userNameElement = document.getElementById('userName');
        if (userNameElement) {
            userNameElement.textContent = userInfo.username;
        }
    }
}

// Fonction pour formater les nombres avec séparateurs de milliers
function formatNumber(num) {
    return new Intl.NumberFormat('fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(num);
}

// Fonction pour afficher le loader
function showLoader() {
    const resultsCard = document.getElementById('resultsCard');
    resultsCard.style.display = 'block';
    resultsCard.innerHTML = `
        <div class="loader-container">
            <div class="loader"></div>
            <p>Prédiction en cours...</p>
        </div>
    `;
}

// Fonction pour afficher les résultats
function displayResults(profit, modelName, r2Score, inputs) {
    const resultsCard = document.getElementById('resultsCard');

    resultsCard.innerHTML = `
        <h2>📊 Résultats de la prédiction</h2>
        <div class="result-content">
            <div class="result-item">
                <span class="result-label">Modèle utilisé:</span>
                <span class="result-value">${modelName}</span>
            </div>
            <div class="result-item profit-result">
                <span class="result-label">Profit prédit:</span>
                <span class="result-value profit-value">$${formatNumber(profit)}</span>
            </div>
            <div class="result-item">
                <span class="result-label">R² Score:</span>
                <span class="result-value">${r2Score.toFixed(3)}</span>
            </div>
        </div>
    `;

    resultsCard.style.display = 'block';

    // Animation d'apparition
    resultsCard.style.animation = 'none';
    setTimeout(() => {
        resultsCard.style.animation = 'fadeInRight 0.6s ease-out';
    }, 10);
}

// Fonction pour afficher les erreurs
function displayError(errorMessage) {
    const resultsCard = document.getElementById('resultsCard');

    resultsCard.innerHTML = `
        <h2>❌ Erreur</h2>
        <div class="result-content">
            <div class="error-message">
                <p>${errorMessage}</p>
                <p class="error-hint">Assurez-vous que l'API Flask est démarrée sur http://localhost:5000</p>
            </div>
        </div>
    `;

    resultsCard.style.display = 'block';
}

// Fonction pour obtenir les valeurs du formulaire
function getFormValues() {
    return {
        rdSpend: parseFloat(document.getElementById('rdSpend').value),
        administration: parseFloat(document.getElementById('administration').value),
        marketingSpend: parseFloat(document.getElementById('marketingSpend').value),
        state: document.getElementById('state').value
    };
}

// Validation du formulaire
function validateForm(values) {
    if (isNaN(values.rdSpend) || values.rdSpend < 0) {
        alert('Veuillez entrer une valeur valide pour R&D Spend');
        return false;
    }
    if (isNaN(values.administration) || values.administration < 0) {
        alert('Veuillez entrer une valeur valide pour Administration');
        return false;
    }
    if (isNaN(values.marketingSpend) || values.marketingSpend < 0) {
        alert('Veuillez entrer une valeur valide pour Marketing Spend');
        return false;
    }
    if (!values.state) {
        alert('Veuillez sélectionner un état');
        return false;
    }
    return true;
}

// Prédiction avec toutes les features via API
async function predictAllFeatures() {
    const values = getFormValues();

    if (!validateForm(values)) {
        return;
    }

    // Afficher le loader
    showLoader();

    try {
        const token = getAuthToken();

        const response = await fetch(`${API_BASE_URL}/predict/all-features`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(values)
        });

        if (response.status === 401) {
            displayError('Session expirée. Veuillez vous reconnecter.');
            setTimeout(() => redirectToLogin(), 2000);
            return;
        }

        if (!response.ok) {
            throw new Error(`Erreur HTTP: ${response.status}`);
        }

        const data = await response.json();

        if (data.error) {
            displayError(data.error);
        } else {
            displayResults(data.profit, data.model, data.r2Score, data.inputs);
            console.log('Prédiction avec toutes les features:', data);
        }

    } catch (error) {
        console.error('Erreur lors de la prédiction:', error);
        displayError(`Impossible de contacter l'API: ${error.message}`);
    }
}

// Prédiction avec R&D seulement via API
async function predictRDOnly() {
    const rdSpend = parseFloat(document.getElementById('rdSpend').value);

    if (isNaN(rdSpend) || rdSpend < 0) {
        alert('Veuillez entrer une valeur valide pour R&D Spend');
        return;
    }

    // Afficher le loader
    showLoader();

    try {
        const token = getAuthToken();

        const response = await fetch(`${API_BASE_URL}/predict/rd-only`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ rdSpend })
        });

        if (response.status === 401) {
            displayError('Session expirée. Veuillez vous reconnecter.');
            setTimeout(() => redirectToLogin(), 2000);
            return;
        }

        if (!response.ok) {
            throw new Error(`Erreur HTTP: ${response.status}`);
        }

        const data = await response.json();

        if (data.error) {
            displayError(data.error);
        } else {
            displayResults(data.profit, data.model, data.r2Score, data.inputs);
            console.log('Prédiction avec R&D seulement:', data);
        }

    } catch (error) {
        console.error('Erreur lors de la prédiction:', error);
        displayError(`Impossible de contacter l'API: ${error.message}`);
    }
}

// Vérifier la santé de l'API au chargement
async function checkAPIHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const data = await response.json();
        console.log('✅ API Status:', data);
    } catch (error) {
        console.warn('⚠️ API non disponible:', error.message);
        console.warn('Assurez-vous de démarrer l\'API avec: python app.py');
    }
}

// Ajout d'effets visuels au chargement
document.addEventListener('DOMContentLoaded', () => {
    console.log('Interface de prédiction chargée');
    console.log('API URL:', API_BASE_URL);

    // Attach event listeners manually as backup
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.onclick = handleLogout;
        console.log('✅ Logout button listener attached');
    }

    // Check authentication first
    if (!checkAuthentication()) {
        return;
    }

    checkAPIHealth();

    // Gestion de la touche Enter
    const predictionForm = document.getElementById('predictionForm');
    if (predictionForm) {
        predictionForm.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                predictAllFeatures();
            }
        });
    }
});
