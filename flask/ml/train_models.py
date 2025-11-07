"""Train simple ML models on the accidents SQLite DB.

This script trains three classical models (LogisticRegression, RandomForestClassifier,
GradientBoostingClassifier) to predict a binary target: severity >= 3 (high severity).
It extracts simple features: month, hour, lat, lng, state encoded, and trains on a
sample of rows. Models are saved into the `models/` directory inside the flask package.

Run:
    python -m flask.ml.train_models --limit 100000

"""
from pathlib import Path
import sqlite3
import pandas as pd
import numpy as np
import joblib
import argparse
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer

BASE = Path(__file__).resolve().parent.parent
DB = BASE / 'roadwatch.db'
MODELS_DIR = BASE / 'models'
MODELS_DIR.mkdir(exist_ok=True)


def load_data(limit=None):
    conn = sqlite3.connect(str(DB))
    query = 'SELECT id,severity,start_time,start_lat,start_lng,city,state,street,weather FROM accidents WHERE severity IS NOT NULL AND start_time IS NOT NULL'
    if limit:
        query += f' LIMIT {int(limit)}'
    df = pd.read_sql_query(query, conn)
    conn.close()
    if df.empty:
        raise SystemExit('No data found in DB. Run import first.')
    return df


def featurize(df):
    # parse start_time into month and hour
    df['start_time'] = pd.to_datetime(df['start_time'], errors='coerce')
    df = df.dropna(subset=['start_time','start_lat','start_lng'])
    df['month'] = df['start_time'].dt.month.fillna(0).astype(int)
    df['hour'] = df['start_time'].dt.hour.fillna(0).astype(int)
    df['lat'] = df['start_lat'].astype(float)
    df['lng'] = df['start_lng'].astype(float)
    df['state'] = df['state'].fillna('NA')
    # target: high severity (3 or 4) vs lower (1,2)
    df['target'] = (df['severity'].astype(int) >= 3).astype(int)
    return df


def build_pipeline():
    numeric_features = ['month', 'hour', 'lat', 'lng']
    numeric_transformer = Pipeline(steps=[
        ('imputer', SimpleImputer(strategy='median')),
        ('scaler', StandardScaler())
    ])
    categorical_features = ['state']
    # OneHotEncoder parameter name changed across sklearn versions (sparse -> sparse_output)
    ohe_kwargs = {'handle_unknown': 'ignore'}
    try:
        OneHotEncoder(**{'sparse': False})
        ohe_kwargs['sparse'] = False
    except Exception:
        # try sparse_output
        ohe_kwargs['sparse_output'] = False

    categorical_transformer = Pipeline(steps=[
        ('imputer', SimpleImputer(strategy='constant', fill_value='NA')),
        ('onehot', OneHotEncoder(**ohe_kwargs))
    ])
    preprocessor = ColumnTransformer(
        transformers=[
            ('num', numeric_transformer, numeric_features),
            ('cat', categorical_transformer, categorical_features)
        ]
    )
    return preprocessor


def train_and_save(X_train, y_train, X_val, y_val):
    pre = build_pipeline()
    # Use SVM (with calibration for probabilities), LogisticRegression and RandomForest
    models = {
        'svm': CalibratedClassifierCV(LinearSVC(max_iter=10000)),
        'logreg': LogisticRegression(max_iter=200),
        'rf': RandomForestClassifier(n_estimators=100, n_jobs=-1)
    }
    fitted = {}
    for name, model in models.items():
        pipe = Pipeline(steps=[('pre', pre), ('clf', model)])
        print('Training', name)
        pipe.fit(X_train, y_train)
        print('Saving', name)
        joblib.dump(pipe, MODELS_DIR / f'{name}.joblib')
        fitted[name] = pipe
    return fitted


def evaluate(models, X_val, y_val):
    from sklearn.metrics import accuracy_score, precision_score, recall_score
    for name, m in models.items():
        ypred = m.predict(X_val)
        print(name, 'acc', accuracy_score(y_val, ypred), 'prec', precision_score(y_val, ypred), 'rec', recall_score(y_val, ypred))


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--limit', type=int, default=100000)
    args = p.parse_args()

    df = load_data(limit=args.limit)
    df = featurize(df)
    features = ['month', 'hour', 'lat', 'lng', 'state']
    X = df[features]
    y = df['target']
    X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=42)
    models = train_and_save(X_train, y_train, X_val, y_val)
    evaluate(models, X_val, y_val)


if __name__ == '__main__':
    main()
