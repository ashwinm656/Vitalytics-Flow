# Vitalytics Flow

### Multi-Agent AI for Emergency Department Digital Twins, Predictive Analytics & Resource Optimization

**Developed by Ashwin Mullidaran**

![Python](https://img.shields.io/badge/Python-3.12-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-green)
![SQL](https://img.shields.io/badge/SQL-DuckDB-orange)
![AI](https://img.shields.io/badge/AI-Multi--Agent-purple)
![Power BI](https://img.shields.io/badge/PowerBI-Analytics-yellow)
![Docker](https://img.shields.io/badge/Docker-Containerization-blue)
![Three.js](https://img.shields.io/badge/Three.js-3D_Simulation-black)

---

## About the Project

Vitalytics Flow is a healthcare data science and artificial intelligence platform designed to improve emergency department operations through predictive analytics, multi-agent AI, statistical modeling, resource optimization and interactive 3D digital twin simulations.

The platform enables healthcare administrators, operations analysts and decision-makers to explore patient demand, identify operational bottlenecks, evaluate staffing strategies and simulate alternative resource allocation decisions.

By combining historical healthcare data with computational simulations and AI-driven analytical insights, Vitalytics Flow demonstrates how hospitals can evaluate operational strategies before implementing real-world changes.

---
## 🚀 Live Application

[![Live Demo](https://img.shields.io/badge/🚀_Launch_Vitalytics_Flow-Live_Demo-2EA44F?style=for-the-badge)](https://vitalytics-flow.onrender.com/)
[![Deployment](https://img.shields.io/badge/Deployed_on-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://vitalytics-flow.onrender.com/)

**Experience Vitalytics Flow in real time.**

Explore interactive healthcare analytics, 3D emergency department simulations, multi-agent AI, patient demand forecasting and resource optimization.

🔗 **Live Website:** [https://vitalytics-flow.onrender.com/](https://ashwinm656.github.io/Vitalytics-Flow/)

> **Note:** The application is hosted on Render's free tier. The initial loading time may take approximately 30–60 seconds when the server is inactive.
## Problem Statement

Emergency departments face several operational challenges that directly affect healthcare delivery and resource utilization.

- Emergency department overcrowding
- Unpredictable patient arrival patterns
- Excessive patient waiting times
- Inefficient staffing allocation
- Limited treatment bay availability
- Increasing operational expenditure
- Difficulty forecasting healthcare demand
- Limited ability to evaluate operational changes in advance

Vitalytics Flow addresses these challenges by creating a virtual emergency department where healthcare professionals can experiment with different operational scenarios and evaluate their potential impact.

---

## Project Objectives

- Forecast future emergency department patient demand.
- Identify operational bottlenecks through data analytics.
- Optimize healthcare resource allocation.
- Evaluate patient waiting times and throughput.
- Simulate hospital operations using a 3D digital twin.
- Analyze financial and operational trade-offs.
- Automate analytical decision support using multiple AI agents.
- Enable natural language interaction with healthcare datasets.
- Generate downloadable analytical reports.

---

## Key Features

| Feature | Description |
|---|---|
| Interactive Dashboard | Healthcare operational KPIs and performance analytics |
| 3D Digital Twin | Interactive emergency department simulation |
| Multi-Agent AI | Six specialized AI agents for operational analysis |
| Predictive Analytics | Time-series patient demand forecasting |
| Resource Optimization | Budget-constrained staffing recommendations |
| Patient Flow Analytics | Waiting time, throughput and queue analysis |
| Financial Analytics | Operational cost and budget comparisons |
| Patient Cohort Analysis | Demographic and arrival-shift analytics |
| AI Copilot | Conversational healthcare data analysis |
| SQL Analytics Engine | Interactive read-only database queries |
| CSV Integration | External dataset ingestion and validation |
| Power BI | Business intelligence and interactive reporting |
| PDF Reports | Downloadable analytical and decision reports |
| Cloud Integration | Optional Azure Blob Storage integration |

---

## System Architecture

```mermaid
flowchart TD
    A[Healthcare Datasets] --> B[Data Ingestion]
    B --> C[Data Validation and Processing]
    C --> D[DuckDB and SQLite]

    D --> E[Data Science Engine]
    D --> F[SQL Analytics Engine]

    E --> G[Demand Forecasting]
    E --> H[Discrete Event Simulation]
    E --> I[Resource Optimization]

    G --> J[Multi-Agent AI]
    H --> J
    I --> J
    F --> J

    J --> K[Decision Support Dashboard]

    K --> L[3D Digital Twin]
    K --> M[AI Copilot]
    K --> N[PDF Reports]

    D --> O[Power BI Dashboard]
    N --> P[Azure Blob Storage]
```

---

## Multi-Agent AI System

Vitalytics Flow implements six specialized AI agents that collaborate through a structured analytical workflow.

Each agent performs a specific responsibility and communicates its findings to the next stage of the decision-making process.

| AI Agent | Responsibility |
|---|---|
| Supervisor Agent | Coordinates agent execution and final recommendations |
| Data Quality Agent | Evaluates data completeness and reliability |
| Forecasting Agent | Identifies demand patterns and peak arrival periods |
| Simulation Agent | Evaluates patient flow and operational bottlenecks |
| Optimization Agent | Evaluates feasible resource allocation strategies |
| Financial Intelligence Agent | Analyzes operational costs and financial feasibility |

### Agent Workflow

```mermaid
flowchart TD
    A[User Planning Objective] --> B[Supervisor Agent]
    B --> C[Data Quality Agent]
    C --> D[Forecasting Agent]
    D --> E[Simulation Agent]
    E --> F[Optimization Agent]
    F --> G[Financial Intelligence Agent]
    G --> H[Supervisor Final Review]
    H --> I[Recommended Operational Strategy]
    I --> J[3D Simulation]
    I --> K[Analytical Report]
```

### AI Capabilities

- Multi-agent collaboration
- Natural language processing
- AI-assisted SQL generation
- Automated analytical summaries
- Tool calling
- Evidence-based decision support
- Financial feasibility analysis
- Agent execution monitoring
- Pause, resume and retry functionality
- Downloadable decision evidence

All AI agents use externally hosted language models. Numerical calculations and simulation results are independently computed and verified by the Python backend.

---

## Data Science Methodologies

### 1. Data Engineering

- Large-scale CSV ingestion
- Data cleaning and validation
- Missing-value identification
- Timestamp processing
- Feature aggregation
- Analytical database development
- Data quality assessment

### 2. Exploratory Data Analysis

- Historical patient arrival trends
- Hourly demand distribution
- Peak demand identification
- Patient waiting time analysis
- Treatment bay occupancy
- Resource utilization
- Patient demographics
- Admission patterns

### 3. Statistical Simulation

The digital twin uses discrete-event simulation to model emergency department operations.

The simulation incorporates:

- Stochastic patient arrivals
- Triangular service-time distributions
- Queueing mechanisms
- Resource availability constraints
- Priority queue data structures
- Repeated simulation experiments
- Reproducible random seeds
- Comparative scenario analysis

Each staffing comparison evaluates 30 simulation runs to account for operational variability.

### 4. Time-Series Forecasting

Patient demand forecasting is implemented through the Nixtla TimeGPT API.

Supported forecasting horizons include:

- 24-hour forecasting
- 48-hour forecasting
- 72-hour forecasting

The forecasting workflow includes historical time-series analysis, holdout evaluation and comparison against a previous-week reference.

### 5. Resource Optimization

The optimization engine evaluates alternative combinations of healthcare resources while considering operational and financial constraints.

Optimization parameters include:

- Number of triage nurses
- Number of healthcare providers
- Number of staffed treatment bays
- Patient demand
- Service duration
- Operational expenditure
- Available daily budget

The objective is to minimize simulated patient waiting time within the available resource and budget constraints.

---

## 3D Emergency Department Digital Twin

The interactive digital twin provides a visual representation of patient movement through an emergency department.

### Patient Journey

```mermaid
flowchart TD
    A[Patient Arrival] --> B[Waiting Area]
    B --> C[Triage Assessment]
    C --> D[Provider and Bay Queue]
    D --> E[Medical Consultation]
    E --> F[Treatment Bay Hold]
    F --> G[Patient Departure]
```

### Simulation Capabilities

- Interactive 3D hospital environment
- Patient movement visualization
- Adjustable simulation speed
- Baseline and proposed scenario comparison
- Real-time simulation counters
- Adjustable staffing levels
- Treatment bay occupancy monitoring
- Patient demand surge simulation
- Budget-constrained resource planning

---

## Datasets

Vitalytics Flow incorporates publicly available healthcare datasets and supports external CSV uploads.

| Dataset | Records | Purpose |
|---|---:|---|
| Iowa Emergency Department Arrivals | 101,473 | Patient demand analysis |
| Historical Hourly Observations | 25,512 | Time-series analytics |
| NHAMCS 2022 Emergency Department Survey | 16,025 | Patient cohort analysis |

### Data Sources

- [Dryad Emergency Department Dataset](https://doi.org/10.5061/dryad.q57d4g4)
- [Zenodo Healthcare Dataset](https://zenodo.org/records/5021567)
- [CDC National Hospital Ambulatory Medical Care Survey](https://www.cdc.gov/nchs/nhamcs/about/index.html)

The historical arrival data and national survey data represent separate populations and are analyzed independently.

---

## Sample Simulation Results

### Scenario — 30% Increase in Patient Demand

A simulation experiment was conducted using the historical patient arrival profile from December 30, 2016.

| Parameter | Value |
|---|---:|
| Historical patient arrivals | 110 |
| Simulated patient arrivals | 143 |
| Demand increase | 30% |
| Additional daily budget | $5,000 |
| Resource configurations evaluated | 15 |
| Final simulation runs | 30 |

### Resource Allocation

| Resource | Baseline | Optimized Scenario |
|---|---:|---:|
| Triage nurses | 1 | 1 |
| Healthcare providers | 2 | 3 |
| Treatment bays | 10 | 13 |
| Daily operational cost | $12,840 | $17,736 |
| Additional expenditure | $0 | $4,896 |

### Performance Comparison

| Performance Metric | Baseline | Optimized Scenario |
|---|---:|---:|
| Average time to provider | 169.98 min | 67.98 min |
| 90th percentile waiting time | 392.22 min | 164.45 min |
| Patients waiting over 60 minutes | 72.42% | 42.45% |
| Average departures by midnight | 94.50 | 111.53 |

### Key Findings

- Approximately 60% reduction in simulated average waiting time.
- Approximately 58% reduction in simulated 90th percentile waiting time.
- Improved simulated patient throughput.
- Resource expenditure remained within the specified budget.
- Triage remained a significant operational bottleneck.

These results represent computational simulation outcomes under predefined assumptions. Real-world improvements require independent hospital validation.

---

## Performance Evaluation Metrics

| Metric | Purpose |
|---|---|
| Mean Absolute Error (MAE) | Measures average estimation error |
| Mean Absolute Percentage Error (MAPE) | Measures relative estimation error |
| Average Waiting Time | Evaluates patient delays |
| 90th Percentile Waiting Time | Measures extended waiting periods |
| Resource Occupancy | Evaluates treatment bay utilization |
| Patient Throughput | Measures completed visits |
| Budget Compliance | Evaluates financial feasibility |
| Simulation Variability | Measures variation across repeated experiments |

---

## Technology Stack

| Category | Technologies |
|---|---|
| Programming Languages | Python, JavaScript, SQL |
| Backend Development | FastAPI, Uvicorn, Pydantic |
| Data Engineering | DuckDB, SQLite |
| Data Science | Statistical Analysis, Time-Series Analysis |
| Simulation | Discrete-Event Simulation, Queueing Theory |
| Optimization | Constraint-Based Search |
| Artificial Intelligence | Groq, OpenAI, Google Gemini |
| AI Architecture | Multi-Agent Orchestration, Tool Calling |
| Forecasting | Nixtla TimeGPT |
| Frontend | HTML5, CSS3, JavaScript |
| 3D Visualization | Three.js, WebGL |
| Business Intelligence | Power BI, DAX, Power Query |
| SQL Processing | SQLGlot |
| Cloud Storage | Microsoft Azure Blob Storage |
| API Integration | REST APIs, HTTPX |
| Report Generation | ReportLab |
| Containerization | Docker, Docker Compose |
| Testing | Pytest |
| Version Control | Git, GitHub |

---

## Installation and Setup

### Prerequisites

- Python 3.12
- Visual Studio Code
- Modern web browser with WebGL support
- Internet connection for external AI services

### Create a Virtual Environment

Open the project folder in VS Code and run the following commands in PowerShell.

```powershell
py -3.12 -m venv .venv
```

### Install Dependencies

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### Configure Environment Variables

Create a `.env` file in the project root using `.env.example` as a reference.

```env
AI_PROVIDER=groq

GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b

OPENAI_API_KEY=
GEMINI_API_KEY=

NIXTLA_API_KEY=

AZURE_STORAGE_CONNECTION_STRING=
AZURE_CONTAINER=vitalytics-flow

WORKSPACE_PASSWORD=
PRODUCTION=false
PORT=8000
```

### Run the Application

```powershell
.\.venv\Scripts\python.exe run.py --open
```

Alternatively, Windows users can double-click `Start-Windows.cmd`.

Access the application at [http://localhost:8000](http://localhost:8000).

---

## API Integrations

| Service | Purpose | Access |
|---|---|---|
| Groq | Multi-agent AI and AI Copilot | [API Key](https://console.groq.com/keys) |
| OpenAI | Alternative language model provider | [API Key](https://platform.openai.com/api-keys) |
| Google Gemini | Alternative language model provider | [API Key](https://aistudio.google.com/apikey) |
| Nixtla | Demand forecasting | [API Key](https://dashboard.nixtla.io/) |
| Azure | Cloud report storage | [Azure Portal](https://portal.azure.com/) |

Only one language model provider is required to operate all six AI agents.

Historical analytics, SQL queries, resource optimization, 3D simulation and standard PDF reports remain available without API credentials.

External API usage is subject to provider quotas and pricing.

---

## External Data Integration

The platform supports CSV uploads of up to 500 MB at the application level, subject to available hosting resources.

### Hourly Arrival Format

```csv
timestamp,arrivals,wait_minutes
2025-01-14 08:00:00,15,25
2025-01-14 09:00:00,22,32
2025-01-14 10:00:00,28,41
```

### Patient Visit Format

```csv
arrival_time,provider_time,departure_time,age,admitted,left_unseen
2025-01-14 08:10:00,2025-01-14 08:30:00,2025-01-14 10:00:00,45,0,0
2025-01-14 09:15:00,2025-01-14 09:45:00,2025-01-14 11:30:00,62,1,0
```

A complete 24-hour arrival profile is required for daily simulation.

---

## SQL Analytics

The application provides an integrated SQL workspace for exploring healthcare operational data.

### Example Query — Peak Arrival Hours

```sql
SELECT
    substr(ts, 12, 5) AS hour_of_day,
    ROUND(AVG(arrivals), 2) AS mean_arrivals
FROM hourly
GROUP BY hour_of_day
ORDER BY mean_arrivals DESC, hour_of_day
LIMIT 5
```

Users can also generate SQL queries through natural language using the AI Copilot.

The SQL engine supports restricted read-only queries to protect the underlying database.

---

## Power BI Dashboard

The project includes a dedicated Microsoft Power BI reporting solution containing:

- Two interactive dashboard pages
- Ten DAX measures
- Fourteen visualizations
- Historical demand analysis
- Patient demographic analysis
- Patient cohort comparisons
- Operational performance indicators

Open [Flow.pbip](powerbi/Flow.pbip) using Microsoft Power BI Desktop.

Additional instructions are available in the [Power BI Documentation](powerbi/README.md).

---

## Project Structure

| File or Directory | Description |
|---|---|
| `run.py` | FastAPI application and server initialization |
| `agents.py` | Multi-agent AI orchestration |
| `team_api.py` | Agent execution and session management |
| `engine.py` | Simulation and optimization algorithms |
| `storage.py` | Data ingestion and database operations |
| `cloud.py` | External AI and cloud integrations |
| `reports.py` | PDF report generation |
| `datasets/` | Historical healthcare datasets |
| `public/` | Frontend application assets |
| `web/` | JavaScript and 3D visualization source code |
| `powerbi/` | Power BI reports and semantic models |
| `scripts/` | Data preparation and reporting scripts |
| `tests/` | Automated testing suite |
| `Dockerfile` | Container configuration |
| `compose.yaml` | Docker Compose configuration |
| `.env.example` | Environment variable template |
| `requirements.txt` | Python dependencies |

---

## Testing

Install development dependencies.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

Run automated tests.

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

### Test Coverage

- Data ingestion and validation
- Large CSV file processing
- Simulation reproducibility
- Resource allocation constraints
- Financial calculations
- SQL query restrictions
- Multi-agent communication
- Agent failure recovery
- PDF report generation
- Workspace authentication

**Automated test results — 26 tests passed.**

Hosted AI integrations were tested using simulated API responses.

---

## Data Privacy and Security

- Environment-based credential management
- Password-protected hosting configuration
- Read-only SQL execution
- Server-side input validation
- Aggregate data processing
- Restricted AI agent actions

API credentials, private datasets and environment files must remain excluded from version control.

Only public, fictional or appropriately de-identified healthcare data should be used.

---

## Business Impact

Vitalytics Flow demonstrates the potential application of data science and artificial intelligence in:

- Hospital capacity planning
- Healthcare workforce optimization
- Patient waiting-time reduction
- Emergency department demand forecasting
- Healthcare financial analytics
- Resource utilization management
- Operational risk assessment
- Data-driven decision support

---

## Future Enhancements

- Real-time healthcare data streaming
- HL7 FHIR integration
- Multi-hospital performance benchmarking
- Reinforcement learning for resource optimization
- Dynamic workforce scheduling
- Patient acuity-based simulation
- Inpatient bed availability modeling
- Automated anomaly detection
- Forecast monitoring and evaluation
- Cloud-based CI/CD pipelines

---

## Documentation

- [Multi-Agent AI Guide](AGENTS-GUIDE.md)
- [Data Science and Simulation Methodology](METHODS.md)
- [Power BI Documentation](powerbi/README.md)
- [Hourly CSV Template](public/hourly-template.csv)
- [Patient Visit CSV Template](public/visits-template.csv)

---

## Disclaimer

Vitalytics Flow is an educational and research-oriented healthcare operations prototype developed using public healthcare datasets, computational simulation and artificial intelligence.

The application has no live connection to hospital information systems. Simulation outcomes and AI-generated recommendations require independent validation before operational use.

This application is unsuitable for clinical diagnosis, treatment decisions or live hospital staffing decisions.

---

## Author

### Ashwin Mullidaran

**Data Science | Artificial Intelligence | Healthcare Analytics | Business Intelligence | Cloud Computing**

---

*Vitalytics Flow — Healthcare Operations Intelligence through Data Science, Multi-Agent AI and Digital Twin Simulation.*
