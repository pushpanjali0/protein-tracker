"""
Daily Protein Intake Tracker - Flask Backend
============================================
Portfolio-grade full-stack web application for tracking daily protein intake.
Features: Streak tracking, analytics, graphs, CSV export, dark mode.

Run locally:
    pip install flask
    python app.py
    Open http://localhost:5000

Deploy to Render (free):
    1. Push code to GitHub
    2. Go to render.com → New → Web Service
    3. Connect your repo
    4. Build Command: pip install flask
    5. Start Command: gunicorn app:app
    6. Environment: Python 3
"""

from flask import (
    Flask, render_template, request, jsonify,
    redirect, url_for, make_response
)
import sqlite3
import os
import csv
import io
from datetime import datetime, timedelta, date
from collections import defaultdict

# ─── App Initialization ──────────────────────────────────────────────────────
app = Flask(__name__)
app.config['SECRET_KEY'] = 'protein-tracker-secret-2024'

# Database path (same directory as app.py)
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'database.db')

# ─── Database Setup ───────────────────────────────────────────────────────────
def get_db():
    """Get a database connection with row factory for dict-like access."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database tables if they don't exist."""
    conn = get_db()
    cursor = conn.cursor()

    # Protein entries table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS protein_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL UNIQUE,
            protein_amount REAL NOT NULL,
            notes TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Settings table (stores protein target, etc.)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')

    # Insert default protein target if not exists
    cursor.execute('''
        INSERT OR IGNORE INTO settings (key, value) VALUES ('protein_target', '100')
    ''')
    cursor.execute('''
        INSERT OR IGNORE INTO settings (key, value) VALUES ('reminder_time', '08:00')
    ''')
    cursor.execute('''
        INSERT OR IGNORE INTO settings (key, value) VALUES ('reminders_enabled', 'false')
    ''')

    conn.commit()
    conn.close()

# Initialize DB on startup
init_db()

# ─── Template Filters ─────────────────────────────────────────────────────────
@app.template_filter('to_day_name')
def to_day_name(date_str):
    """Convert 'YYYY-MM-DD' string to abbreviated day name like 'Mon'."""
    try:
        return datetime.strptime(date_str, '%Y-%m-%d').strftime('%a')
    except ValueError:
        return date_str

# ─── Helper Functions ─────────────────────────────────────────────────────────
def get_setting(key):
    """Fetch a single setting value by key."""
    conn = get_db()
    row = conn.execute('SELECT value FROM settings WHERE key = ?', (key,)).fetchone()
    conn.close()
    return row['value'] if row else None

def get_protein_target():
    """Return protein target as float (default 100g)."""
    val = get_setting('protein_target')
    try:
        return float(val)
    except (TypeError, ValueError):
        return 100.0

def calculate_streaks(entries, target):
    """
    Calculate current and longest streak of consecutive days hitting target.
    
    Args:
        entries: list of sqlite3.Row objects with 'date' and 'protein_amount'
        target: daily protein target in grams
    
    Returns:
        dict with 'current_streak' and 'longest_streak'
    """
    if not entries:
        return {'current_streak': 0, 'longest_streak': 0}

    # Build a set of dates that reached the target
    hit_dates = set()
    for entry in entries:
        if float(entry['protein_amount']) >= target:
            hit_dates.add(datetime.strptime(entry['date'], '%Y-%m-%d').date())

    if not hit_dates:
        return {'current_streak': 0, 'longest_streak': 0}

    sorted_dates = sorted(hit_dates)
    today = date.today()

    # Calculate longest streak (sliding window over consecutive days)
    longest = 1
    current_run = 1
    for i in range(1, len(sorted_dates)):
        delta = (sorted_dates[i] - sorted_dates[i - 1]).days
        if delta == 1:
            current_run += 1
            longest = max(longest, current_run)
        else:
            current_run = 1

    # Calculate current streak (must include today or yesterday to be "active")
    current_streak = 0
    check_date = today
    # Allow streak to continue if yesterday was hit (today not logged yet)
    if check_date not in hit_dates:
        check_date = today - timedelta(days=1)

    if check_date in hit_dates:
        current_streak = 1
        check_date -= timedelta(days=1)
        while check_date in hit_dates:
            current_streak += 1
            check_date -= timedelta(days=1)

    return {'current_streak': current_streak, 'longest_streak': longest}

