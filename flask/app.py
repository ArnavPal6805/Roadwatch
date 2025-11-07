from flask import Flask, send_from_directory, jsonify, request, render_template
from flask_cors import CORS
import sqlite3
from pathlib import Path
import os
import joblib
import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = os.environ.get('RW_SQLITE_DB') or str(BASE_DIR / 'roadwatch.db')

app = Flask(__name__, static_folder=str(BASE_DIR / 'static'), template_folder=str(BASE_DIR / 'templates'))
CORS(app, resources={r"/*": {"origins": "*"}})


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def ensure_schema():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute('''
      CREATE TABLE IF NOT EXISTS accidents (
        id TEXT PRIMARY KEY,
        severity INTEGER,
        start_time TEXT,
        start_lat REAL,
        start_lng REAL,
        city TEXT,
        state TEXT,
        street TEXT,
        weather TEXT
      )
    ''')
    conn.commit()
    conn.close()


# Model loading
MODELS_DIR = Path(__file__).resolve().parent / 'models'
LOADED_MODELS = {}


def load_models():
    LOADED_MODELS.clear()
    if not MODELS_DIR.exists():
        return
    for p in MODELS_DIR.glob('*.joblib'):
        try:
            # Use memory-mapping when possible to reduce peak memory usage
            LOADED_MODELS[p.stem] = joblib.load(p, mmap_mode='r')
            print('Loaded model', p.stem)
        except TypeError:
            # Older joblib versions may not support mmap_mode param
            try:
                LOADED_MODELS[p.stem] = joblib.load(p)
                print('Loaded model (no mmap) ', p.stem)
            except Exception as e:
                print('Failed to load model', p, e)
        except Exception as e:
            print('Failed to load model', p, e)


load_models()


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/reports')
def reports():
    return render_template('reports.html')


@app.route('/prediction')
def prediction():
    return render_template('prediction.html')


@app.route('/static/<path:path>')
def static_proxy(path):
    return send_from_directory(str(BASE_DIR / 'static'), path)


@app.route('/api/ping')
def ping():
    return jsonify({'ok': True})


@app.route('/accidents/count')
def count():
    conn = get_conn()
    cur = conn.execute('SELECT COUNT(*) as count FROM accidents')
    row = cur.fetchone()
    conn.close()
    return jsonify({'count': row['count'] if row else 0})


@app.route('/accidents/sample')
def sample():
    limit = int(request.args.get('limit', '25000'))
    conn = get_conn()
    # Use ORDER BY RANDOM() to get geographically diverse samples from different areas
    cur = conn.execute('SELECT * FROM accidents ORDER BY RANDOM() LIMIT ?', (limit,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route('/api/accidents/near')
def near():
    try:
        lat = float(request.args.get('lat'))
        lng = float(request.args.get('lng'))
    except Exception:
        return jsonify({'error': 'lat & lng required'}), 400
    radius = float(request.args.get('radiusMeters', '1000'))
    limit = int(request.args.get('limit', '100'))
    metersToDegrees = 1 / 111000.0
    delta = radius * metersToDegrees
    minLat = lat - delta
    maxLat = lat + delta
    minLng = lng - delta
    maxLng = lng + delta
    conn = get_conn()
    cur = conn.execute('SELECT * FROM accidents WHERE start_lat BETWEEN ? AND ? AND start_lng BETWEEN ? AND ? LIMIT ?', (minLat, maxLat, minLng, maxLng, limit))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route('/api/accidents/top-cities')
def top_cities():
    limit = int(request.args.get('limit', '10'))
    conn = get_conn()
    cur = conn.execute('SELECT city as _id, COUNT(*) as count FROM accidents GROUP BY city ORDER BY count DESC LIMIT ?', (limit,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route('/api/accidents/severity-distribution')
def severity():
    conn = get_conn()
    cur = conn.execute('SELECT severity as _id, COUNT(*) as count FROM accidents GROUP BY severity ORDER BY severity')
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route('/api/accidents/time-series')
def time_series():
    conn = get_conn()
    cur = conn.execute("SELECT substr(start_time,1,7) as _id, COUNT(*) as count FROM accidents WHERE start_time IS NOT NULL GROUP BY _id ORDER BY _id")
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)


@app.route('/api/predict', methods=['GET','POST'])
def predict():
    # If models are loaded, perform prediction locally.
    if request.method == 'GET':
        return jsonify({'note': 'POST JSON with month,hour,lat,lng to get predictions', 'models': list(LOADED_MODELS.keys())})
    data = request.json or {}
    month = int(data.get('month', 0))
    hour = int(data.get('hour', 0))
    lat = float(data.get('lat', 0.0))
    lng = float(data.get('lng', 0.0))

    if not LOADED_MODELS:
        return jsonify({'error': 'No ML models available on server'}), 503

    # Build single-row DataFrame expected by pipelines: month,hour,lat,lng,state
    state = data.get('state', 'NA')
    features = { 'month': month, 'hour': hour, 'lat': lat, 'lng': lng, 'state': state }
    # Use DataFrame so ColumnTransformer/OneHotEncoder receive named columns
    X = pd.DataFrame([features])
    results = {}
    for name, model in LOADED_MODELS.items():
        try:
            pred_prob = None
            if hasattr(model, 'predict_proba'):
                prob = model.predict_proba(X)
                # assume class 1 (high severity) is at index 1
                pred_prob = float(prob[0][1])
            pred = int(model.predict(X)[0])
            results[name] = {'pred': pred, 'prob_high_severity': pred_prob}
        except Exception as e:
            results[name] = {'error': str(e)}
    return jsonify({'input': data, 'results': results})


if __name__ == '__main__':
    ensure_schema()
    print('Using DB at', DB_PATH)
    app.run(host='0.0.0.0', port=int(os.environ.get('RW_API_PORT', '3000')), debug=True)
