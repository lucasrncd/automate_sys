const express = require('express');
const cors = require('cors');
const chokidar = require('chokidar');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve frontend

// Application State
let config = {
  folderPath: '',
  regexPatterns: ['\\[ERROR\\]', '404'] // default patterns
};
let compiledRegexes = []; // Cached compiled patterns — only rebuilt on config change
let watcher = null;
let isWatching = false;
let clients = [];
let filePositions = {}; // Keep track of bytes read for each file

// Rebuild regex cache from current config.regexPatterns
function recompilePatterns() {
  compiledRegexes = config.regexPatterns
    .map(p => p.trim())
    .filter(p => p.length > 0)
    .map(p => {
      try { return new RegExp(p); }
      catch (e) { console.warn(`Invalid regex skipped: "${p}" —`, e.message); return null; }
    })
    .filter(Boolean);
  console.log(`[Regex] Compiled ${compiledRegexes.length} pattern(s):`, compiledRegexes.map(r => r.source));
}
recompilePatterns(); // compile defaults at startup

// Ensure reports directory exists
const reportsDir = path.join(__dirname, 'reports');
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir);
}
const csvFilePath = path.join(reportsDir, 'Clean_Report.csv');

function initCsv() {
  if (!fs.existsSync(csvFilePath)) {
    const headers = 'Timestamp,File,Pattern,Match,Context\n';
    fs.writeFileSync(csvFilePath, headers);
  }
}
initCsv();

function appendToCsv(logEntry) {
  const row = [
    logEntry.timestamp,
    logEntry.filename,
    `"${logEntry.pattern.replace(/"/g, '""')}"`,
    `"${logEntry.match.replace(/"/g, '""')}"`,
    `"${logEntry.context.replace(/"/g, '""')}"`
  ].join(',') + '\n';
  
  fs.appendFileSync(csvFilePath, row);
}

// Helper: Broadcast to SSE clients
function broadcast(event, data) {
  console.log(`[SSE] Broadcasting '${event}' to ${clients.length} client(s)`);
  clients.forEach(client => {
    client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  });
}