def calculate_dashboard_stats(entries, target):
    """Compute all dashboard statistics from entries list."""
    if not entries:
        return {
            'total_days': 0,
            'reached_days': 0,
            'missed_days': 0,
            'weekly_avg': 0.0,
            'monthly_avg': 0.0,
            'current_streak': 0,
            'longest_streak': 0,
            'today_protein': 0.0,
            'today_reached': False
        }

    today = date.today()
    total_days = len(entries)
    reached_days = sum(1 for e in entries if float(e['protein_amount']) >= target)
    missed_days = total_days - reached_days

    # Weekly average (last 7 days)
    week_ago = today - timedelta(days=7)
    week_entries = [
        e for e in entries
        if datetime.strptime(e['date'], '%Y-%m-%d').date() > week_ago
    ]
    weekly_avg = (
        sum(float(e['protein_amount']) for e in week_entries) / len(week_entries)
        if week_entries else 0.0
    )

    # Monthly average (last 30 days)
    month_ago = today - timedelta(days=30)
    month_entries = [
        e for e in entries
        if datetime.strptime(e['date'], '%Y-%m-%d').date() > month_ago
    ]
    monthly_avg = (
        sum(float(e['protein_amount']) for e in month_entries) / len(month_entries)
        if month_entries else 0.0
    )

    # Streak calculation
    streaks = calculate_streaks(entries, target)

    # Today's entry
    today_str = today.strftime('%Y-%m-%d')
    today_entry = next((e for e in entries if e['date'] == today_str), None)
    today_protein = float(today_entry['protein_amount']) if today_entry else 0.0
    today_reached = today_protein >= target if today_entry else False

    return {
        'total_days': total_days,
        'reached_days': reached_days,
        'missed_days': missed_days,
        'weekly_avg': round(weekly_avg, 1),
        'monthly_avg': round(monthly_avg, 1),
        'current_streak': streaks['current_streak'],
        'longest_streak': streaks['longest_streak'],
        'today_protein': round(today_protein, 1),
        'today_reached': today_reached
    }

# ─── Routes ───────────────────────────────────────────────────────────────────

@app.route('/')
def dashboard():
    """Main dashboard: load all entries, compute stats, render template."""
    conn = get_db()
    entries = conn.execute(
        'SELECT * FROM protein_entries ORDER BY date DESC'
    ).fetchall()
    conn.close()

    target = get_protein_target()
    stats = calculate_dashboard_stats(entries, target)

    # Prepare entry list with reached/missed flag for template
    entries_data = []
    today_str = date.today().strftime('%Y-%m-%d')
    for entry in entries:
        entries_data.append({
            'id': entry['id'],
            'date': entry['date'],
            'protein_amount': float(entry['protein_amount']),
            'notes': entry['notes'] or '',
            'reached': float(entry['protein_amount']) >= target,
            'is_today': entry['date'] == today_str,
            'percentage': min(round((float(entry['protein_amount']) / target) * 100, 1), 200)
        })

    # Weekly summary (last 7 days for display table)
    weekly_summary = {}
    for i in range(7):
        d = (date.today() - timedelta(days=i)).strftime('%Y-%m-%d')
        weekly_summary[d] = 0.0
    for entry in entries:
        if entry['date'] in weekly_summary:
            weekly_summary[entry['date']] = float(entry['protein_amount'])
    weekly_list = [
        {'date': k, 'protein': v, 'reached': v >= target}
        for k, v in sorted(weekly_summary.items())
    ]

    settings = {
        'protein_target': target,
        'reminder_time': get_setting('reminder_time'),
        'reminders_enabled': get_setting('reminders_enabled') == 'true'
    }

    motivational_quotes = [
        {"quote": "Protein is the building block of champions.", "author": "Fitness Wisdom"},
        {"quote": "Every gram counts. Stay consistent.", "author": "Sports Science"},
        {"quote": "Your body is a reflection of your discipline.", "author": "Unknown"},
        {"quote": "Fuel your ambition. Hit your protein goal.", "author": "Nutrition Pro"},
        {"quote": "Small daily improvements lead to stunning results.", "author": "Robin Sharma"},
    ]
    # Pick quote based on day of year for variety
    quote = motivational_quotes[date.today().timetuple().tm_yday % len(motivational_quotes)]

    return render_template(
        'index.html',
        entries=entries_data,
        stats=stats,
        settings=settings,
        weekly_list=weekly_list,
        today=date.today().strftime('%Y-%m-%d'),
        target=target,
        quote=quote
    )

