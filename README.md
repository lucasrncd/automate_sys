# 📋 Log Monitor Automation

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Regex](https://img.shields.io/badge/Regex-Pattern_Matching-4A90E2?style=for-the-badge)

A lightweight, real-time log monitoring web application built with **HTML, CSS, and JavaScript** that continuously watches target directories and flags incoming log entries matching custom comma-separated Regular Expression (Regex) patterns. Designed to replace manual log inspection with automated alert capture and structured incident reporting.

---

## 🚀 Overview

Manually scanning server and application log files for anomalies slows down incident response and root-cause analysis. **Log Monitor Automation** provides an interactive browser-based control dashboard that monitors target log directories (such as `test.log`), highlights critical events in real time using user-defined regex rules, and exports structured CSV audit logs in a single click.

---

## ✨ Key Features

- **Real-Time Log Watching:** Continuously monitors target directories and log files to surface incoming entries as they occur.
- **Custom Comma-Separated Regex Filtering:** Supports flexible, user-defined regex patterns (e.g., `ERROR, 404, CRITICAL`) to isolate specific warnings, HTTP errors, or system faults.
- **Live Pattern Highlighting:** Visually highlights matched keywords and regex patterns inside the log stream for rapid visual scanning.
- **Interactive Watcher Control Dashboard:**
  - Dynamically update target directory and file paths on the fly.
  - Toggle monitoring states cleanly with **Start** and **Stop** watcher controls.
- **One-Click CSV Report Export:** Compiles captured alerts and matched log entries into a structured `.csv` file for incident auditing, documentation, and post-mortem troubleshooting.

---

## 🛠️ Tech Stack

- **Frontend & UI:** HTML5, CSS3
- **Core Logic & Parsing:** Vanilla JavaScript (ES6+), Regular Expressions (Regex)
- **Data Export:** Client-side CSV Generation

---

## 📂 Project Structure

```text
log-monitor-automation/
├── index.html        # Main dashboard layout and watcher controls
├── styles.css        # UI styling and live match highlighting rules
├── app.js            # Directory watcher logic, regex parser, and CSV exporter
├── logs/
│   └── test.log      # Sample log file for testing real-time monitoring
└── README.md         # Project documentation
```
## ⚡ Quick Start

1. Clone the repository and open `index.html` in a Chromium-based browser (Chrome/Edge).
2. Enter your target log path (e.g., `logs/test.log`), add comma-separated regex patterns (e.g., `ERROR, 404`), and click **Start Watcher**.
