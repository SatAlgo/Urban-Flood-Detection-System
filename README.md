# AquaAlert: Agentic Flood Intelligence Platform

AquaAlert is a high-performance, clinical-grade diagnostic platform for urban flood detection and risk assessment. It leverages SAR (Synthetic Aperture Radar) satellite imagery, deep learning models (ResNet50/CNN), and Gemini Pro AI for advanced predictive reasoning.

---

## 🚀 Vision and Architecture
- **Frontend**: Modern React + Vite dashboard with real-time SVG status flows and dark-mode aesthetics.
- **Backend**: FastAPI (Python) serving as the orchestration layer for AI inference and satellite data processing.
- **AI Models**: 
  - **Vision**: ResNet50 and CNN for SAR segmentation and flood classification.
  - **Reasoning**: Gemini 1.5 Flash for agentic analysis and historical flood simulation.

---

## 🛠 Prerequisites
Ensure you have the following installed:
- **Node.js**: v18 or higher
- **Python**: v3.9 or higher
- **Google Earth Engine (GEE) Account**: Required for real-time satellite imagery synchronization.

---

## 📥 Setup Instructions

### 1. Clone the Repository
```bash
git clone https://github.com/jagdishbabalsure/Urban-Flood-Prediction-System.git
cd Urban-Flood-Prediction-System
```

### 2. Configure Environment Variables
Before running the project, you must set up your API keys:
1. Navigate to the backend folder: `cd backend`
2. Copy the example file: `cp .env.example .env` (or use `copy` on Windows)
3. Edit `.env` and paste your **Gemini API Key**.

### 3. Backend Setup (Python)
Navigate to the backend directory and set up a virtual environment:
```bash
cd backend
python -m venv .venv

# Activate environment
# On Windows:
.venv\Scripts\activate
# On Mac/Linux:
source .venv/bin/activate

pip install -r requirements.txt
python app.py
```
*(Alternatively, run `start_backend.bat` on Windows)*

### 4. Frontend Setup (React/Vite)
Open a new terminal and navigate to the frontend directory:
```bash
cd frontend
npm install
npm run dev
```
The application will be accessible at `http://localhost:5173`.

---

## 🧠 Managing AI Models
The deep learning models (located in `/models`) are large binary files. 
- If you are a team member cloning this for the first time, ensure you have **Git LFS** (Large File Storage) installed to download the `.h5` files correctly.
- Alternatively, download the models manually from the team's shared drive and place them in the `models/vision/` directory.

---

## 🌍 Google Earth Engine (GEE) Auth
To use the satellite "Sync" feature, you must authenticate GEE on your system:
```bash
earthengine authenticate
```
Follow the browser prompts to link your Google account.

---

## 📁 Project Structure
```text
/
├── backend/            # FastAPI source code & routes
├── frontend/           # React component logic & styling
├── models/             # Trained .h5 model binaries
├── data/               # Local processed satellite imagery
├── notebooks/          # Research and model training logs
└── render.yaml         # Deployment configuration
```

---

## 📜 License
Internal Project - Proprietary Information.
