# Karate Exam
### Context & Status
This project combines my exploration of AI-assisted coding workflows with a real-world application: helping my local sports club digitally manage a belt exam for ~100 participants.

**Live MVP Test (v1.0)**
* **Core Systems**: Both the FastAPI backend and React frontend ran reliably throughout the live event.
* **UI Refinment:** The frontend needs better sorting, improved selection and assignment of users, and a redesigned scoring layout (currently, the scoring table uses less than half the screen space, which limits visibility for groups of 10+)
* **Infrastructure/offline Hosting:** Because sports halls frequently lack reliable internet, the app was hosted locally. However, the local Wi-Fi hotspot from a Raspberry PI lacked the range and stability needed so that a fallback to a phone hotspot was needed and made the usage for check-in impossible
* **Live Admin Controls:** Need for a dedicated admin view to handle the chaotic nature of live events (need the capability to change groups, names or add late arrivals, even if the groups are locked, even for other users)

**Roadmap v2**
* **Framework Migration:** Evaluating a switch to Django to better support 100+ concurrent users, built-in admin interfaces and multi-role, group rights Views for the different Users.
* **UI Overhaul:** Redesigning the scoring and group views (an ideal testbed for refining AI-assisted frontend workflows).
* **Pre-Event Data Ingestion:** Building a smoother bulk-import workflow for pre-registered participants.

**Status**
* Phase 2 (v2.0) planned ahead of the next bi-annual exam cycle, with Django migration, expanded multi-role dashboards, live admin UI and UI refinements.

### Tech Stack
* **Backend:** Python (FastAPI, sqlite3)
* **Frontend:** React (TypeScript, Tailwind CSS)

---

## Key Takeaways & Lessons Learned

**llama:** (limited by rtx 4070)
* requires a lot of handholding and works better for implementing features on a function/class base
* Prone for endless loops and big chances for reprompting

**Copilot:**
* Significantly more capable than llama, though it has a tendency to overcomplicate the implementation or adding unrequested features
* Can become hyperfocused on a single approach, often needing a new chat
* Generates clean-looking UI layouts quickly, but wiring up complex frontend state and functionality requires precise prompting.

## Quick Start:
Clone the repository, prepare the virtual environment, install requirements and run the programm:
```bash
cd ./karate_exam/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```