@app.route('/api/entries', methods=['GET'])
def api_get_entries():
    """API: Return all entries as JSON with optional filters."""
    filter_type = request.args.get('filter', 'all')   # all | reached | missed
    search_date = request.args.get('date', '').strip()
    target = get_protein_target()

    conn = get_db()
    query = 'SELECT * FROM protein_entries'
    params = []

    if search_date:
        query += ' WHERE date = ?'
        params.append(search_date)

    query += ' ORDER BY date DESC'
    entries = conn.execute(query, params).fetchall()
    conn.close()

    results = []
    for e in entries:
        reached = float(e['protein_amount']) >= target
        if filter_type == 'reached' and not reached:
            continue
        if filter_type == 'missed' and reached:
            continue
        results.append({
            'id': e['id'],
            'date': e['date'],
            'protein_amount': float(e['protein_amount']),
            'notes': e['notes'] or '',
            'reached': reached,
            'percentage': min(round((float(e['protein_amount']) / target) * 100, 1), 200),
            'is_today': e['date'] == date.today().strftime('%Y-%m-%d')
        })

    return jsonify({'entries': results, 'target': target})

@app.route('/api/entries', methods=['POST'])
def api_add_entry():
    """API: Add or update a protein entry for a given date."""
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400

    entry_date = data.get('date', '').strip()
    protein_amount = data.get('protein_amount')
    notes = data.get('notes', '').strip()

    # Validation
    if not entry_date:
        return jsonify({'error': 'Date is required'}), 400
    try:
        datetime.strptime(entry_date, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Invalid date format. Use YYYY-MM-DD'}), 400
    try:
        protein_amount = float(protein_amount)
        if protein_amount < 0:
            return jsonify({'error': 'Protein amount cannot be negative'}), 400
        if protein_amount > 1000:
            return jsonify({'error': 'Protein amount seems unrealistically high (max 1000g)'}), 400
    except (TypeError, ValueError):
        return jsonify({'error': 'Protein amount must be a valid number'}), 400

    target = get_protein_target()
    reached = protein_amount >= target

    conn = get_db()
    try:
        # Upsert: INSERT or REPLACE to allow updating same-day entries
        conn.execute('''
            INSERT INTO protein_entries (date, protein_amount, notes, updated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(date) DO UPDATE SET
                protein_amount = excluded.protein_amount,
                notes = excluded.notes,
                updated_at = CURRENT_TIMESTAMP
        ''', (entry_date, protein_amount, notes))
        conn.commit()

        # Fetch the saved entry to return it
        entry = conn.execute(
            'SELECT * FROM protein_entries WHERE date = ?', (entry_date,)
        ).fetchone()

        conn.close()
        return jsonify({
            'success': True,
            'message': f'{"🎯 Target reached!" if reached else "Entry saved."} ({protein_amount}g logged)',
            'entry': {
                'id': entry['id'],
                'date': entry['date'],
                'protein_amount': float(entry['protein_amount']),
                'notes': entry['notes'] or '',
                'reached': reached,
                'percentage': min(round((protein_amount / target) * 100, 1), 200)
            }
        }), 200
    except Exception as ex:
        conn.close()
        return jsonify({'error': str(ex)}), 500

@app.route('/api/entries/<int:entry_id>', methods=['DELETE'])
def api_delete_entry(entry_id):
    """API: Delete an entry by ID."""
    conn = get_db()
    entry = conn.execute(
        'SELECT * FROM protein_entries WHERE id = ?', (entry_id,)
    ).fetchone()

    if not entry:
        conn.close()
        return jsonify({'error': 'Entry not found'}), 404

    conn.execute('DELETE FROM protein_entries WHERE id = ?', (entry_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Entry deleted successfully'})

@app.route('/api/stats', methods=['GET'])
def api_stats():
    """API: Return dashboard stats and chart data as JSON."""
    conn = get_db()
    entries = conn.execute(
        'SELECT * FROM protein_entries ORDER BY date ASC'
    ).fetchall()
    conn.close()

    target = get_protein_target()
    stats = calculate_dashboard_stats(entries, target)

    # Daily chart: last 30 days
    last_30 = []
    entry_map = {e['date']: float(e['protein_amount']) for e in entries}
    for i in range(29, -1, -1):
        d = (date.today() - timedelta(days=i)).strftime('%Y-%m-%d')
        last_30.append({
            'date': d,
            'label': datetime.strptime(d, '%Y-%m-%d').strftime('%b %d'),
            'protein': entry_map.get(d, 0),
            'reached': entry_map.get(d, 0) >= target
        })

    # Weekly aggregation (last 12 weeks)
    weekly_data = defaultdict(float)
    weekly_days = defaultdict(int)
    for e in entries:
        d = datetime.strptime(e['date'], '%Y-%m-%d').date()
        week_start = d - timedelta(days=d.weekday())
        key = week_start.strftime('%Y-%m-%d')
        weekly_data[key] += float(e['protein_amount'])
        weekly_days[key] += 1

    weekly_chart = []
    for i in range(11, -1, -1):
        week_start = date.today() - timedelta(weeks=i)
        week_start = week_start - timedelta(days=week_start.weekday())
        key = week_start.strftime('%Y-%m-%d')
        avg = (weekly_data[key] / weekly_days[key]) if weekly_days[key] > 0 else 0
        weekly_chart.append({
            'week': f"W{week_start.strftime('%m/%d')}",
            'average': round(avg, 1),
            'reached': avg >= target
        })

    return jsonify({
        'stats': stats,
        'daily_chart': last_30,
        'weekly_chart': weekly_chart,
        'target': target
    })

@app.route('/api/settings', methods=['POST'])
def api_update_settings():
    """API: Update application settings."""
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400

    conn = get_db()
    try:
        # Update protein target
        if 'protein_target' in data:
            val = float(data['protein_target'])
            if val <= 0 or val > 1000:
                return jsonify({'error': 'Target must be between 1 and 1000g'}), 400
            conn.execute(
                'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                ('protein_target', str(val))
            )

        # Update reminder settings
        if 'reminder_time' in data:
            conn.execute(
                'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                ('reminder_time', data['reminder_time'])
            )
        if 'reminders_enabled' in data:
            conn.execute(
                'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                ('reminders_enabled', 'true' if data['reminders_enabled'] else 'false')
            )

        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Settings updated successfully'})
    except (TypeError, ValueError) as ex:
        conn.close()
        return jsonify({'error': f'Invalid value: {ex}'}), 400

@app.route('/api/export/csv', methods=['GET'])
def export_csv():
    """Export all protein entries as a downloadable CSV file."""
    conn = get_db()
    entries = conn.execute(
        'SELECT * FROM protein_entries ORDER BY date DESC'
    ).fetchall()
    conn.close()

    target = get_protein_target()
    output = io.StringIO()
    writer = csv.writer(output)

    # CSV header
    writer.writerow(['Date', 'Protein (g)', 'Target (g)', 'Status', 'Percentage', 'Notes'])

    # CSV rows
    for entry in entries:
        protein = float(entry['protein_amount'])
        status = 'Reached' if protein >= target else 'Missed'
        pct = round((protein / target) * 100, 1)
        writer.writerow([
            entry['date'],
            protein,
            target,
            status,
            f'{pct}%',
            entry['notes'] or ''
        ])

    # Create response with CSV download headers
    output.seek(0)
    response = make_response(output.getvalue())
    response.headers['Content-Disposition'] = (
        f'attachment; filename=protein_tracker_{date.today().strftime("%Y%m%d")}.csv'
    )
    response.headers['Content-type'] = 'text/csv'
    return response

# ─── Run ──────────────────────────────────────────────────────────────────────
if __name__ == '__main__':
    # Use PORT env variable for Render deployment, default to 5000 locally
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_ENV', 'development') == 'development'
    app.run(host='0.0.0.0', port=port, debug=debug)
