from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import bcrypt
import jwt
import datetime
import pickle
import pandas as pd
import numpy as np
from functools import wraps
import os

app = Flask(__name__)
CORS(app)

# Configuration
SECRET_KEY = os.environ.get('SECRET_KEY', 'votre-cle-secrete-super-securisee-changez-moi-en-production')
JWT_EXPIRATION_HOURS = int(os.environ.get('JWT_EXPIRATION_HOURS', 24))
DATABASE = 'users.db'

# ========== DATABASE SETUP ==========
def init_db():
    """Initialize the SQLite database with users table"""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    conn.commit()
    conn.close()
    print("✅ Database initialized successfully")

# Initialize database on startup
init_db()

# ========== LOAD ML MODELS ==========
print("Loading ML models...")
try:
    with open('model_all_features.pkl', 'rb') as f:
        model_all_features = pickle.load(f)
    
    with open('model_rd_only.pkl', 'rb') as f:
        model_rd_only = pickle.load(f)
    
    with open('label_encoder.pkl', 'rb') as f:
        label_encoder = pickle.load(f)
    
    with open('column_transformer.pkl', 'rb') as f:
        column_transformer = pickle.load(f)
    
    with open('model_scores.pkl', 'rb') as f:
        model_scores = pickle.load(f)
    
    print("✅ All models loaded successfully")
except Exception as e:
    print(f"❌ Error loading models: {e}")
    print("Please run train_model.py first to generate the model files")

# ========== AUTHENTICATION UTILITIES ==========
def hash_password(password):
    """Hash a password using bcrypt"""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode('utf-8'), salt)

def verify_password(password, password_hash):
    """Verify a password against its hash"""
    return bcrypt.checkpw(password.encode('utf-8'), password_hash)

def generate_token(user_id, username):
    """Generate a JWT token for a user"""
    payload = {
        'user_id': user_id,
        'username': username,
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=JWT_EXPIRATION_HOURS),
        'iat': datetime.datetime.utcnow()
    }
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')

def verify_token(token):
    """Verify a JWT token and return the payload"""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

# ========== AUTHENTICATION MIDDLEWARE ==========
def token_required(f):
    """Decorator to protect routes with JWT authentication"""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        # Get token from Authorization header
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            try:
                token = auth_header.split(' ')[1]  # Bearer <token>
            except IndexError:
                return jsonify({'error': 'Invalid token format'}), 401
        
        if not token:
            return jsonify({'error': 'Token is missing'}), 401
        
        # Verify token
        payload = verify_token(token)
        if not payload:
            return jsonify({'error': 'Token is invalid or expired'}), 401
        
        # Add user info to request context
        request.current_user = payload
        
        return f(*args, **kwargs)
    
    return decorated

# ========== AUTHENTICATION ENDPOINTS ==========
@app.route('/api/register', methods=['POST'])
def register():
    """Register a new user"""
    try:
        data = request.get_json()
        
        # Validate input
        if not data or not data.get('username') or not data.get('email') or not data.get('password'):
            return jsonify({'error': 'Username, email, and password are required'}), 400
        
        username = data['username'].strip()
        email = data['email'].strip().lower()
        password = data['password']
        
        # Validate password length
        if len(password) < 6:
            return jsonify({'error': 'Password must be at least 6 characters long'}), 400
        
        # Hash password
        password_hash = hash_password(password)
        
        # Insert user into database
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        try:
            cursor.execute(
                'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
                (username, email, password_hash)
            )
            conn.commit()
            user_id = cursor.lastrowid
            
            # Generate token
            token = generate_token(user_id, username)
            
            conn.close()
            
            return jsonify({
                'message': 'User registered successfully',
                'token': token,
                'user': {
                    'id': user_id,
                    'username': username,
                    'email': email
                }
            }), 201
            
        except sqlite3.IntegrityError:
            conn.close()
            return jsonify({'error': 'Username or email already exists'}), 409
        
    except Exception as e:
        return jsonify({'error': f'Registration failed: {str(e)}'}), 500

