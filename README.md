# 📋 Log Monitor Automation

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Regex](https://img.shields.io/badge/Regex-Pattern_Matching-4A90E2?style=for-the-badge)

A lightweight, real-time log monitoring web application built with **Node.js, HTML, CSS, and JavaScript** that continuously watches target directories and flags incoming log entries matching custom comma-separated Regular Expression (Regex) patterns. Designed to replace manual log inspection with automated alert capture and structured incident reporting.

---

## 🚀 Overview

Manually scanning server and application log files for anomalies slows down incident response and root-cause analysis. **Log Monitor Automation** pairs a Node.js file-watching backend (`server.js`) with an interactive browser-based control dashboard (`public/`) to monitor target log directories (such as `dummy_logs/test.log`), highlight critical events in real time using user-defined regex rules, and generate structured CSV/Excel audit reports in `reports/`.

---

## ✨ Key Features

- **Real-Time Log Watching:** Continuously monitors target directories and log files via Node.js to surface incoming entries as they occur.
- **Custom Comma-Separated Regex Filtering:** Supports flexible, user-defined regex patterns (e.g., `ERROR, 404, CRITICAL`) to isolate specific warnings, HTTP errors, or system faults.
- **Live Pattern Highlighting:** Visually highlights matched keywords and regex patterns inside the log stream for rapid visual scanning.
- **Interactive Watcher Control Dashboard:**
  - Dynamically update target directory and file paths on the fly.
  - Toggle monitoring states cleanly with **Start** and **Stop** watcher controls.
- **Structured Report Export:** Compiles captured alerts and matched log entries into clean `.csv` and `.xlsx` reports for incident auditing, documentation, and post-mortem troubleshooting.

---

## 🛠️ Tech Stack

- **Backend & File Watching:** Node.js (`server.js`)
- **Frontend & UI:** HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Core Logic & Parsing:** Regular Expressions (Regex)
- **Data Export:** Automated CSV & XLSX Report Generation

---

## 📂 Project Structure

```text
log-monitor-automation/
├── dummy_logs/
│   └── test.log            # Sample log file for testing real-time monitoring
├── public/
│   ├── app.js              # Frontend dashboard logic, regex highlighting & API calls
│   ├── index.html          # Main control dashboard layout and watcher controls
│   └── styles.css          # UI styling and live match highlighting rules
├── reports/
│   ├── Clean_Report.csv    # Exported structured CSV incident audit report
│   └── Clean_Report.xlsx   # Exported Excel incident audit report
├── .gitignore              # Ignored files and node_modules
├── package.json            # Project metadata and Node.js dependencies
├── package-lock.json       # Locked dependency versions
├── server.js               # Node.js server, directory watcher & report generator
└── README.md               # Project documentation
