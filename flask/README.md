RoadWatch Flask App

This folder contains the Flask backend for the RoadWatch project.

Quick setup

1. Create a Python venv and activate it (recommended).
2. Install requirements:

```powershell
pip install -r requirements.txt
```

3. Import the CSV into SQLite (example imports first 30k rows with progress):

```powershell
python .\import_sqlite.py --limit 30000 --progress
```

Use `--drop` to clear existing rows before importing.

4. (Optional) Train models (saves to `models/`):

```powershell
python .\ml\train_models.py --limit 50000
```

5. Run the Flask app:

```powershell
python .\app.py
```

Open http://127.0.0.1:3000 in your browser.

Endpoints of interest

- GET `/accidents/count` — returns total rows
- GET `/accidents/sample?limit=3000` — returns a sample of accidents
- GET `/api/accidents/top-cities` — top cities
- GET `/api/accidents/severity-distribution` — severity counts
- GET/POST `/api/predict` — GET returns available models; POST JSON {month,hour,lat,lng,state} returns model predictions

Notes

- Models use a simple feature set (month,hour,lat,lng,state) and predict binary `high severity` (severity >= 3).
- For production use replace the dev server with a WSGI server and enable proper security.
