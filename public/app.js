const folderPathInput = document.getElementById('folderPath');
const chooseFolderBtn = document.getElementById('choose-folder-btn');
const regexPatternsInput = document.getElementById('regexPatterns');
const configForm = document.getElementById('config-form');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const resetBtn = document.getElementById('reset-btn');
const downloadBtn = document.getElementById('download-btn');
const statusText = document.getElementById('status-text');
const statusIndicator = document.getElementById('status-indicator');
const alertsTableBody = document.getElementById('alerts-body');
const alertCountBadge = document.getElementById('alert-count');
const emptyState = document.getElementById('empty-state');

let matchCount = 0;
let eventSource = null;

// Initialization
async function init() {
  await fetchConfig();
  setupSSE();
}

// Fetch initial configuration
async function fetchConfig() {
  try {
    const res = await fetch('/api/config');
    const data = await res.json();
    
    folderPathInput.value = data.folderPath || '';
    regexPatternsInput.value = data.regexPatterns ? data.regexPatterns.join(', ') : '';
    
    updateUIStatus(data.isWatching);
  } catch (err) {
    console.error('Failed to fetch config:', err);
  }
}

// Setup Server-Sent Events for real-time alerts
function setupSSE() {
  if (eventSource) {
    eventSource.close();
  }
  
  eventSource = new EventSource('/api/stream');
  
  eventSource.addEventListener('status', (e) => {
    const data = JSON.parse(e.data);
    updateUIStatus(data.isWatching);
  });
  
  eventSource.addEventListener('alert', (e) => {
    const data = JSON.parse(e.data);
    addAlertToTable(data);
  });
  
  eventSource.onerror = (err) => {
    console.error('SSE Error:', err);
  };
}

// Update Config
configForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const folderPath = folderPathInput.value.trim();
  const patternsStr = regexPatternsInput.value;
  const regexPatterns = patternsStr.split(',').map(s => s.trim()).filter(s => s);
  
  try {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderPath, regexPatterns })
    });
    
    const data = await res.json();
    if (data.success) {
      alert('Configuration updated successfully.');
    }
  } catch (err) {
    console.error('Failed to update config:', err);
    alert('Failed to update configuration.');
  }
});

// Choose Folder Button
chooseFolderBtn.addEventListener('click', async () => {
  try {
    chooseFolderBtn.disabled = true;
    const res = await fetch('/api/choose-folder');
    const data = await res.json();
    if (data.success) {
      folderPathInput.value = data.folderPath;
    } else {
      if (data.message !== 'No folder selected.') {
        alert(data.message);
      }
    }
  } catch (err) {
    console.error('Failed to choose folder:', err);
    alert('Failed to open folder picker.');
  } finally {
    chooseFolderBtn.disabled = false;
  }
});

// Start Watcher
startBtn.addEventListener('click', async () => {
  try {
    const res = await fetch('/api/watcher/start', { method: 'POST' });
    const data = await res.json();
    if (!data.success) {
      alert(data.message);
    }
  } catch (err) {
    console.error('Start watcher error:', err);
  }
});

// Stop Watcher
stopBtn.addEventListener('click', async () => {
  try {
    const res = await fetch('/api/watcher/stop', { method: 'POST' });
    const data = await res.json();
    if (!data.success) {
      alert(data.message);
    }
  } catch (err) {
    console.error('Stop watcher error:', err);
  }
});

// Reset System
resetBtn.addEventListener('click', async () => {
  if (!confirm('Are you sure you want to delete all logs and reset the system? This will clear the current report.')) {
    return;
  }
  
  try {
    const res = await fetch('/api/reset', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      // Clear local UI table
      matchCount = 0;
      alertCountBadge.textContent = '0 matches';
      alertsTableBody.innerHTML = `
        <tr class="empty-state" id="empty-state">
          <td colspan="4">No alerts detected yet. Start the watcher and wait for logs.</td>
        </tr>
      `;
      // We must re-grab the empty state reference since we overwrote innerHTML
      const newEmptyState = document.getElementById('empty-state');
      if (newEmptyState) {
        // Just making sure it exists, though we don't store it in a global const if it's recreated.
        // Let's rely on the addAlertToTable logic.
      }
      alert('System has been completely reset.');
    } else {
      alert(data.message);
    }
  } catch (err) {
    console.error('Reset system error:', err);
  }
});

// Download Report
downloadBtn.addEventListener('click', () => {
  window.location.href = '/api/report/download';
});

// Helper: Update UI elements based on watcher status
function updateUIStatus(isWatching) {
  const emptyStateRow = document.getElementById('empty-state');
  if (isWatching) {
    statusText.textContent = 'Status: Active (Watching...)';
    statusText.className = 'status active';
    statusIndicator.classList.add('active');
    startBtn.disabled = true;
    stopBtn.disabled = false;
    // Update empty state message to watching state
    if (emptyStateRow) {
      emptyStateRow.querySelector('td').textContent = '👁 Watcher is active. Monitoring for log matches...';
    }
  } else {
    statusText.textContent = 'Status: Stopped';
    statusText.className = 'status stopped';
    statusIndicator.classList.remove('active');
    startBtn.disabled = false;
    stopBtn.disabled = true;
    // Restore default empty state message
    if (emptyStateRow) {
      emptyStateRow.querySelector('td').textContent = 'No alerts detected yet. Start the watcher and wait for logs.';
    }
  }
}

// Helper: Add incoming alert to the table
function addAlertToTable(logEntry) {
  const currentEmptyState = document.getElementById('empty-state');
  if (currentEmptyState) {
    currentEmptyState.style.display = 'none';
  }
  
  matchCount++;
  alertCountBadge.textContent = `${matchCount} matches`;
  
  const tr = document.createElement('tr');
  
  // Format timestamp
  const date = new Date(logEntry.timestamp);
  const timeString = date.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second:'2-digit' });
  const dateString = date.toLocaleDateString();
  
  // Highlight the match in context
  let highlightedContext = escapeHtml(logEntry.context);
  if (logEntry.match) {
    const escapedMatch = escapeHtml(logEntry.match);
    highlightedContext = highlightedContext.replace(
      new RegExp(escapeRegExp(escapedMatch), 'g'), 
      `<span class="match-highlight">${escapedMatch}</span>`
    );
  }

  tr.innerHTML = `
    <td class="timestamp">${dateString} ${timeString}</td>
    <td class="filename">${escapeHtml(logEntry.filename)}</td>
    <td><span class="pattern">${escapeHtml(logEntry.pattern)}</span></td>
    <td class="context">${highlightedContext}</td>
  `;
  
  // Insert at top
  alertsTableBody.insertBefore(tr, alertsTableBody.firstChild);
  
  // Optional: limit rows to prevent memory leak
  if (alertsTableBody.children.length > 101) { // 100 rows + empty state
    alertsTableBody.removeChild(alertsTableBody.lastChild);
  }
}

// Security Helper
function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
}

// Start
init();
