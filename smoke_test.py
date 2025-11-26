import requests

BASE = 'http://127.0.0.1:3000'

endpoints = [
    '/accidents/count',
    '/accidents/sample?limit=5',
    '/api/predict'
]

print('Running smoke tests against', BASE)
for ep in endpoints:
    url = BASE + ep
    try:
        if ep == '/api/predict':
            payload = {"lat":37.77, "lng":-122.42, "month":6, "hour":14, "state":"CA"}
            r = requests.post(url, json=payload, timeout=5)
        else:
            r = requests.get(url, timeout=5)
        print(ep, '->', r.status_code)
        try:
            print(r.json())
        except Exception as e:
            print('Non-JSON response or parse error:', e)
    except Exception as e:
        print(ep, 'FAILED:', e)
