#!/usr/bin/env python3
"""
Import US accidents CSV into the Flask app's SQLite database.

Usage:
  python import_sqlite.py [--csv PATH] [--db PATH] [--limit N] [--drop]

The script is idempotent by default and uses INSERT OR IGNORE so re-running
won't create duplicates when the CSV includes the same IDs.
"""
import csv
import sqlite3
from pathlib import Path
import os
import argparse
import sys
import time


def guess_value(row, *names):
    for n in names:
        if n in row and row[n] not in (None, ''):
            return row[n]
    # try case-insensitive keys
    low = {k.lower(): v for k, v in row.items()}
    for n in names:
        v = low.get(n.lower())
        if v not in (None, ''):
            return v
    return None


def create_table(conn):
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


def import_csv(csv_path, db_path, limit=None, drop=False):
    csv_path = Path(csv_path)
    if not csv_path.exists():
        raise SystemExit(f"CSV file not found: {csv_path}")

    db_path = Path(db_path)
    conn = sqlite3.connect(str(db_path))
    create_table(conn)
    cur = conn.cursor()

    if drop:
        print('Dropping existing accidents table rows...')
        cur.execute('DELETE FROM accidents')
        conn.commit()

    inserted = 0
    skipped = 0
    batch = []
    batch_size = 500

    # For progress reporting we count total lines first (header excluded)
    total_lines = None
    try:
        with csv_path.open('r', encoding='utf-8', newline='') as fh_count:
            total_lines = sum(1 for _ in fh_count) - 1
            if total_lines < 0:
                total_lines = 0
    except Exception:
        total_lines = None

    processed = 0
    last_print = 0

    with csv_path.open(newline='', encoding='utf-8') as fh:
        reader = csv.DictReader(fh)
        for i, row in enumerate(reader, start=1):
            rid = guess_value(row, 'id', 'ID') or f'csv-{i}'
            try:
                lat = guess_value(row, 'start_lat', 'Start_Lat', 'Start_Latitude')
                lng = guess_value(row, 'start_lng', 'Start_Lng', 'Start_Longitude')
                start_lat = float(lat) if lat not in (None, '') else None
                start_lng = float(lng) if lng not in (None, '') else None
            except Exception:
                start_lat = None
                start_lng = None

            if start_lat is None or start_lng is None:
                skipped += 1
                continue

            sev = guess_value(row, 'severity', 'Severity')
            try:
                sev = int(sev) if sev not in (None, '') else None
            except Exception:
                sev = None

            rec = (
                rid,
                sev,
                guess_value(row, 'start_time', 'Start_Time'),
                start_lat,
                start_lng,
                guess_value(row, 'city', 'City'),
                guess_value(row, 'state', 'State'),
                guess_value(row, 'street', 'Street'),
                guess_value(row, 'weather_condition', 'Weather_Condition', 'Weather')
            )

            batch.append(rec)

            if len(batch) >= batch_size:
                cur.executemany('INSERT OR IGNORE INTO accidents (id,severity,start_time,start_lat,start_lng,city,state,street,weather) VALUES (?,?,?,?,?,?,?,?,?)', batch)
                conn.commit()
                inserted += cur.rowcount
                batch = []

            # Update progress counters and optionally break when we hit limit of processed rows
            processed += 1
            if limit and processed >= limit:
                # if we used --limit, stop reading further rows
                break

            # Print progress every 1% or every 100 rows as a fallback
            if total_lines:
                pct = int((processed / min(total_lines, limit) if limit else (processed / total_lines)) * 100)
            else:
                pct = int((processed / (limit or 1)) * 100) if limit else 0

            if pct != last_print and (pct % 1 == 0):
                last_print = pct
                sys.stdout.write(f"\rImporting: {processed}/{total_lines if total_lines is not None else '?'} rows ({pct}%)")
                sys.stdout.flush()

        # final batch
        if batch:
            cur.executemany('INSERT OR IGNORE INTO accidents (id,severity,start_time,start_lat,start_lng,city,state,street,weather) VALUES (?,?,?,?,?,?,?,?,?)', batch)
            conn.commit()
            inserted += cur.rowcount

    # ensure progress line ends
    try:
        if total_lines:
            sys.stdout.write(f"\rImporting: {processed}/{total_lines} rows (100%)\n")
        else:
            sys.stdout.write("\rImporting: done\n")
        sys.stdout.flush()
    except Exception:
        pass

    conn.close()
    print(f'Import finished. Inserted ~{inserted} rows, skipped {skipped} rows (missing lat/lng).')


def main():
    p = argparse.ArgumentParser()
    default_csv = Path(__file__).resolve().parent.parent / 'US_Accidents_March23.csv'
    default_db = Path(__file__).resolve().parent / 'roadwatch.db'
    p.add_argument('--csv', default=str(default_csv), help='Path to CSV file')
    p.add_argument('--db', default=str(default_db), help='Path to sqlite DB')
    p.add_argument('--limit', type=int, default=None, help='Max rows to import')
    p.add_argument('--progress', action='store_true', help='Show progress during import')
    p.add_argument('--drop', action='store_true', help='Drop existing rows before import')
    args = p.parse_args()

    print('CSV:', args.csv)
    print('DB:', args.db)
    if args.progress:
        # small wrapper to show start
        print('Starting import with progress...')
    import_csv(args.csv, args.db, limit=args.limit, drop=args.drop)


if __name__ == '__main__':
    main()