@app.route('/api/login', methods=['POST'])
def login():
    """Login a user and return JWT token"""
    try:
        data = request.get_json()
        
        # Validate input
        if not data or not data.get('email') or not data.get('password'):
            return jsonify({'error': 'Email and password are required'}), 400
        
        email = data['email'].strip().lower()
        password = data['password']
        
        # Get user from database
        conn = sqlite3.connect(DATABASE)
        cursor = conn.cursor()
        
        cursor.execute(
            'SELECT id, username, email, password_hash FROM users WHERE email = ?',
            (email,)
        )
        user = cursor.fetchone()
        conn.close()
        
        if not user:
            return jsonify({'error': 'Invalid email or password'}), 401
        
        user_id, username, user_email, password_hash = user
        
        # Verify password
        if not verify_password(password, password_hash):
            return jsonify({'error': 'Invalid email or password'}), 401
        
        # Generate token
        token = generate_token(user_id, username)
        
        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': {
                'id': user_id,
                'username': username,
                'email': user_email
            }
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Login failed: {str(e)}'}), 500

@app.route('/api/logout', methods=['POST'])
@token_required
def logout():
    """Logout endpoint (token invalidation handled client-side)"""
    return jsonify({'message': 'Logout successful'}), 200

@app.route('/api/verify', methods=['GET'])
@token_required
def verify():
    """Verify token validity and return user info"""
    return jsonify({
        'valid': True,
        'user': {
            'id': request.current_user['user_id'],
            'username': request.current_user['username']
        }
    }), 200

# ========== PREDICTION ENDPOINTS (PROTECTED) ==========
@app.route('/api/predict/all-features', methods=['POST'])
@token_required
def predict_all_features():
    """Predict profit using all features (protected endpoint)"""
    try:
        data = request.get_json()
        
        # Extract features
        rd_spend = float(data['rdSpend'])
        administration = float(data['administration'])
        marketing_spend = float(data['marketingSpend'])
        state = data['state']
        
        # Create DataFrame with the same structure as training data
        input_data = pd.DataFrame({
            'R&D Spend': [rd_spend],
            'Administration': [administration],
            'Marketing Spend': [marketing_spend],
            'State': [state]
        })
        
        # Encode State
        input_data['State'] = label_encoder.transform(input_data['State'])
        
        # Apply column transformer
        input_transformed = column_transformer.transform(input_data)
        input_df = pd.DataFrame(input_transformed, columns=column_transformer.get_feature_names_out())
        input_final = input_df.iloc[:, 1:]  # Remove first column (dummy variable trap)
        
        # Make prediction
        prediction = model_all_features.predict(input_final)[0]
        
        return jsonify({
            'profit': float(prediction),
            'model': 'Modèle avec toutes les features',
            'r2Score': model_scores['r2_all_features'],
            'inputs': {
                'rdSpend': rd_spend,
                'administration': administration,
                'marketingSpend': marketing_spend,
                'state': state
            },
            'user': request.current_user['username']
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Prediction failed: {str(e)}'}), 500

@app.route('/api/predict/rd-only', methods=['POST'])
@token_required
def predict_rd_only():
    """Predict profit using R&D Spend only (protected endpoint)"""
    try:
        data = request.get_json()
        
        # Extract R&D Spend
        rd_spend = float(data['rdSpend'])
        
        # Create input array
        input_data = np.array([[rd_spend]])
        
        # Make prediction
        prediction = model_rd_only.predict(input_data)[0]
        
        return jsonify({
            'profit': float(prediction),
            'model': 'Modèle avec R&D Spend seulement',
            'r2Score': model_scores['r2_rd_only'],
            'inputs': {
                'rdSpend': rd_spend
            },
            'user': request.current_user['username']
        }), 200
        
    except Exception as e:
        return jsonify({'error': f'Prediction failed: {str(e)}'}), 500

# ========== HEALTH CHECK (PUBLIC) ==========
@app.route('/api/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'message': 'API is running',
        'models_loaded': True
    }), 200

# ========== MAIN ==========
if __name__ == '__main__':
    print("🚀 Starting Flask server...")
    print(f"📊 JWT Token Expiration: {JWT_EXPIRATION_HOURS} hours")
    print(f"🔒 Database: {DATABASE}")
    app.run(debug=True, host='0.0.0.0', port=5000)