// Helper: Process newly appended lines
function processFile(filePath) {
  try {
    const stats = fs.statSync(filePath);
    const currentSize = stats.size;
    let lastPos = filePositions[filePath] || 0;

    if (currentSize > lastPos) {
      // File has grown
      const lengthToRead = currentSize - lastPos;
      const buffer = Buffer.alloc(lengthToRead);
      const fd = fs.openSync(filePath, 'r');
      
      fs.readSync(fd, buffer, 0, lengthToRead, lastPos);
      fs.closeSync(fd);
      
      filePositions[filePath] = currentSize;
      
      const newContent = buffer.toString('utf-8');
      const lines = newContent.split(/\r?\n/);
      
      if (compiledRegexes.length === 0) return; // Use cached compiled patterns

      lines.forEach(line => {
        if (!line.trim()) return;

        compiledRegexes.forEach(regex => {
          const match = line.match(regex);
          if (match) {
            console.log(`[Watcher] MATCH FOUND for ${regex.source} in line: ${line}`);
            const now = new Date();
            const pad = n => String(n).padStart(2, '0');
            const ms = String(now.getMilliseconds()).padStart(3, '0');
            const tz = -now.getTimezoneOffset();
            const tzSign = tz >= 0 ? '+' : '-';
            const tzH = pad(Math.floor(Math.abs(tz) / 60));
            const tzM = pad(Math.abs(tz) % 60);
            const timestamp = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${ms}${tzSign}${tzH}:${tzM}`;
            const filename = path.basename(filePath);
            const matchValue = match[0]; // Or capture groups
            
            const logEntry = {
              timestamp,
              filename,
              pattern: regex.source,
              match: matchValue,
              context: line
            };
            
            // Broadcast alert
            broadcast('alert', logEntry);
            
            // Append to CSV
            appendToCsv(logEntry);
          }
        });
      });
      console.log(`[Watcher] Processed ${lines.length} lines from ${filePath}. Match count is up to date.`);
    } else if (currentSize < lastPos) {
      console.log(`[Watcher] File truncated: ${filePath}`);
      // File was truncated
      filePositions[filePath] = currentSize;
    }
  } catch (error) {
    console.error(`Error processing file ${filePath}:`, error);
  }
}

// --- API Endpoints ---

app.get('/api/config', (req, res) => {
  res.json({ ...config, isWatching });
});

app.post('/api/config', (req, res) => {
  const { folderPath, regexPatterns } = req.body;
  if (folderPath !== undefined) config.folderPath = folderPath;
  if (regexPatterns !== undefined) {
    config.regexPatterns = regexPatterns;
    recompilePatterns(); // Recompile only when patterns actually change
  }
  res.json({ success: true, config });
});

app.post('/api/watcher/start', (req, res) => {
  if (isWatching) {
    return res.json({ success: false, message: 'Watcher is already running' });
  }

  if (!config.folderPath || !fs.existsSync(config.folderPath)) {
    return res.status(400).json({ success: false, message: 'Invalid or non-existent folder path' });
  }

  isWatching = true;
  broadcast('status', { isWatching });

  // Reset positions — start from 0 so ALL existing content is read immediately
  filePositions = {};

  // Recursively collect all files in the directory
  function collectFiles(dir) {
    const results = [];
    if (!fs.existsSync(dir)) return results;
    for (const file of fs.readdirSync(dir)) {
      const fullPath = path.join(dir, file);
      if (fs.statSync(fullPath).isDirectory()) {
        results.push(...collectFiles(fullPath));
      } else {
        results.push(fullPath);
      }
    }
    return results;
  }

  // Immediately scan and process ALL existing files from the beginning
  const existingFiles = collectFiles(config.folderPath);
  console.log(`[Watcher] Found ${existingFiles.length} existing file(s). Processing now...`);
  existingFiles.forEach(filePath => {
    filePositions[filePath] = 0; // Read from the very start
    processFile(filePath);
  });

  // Now start chokidar to catch future changes
  watcher = chokidar.watch(config.folderPath, {
    ignored: /(^|[\/\\])\../, // ignore dotfiles
    persistent: true,
    ignoreInitial: true, // Existing files already handled above
    usePolling: false
  });

  watcher
    .on('add', filePath => {
      console.log(`[Watcher] New file detected: ${filePath}`);
      filePositions[filePath] = 0;
      processFile(filePath);
    })
    .on('change', filePath => {
      console.log(`[Watcher] File changed: ${filePath}`);
      processFile(filePath);
    })
    .on('error', error => {
      console.error(`Watcher error: ${error}`);
      isWatching = false;
      broadcast('status', { isWatching });
    });

  res.json({ success: true, message: 'Watcher started' });
});

app.post('/api/watcher/stop', (req, res) => {
  if (!isWatching) {
    return res.json({ success: false, message: 'Watcher is not running' });
  }

  if (watcher) {
    watcher.close().then(() => {
      isWatching = false;
      broadcast('status', { isWatching });
      res.json({ success: true, message: 'Watcher stopped' });
    });
  } else {
    isWatching = false;
    broadcast('status', { isWatching });
    res.json({ success: true, message: 'Watcher stopped' });
  }
});

app.post('/api/reset', async (req, res) => {
  try {
    if (fs.existsSync(csvFilePath)) {
      fs.unlinkSync(csvFilePath);
    }
    initCsv(); // Re-initialize with headers
    
    // If not watching, clear positions so the next start is a clean re-scan
    // If watching, we keep current positions to avoid re-reading old lines into the new CSV
    if (!isWatching) {
      filePositions = {};
    }
    
    res.json({ success: true, message: 'System reset completely.' });
  } catch (e) {
    console.error('Reset error:', e);
    res.status(500).json({ success: false, message: 'Failed to reset system.' });
  }
});

// SSE Endpoint for real-time alerts
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders(); // flush the headers to establish SSE

  // Send current status immediately
  res.write(`event: status\ndata: ${JSON.stringify({ isWatching })}\n\n`);

  const client = { id: Date.now(), res };
  clients.push(client);

  req.on('close', () => {
    clients = clients.filter(c => c.id !== client.id);
  });
});

app.get('/api/choose-folder', (req, res) => {
  // Write the PowerShell script to a temp file to avoid all shell quoting nightmares.
  // Must run with -STA so Windows Forms dialogs work correctly.
  const tmpScript = path.join(require('os').tmpdir(), '_logmon_folder_pick.ps1');
  const psContent = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

# Create a hidden topmost owner form so dialog appears above the browser
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.StartPosition = 'CenterScreen'
$owner.Size = New-Object System.Drawing.Size(0, 0)
$owner.Show()
$owner.Hide()

$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = 'Select a Log Directory'
$dialog.ShowNewFolderButton = $false
$dialog.RootFolder = [System.Environment+SpecialFolder]::MyComputer

$result = $dialog.ShowDialog($owner)
$owner.Dispose()

if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
    Write-Output $dialog.SelectedPath
}
`;

  try {
    fs.writeFileSync(tmpScript, psContent, 'utf8');
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Failed to write temp script.' });
  }

  exec(`powershell -STA -NoProfile -ExecutionPolicy Bypass -File "${tmpScript}"`, { timeout: 60000 }, (error, stdout, stderr) => {
    // Clean up temp file
    try { fs.unlinkSync(tmpScript); } catch (_) {}

    if (error && error.killed) {
      return res.json({ success: false, message: 'No folder selected.' });
    }
    if (error) {
      console.error('Folder picker error:', stderr || error.message);
      return res.status(500).json({ success: false, message: 'Could not open folder picker.' });
    }

    const selectedPath = stdout.trim();
    if (selectedPath) {
      res.json({ success: true, folderPath: selectedPath });
    } else {
      res.json({ success: false, message: 'No folder selected.' });
    }
  });
});

app.get('/api/report/download', (req, res) => {
  if (fs.existsSync(csvFilePath)) {
    res.download(csvFilePath, 'Clean_Report.csv');
  } else {
    res.status(404).send('Report not found');
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
