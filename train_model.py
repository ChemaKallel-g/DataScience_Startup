import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import LabelEncoder, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.metrics import r2_score
import pickle

# Charger les données
df = pd.read_csv("C:/Users/chema/Downloads/50_Startups.csv")

# Séparer features et target
X = df.iloc[:, :-1]
y = df.iloc[:, -1]

# Encoder la colonne State avec LabelEncoder
le = LabelEncoder()
X['State'] = le.fit_transform(X['State'])

# Appliquer OneHotEncoder sur la colonne State
ct = ColumnTransformer(
    transformers=[
        ('state', OneHotEncoder(), ['State'])
    ],
    remainder='passthrough'
)

X_encoded = ct.fit_transform(X)
X_df = pd.DataFrame(X_encoded, columns=ct.get_feature_names_out())
X_final = X_df.iloc[:, 1:]  # Supprimer la première colonne (dummy variable trap)

# Split des données
X_train, X_test, y_train, y_test = train_test_split(
    X_final, y, test_size=0.15, random_state=815
)

# ========== MODÈLE 1: Avec toutes les features ==========
print("Entraînement du modèle avec toutes les features...")
model_all_features = LinearRegression()
model_all_features.fit(X_train, y_train)

y_pred_all = model_all_features.predict(X_test)
r2_all = r2_score(y_test, y_pred_all)

print(f"Modèle avec toutes les features:")
print(f"  - Intercept: {model_all_features.intercept_:.2f}")
print(f"  - Coefficients: {model_all_features.coef_}")
print(f"  - R² Score: {r2_all:.4f}")

# ========== MODÈLE 2: Avec R&D Spend seulement ==========
print("\nEntraînement du modèle avec R&D Spend seulement...")
X_rd_only = X[['R&D Spend']]
X_train_rd, X_test_rd, y_train_rd, y_test_rd = train_test_split(
    X_rd_only, y, test_size=0.15, random_state=815
)

model_rd_only = LinearRegression()
model_rd_only.fit(X_train_rd, y_train_rd)

y_pred_rd = model_rd_only.predict(X_test_rd)
r2_rd = r2_score(y_test_rd, y_pred_rd)

print(f"Modèle avec R&D Spend seulement:")
print(f"  - Intercept: {model_rd_only.intercept_:.2f}")
print(f"  - Coefficient: {model_rd_only.coef_[0]:.4f}")
print(f"  - R² Score: {r2_rd:.4f}")

# ========== SAUVEGARDE DES MODÈLES ==========
print("\nSauvegarde des modèles et transformers...")

# Sauvegarder le modèle avec toutes les features
with open('model_all_features.pkl', 'wb') as f:
    pickle.dump(model_all_features, f)

# Sauvegarder le modèle R&D seulement
with open('model_rd_only.pkl', 'wb') as f:
    pickle.dump(model_rd_only, f)

# Sauvegarder le LabelEncoder
with open('label_encoder.pkl', 'wb') as f:
    pickle.dump(le, f)

# Sauvegarder le ColumnTransformer
with open('column_transformer.pkl', 'wb') as f:
    pickle.dump(ct, f)

# Sauvegarder les scores R²
scores = {
    'r2_all_features': r2_all,
    'r2_rd_only': r2_rd
}
with open('model_scores.pkl', 'wb') as f:
    pickle.dump(scores, f)

print("\n✅ Tous les modèles ont été sauvegardés avec succès!")
print("Fichiers créés:")
print("  - model_all_features.pkl")
print("  - model_rd_only.pkl")
print("  - label_encoder.pkl")
print("  - column_transformer.pkl")
print("  - model_scores.pkl")
