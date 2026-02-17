# 🏋️ ProTrack — Daily Protein Intake Tracker

A **production-grade, visually stunning** full-stack web application for tracking daily protein intake. Built with Python Flask, SQLite, and a glassmorphism dark-mode UI.

![ProTrack Banner](https://img.shields.io/badge/Python-Flask-blue?style=for-the-badge&logo=flask)
![SQLite](https://img.shields.io/badge/Database-SQLite-lightgrey?style=for-the-badge&logo=sqlite)
![Chart.js](https://img.shields.io/badge/Charts-Chart.js-FF6384?style=for-the-badge)

---

## ✨ Features

| Category | Features |
|---|---|
| **Logging** | Add/update daily protein intake, auto-date to today, notes support |
| **Dashboard** | Total days, reached/missed counts, streak tracking, weekly + monthly averages |
| **Charts** | Daily bar chart (30 days), weekly average (12 weeks), reached vs missed pie |
| **Streaks** | Current streak 🔥, longest streak 👑 — auto-calculated |
| **Analytics** | Weekly summary, monthly average, auto-determination of target status |
| **UI/UX** | Glassmorphism cards, gradient hero, animated counters, dark/light mode toggle |
| **Filters** | All / Reached / Missed filter tabs, search by date |
| **Export** | One-click CSV export with all entries + status |
| **Settings** | Editable protein target (default 100g), reminder time preference |
| **Reminders** | UI placeholder with toggle — ready for notification service integration |
| **Validation** | No negative values, realistic max (1000g), clear error messages |
| **Responsive** | Mobile-first design, works on all screen sizes |

---

## 📁 Project Structure

```
protein-tracker/
├── app.py              # Flask backend: routes, DB, business logic
├── database.db         # SQLite database (auto-created on first run)
├── requirements.txt    # Python dependencies
├── render.yaml         # Render.com deployment config
├── README.md
├── templates/
│   └── index.html      # Jinja2 template: full dashboard
└── static/
    ├── css/
    │   └── style.css   # Glassmorphism + fitness dark theme
    └── js/
        └── app.js      # Chart.js, CRUD, counters, filters
```

---

## 🚀 Run Locally

### Prerequisites
- Python 3.8+
- pip

### Steps

```bash
# 1. Clone or download the project
cd protein-tracker

# 2. (Optional but recommended) Create virtual environment
python -m venv venv
source venv/bin/activate          # Linux/Mac
# venv\Scripts\activate           # Windows

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run the app
python app.py

# 5. Open browser at:
#    http://localhost:5000
```

The SQLite database (`database.db`) is auto-created on first run. No setup needed.

---

## ☁️ Deploy for Free on Render

[Render](https://render.com) offers a free tier for Python web services.

### Method 1: Using render.yaml (Automatic)

1. **Push code to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: ProTrack protein tracker"
   git remote add origin https://github.com/YOUR_USERNAME/protein-tracker.git
   git push -u origin main
   ```

2. **Connect to Render:**
   - Go to [render.com](https://render.com) and sign up
   - Click **New → Blueprint**
   - Connect your GitHub repository
   - Render will auto-detect `render.yaml` and configure everything

3. **Done!** Your app is live at `https://your-service-name.onrender.com`

### Method 2: Manual Setup on Render

1. Go to [render.com](https://render.com) → **New → Web Service**
2. Connect your GitHub repository
3. Set these fields:
   | Field | Value |
   |---|---|
   | Environment | Python 3 |
   | Build Command | `pip install -r requirements.txt` |
   | Start Command | `gunicorn app:app` |
4. Click **Create Web Service**

> **Note for persistent data on Render free tier:**
> Free instances restart periodically. To persist your SQLite database, add a **Render Disk** (paid feature) or migrate to PostgreSQL for production.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Dashboard (HTML) |
| `GET` | `/api/entries` | Get all entries (JSON) |
| `POST` | `/api/entries` | Add/update entry |
| `DELETE` | `/api/entries/<id>` | Delete entry |
| `GET` | `/api/stats` | Dashboard stats + chart data |
| `POST` | `/api/settings` | Update settings |
| `GET` | `/api/export/csv` | Download CSV |

### Example: Add Entry
```bash
curl -X POST http://localhost:5000/api/entries \
  -H "Content-Type: application/json" \
  -d '{"date": "2024-01-15", "protein_amount": 135.5, "notes": "Great day!"}'
```

---

## 🎨 Design System

- **Fonts:** Syne (display) + DM Sans (body)
- **Theme:** Dark glassmorphism with teal/blue gradient accents
- **Colors:** `--teal: #00d4aa`, `--green: #22c55e`, `--red: #f43f5e`
- **Cards:** `backdrop-filter: blur(20px)` glassmorphism effect
- **Motion:** CSS keyframe animations, Chart.js transitions, counter animations

---

## 🛠️ Tech Stack

- **Backend:** Python Flask 3.x
- **Database:** SQLite (via Python `sqlite3`)
- **Frontend:** Vanilla HTML5, CSS3, JavaScript (ES2020)
- **Charts:** Chart.js 4.x
- **Icons:** Font Awesome 6
- **Fonts:** Google Fonts (Syne + DM Sans)
- **Deploy:** Gunicorn + Render.com

---

## 📄 License

MIT License — free to use for personal and commercial projects.

---

*Built with 💪 for athletes, fitness enthusiasts, and nutrition-focused individuals.*
