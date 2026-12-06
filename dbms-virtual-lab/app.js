/* =========================================================
   DBMS Virtual Lab — Core Application Logic
   In-browser SQLite WASM (sql.js) + Syntax-Highlighted Editor
   ========================================================= */

(() => {
  'use strict';

  // ---------------------------------------------------------
  // Constants & Sample Data
  // ---------------------------------------------------------
  const THEME_KEY = 'dbms_vlab_theme';

  const SEED_SQL = `
    PRAGMA foreign_keys = ON;

    CREATE TABLE Courses (
      course_id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_code TEXT NOT NULL UNIQUE,
      course_name TEXT NOT NULL,
      credits INTEGER NOT NULL CHECK (credits > 0),
      instructor TEXT NOT NULL
    );

    CREATE TABLE Students (
      student_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      major TEXT NOT NULL,
      gpa REAL CHECK (gpa >= 0.0 AND gpa <= 4.0),
      course_id INTEGER,
      FOREIGN KEY (course_id) REFERENCES Courses(course_id) ON DELETE SET NULL
    );

    INSERT INTO Courses (course_code, course_name, credits, instructor) VALUES
      ('CS301', 'Database Management Systems', 4, 'Dr. Elena Vance'),
      ('CS204', 'Data Structures & Algorithms', 4, 'Prof. Marcus Chen'),
      ('CS315', 'Operating Systems', 3, 'Dr. Aisha Patel'),
      ('AI402', 'Applied Machine Learning', 3, 'Dr. Jonas Weber');

    INSERT INTO Students (name, email, major, gpa, course_id) VALUES
      ('Aarav Sharma', 'aarav.s@univ.edu', 'Computer Science', 3.85, 1),
      ('Maya Lin', 'maya.lin@univ.edu', 'Data Science', 3.92, 4),
      ('Lucas Rivera', 'lucas.r@univ.edu', 'Computer Science', 3.45, 2),
      ('Sophia Kim', 'sophia.k@univ.edu', 'Software Engineering', 3.78, 1),
      ('Noah Bennett', 'noah.b@univ.edu', 'Information Systems', 3.20, 3),
      ('Zara Al-Mansoor', 'zara.m@univ.edu', 'Computer Science', 3.95, 4);
  `;

  const DEFAULT_QUERY = `-- Welcome to DBMS Virtual Lab!
-- Explore the pre-loaded Students and Courses tables or write your own SQL.
SELECT s.student_id, s.name, s.major, c.course_name, s.gpa
FROM Students s
INNER JOIN Courses c ON s.course_id = c.course_id
ORDER BY s.gpa DESC;`;

  const EXAMPLES = {
    select: `-- Select and filter students with GPA >= 3.5
SELECT student_id, name, major, gpa
FROM Students
WHERE gpa >= 3.5
ORDER BY gpa DESC;`,

    create: `-- Create a new Employees table
CREATE TABLE Employees (
  emp_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  department TEXT NOT NULL,
  salary REAL CHECK (salary > 0),
  hired_date TEXT DEFAULT CURRENT_DATE
);`,

    insert: `-- Insert two new student records into Students
INSERT INTO Students (name, major, gpa, course_id)
VALUES
  ('Priya Nair', 'Computer Science', 3.88, 1),
  ('Ethan Brooks', 'Data Science', 3.64, 2);`,

    update: `-- Boost GPA by 0.05 for Computer Science majors (capped at 4.0)
UPDATE Students
SET gpa = MIN(4.0, ROUND(gpa + 0.05, 2))
WHERE major = 'Computer Science';`,

    delete: `-- Delete students with GPA below 3.30
DELETE FROM Students
WHERE gpa < 3.30;`,

    join: `-- Inner Join: List students alongside their enrolled course details
SELECT
  s.student_id,
  s.name AS student_name,
  s.major,
  c.course_code,
  c.course_name,
  c.instructor
FROM Students s
INNER JOIN Courses c ON s.course_id = c.course_id
ORDER BY s.student_id;`,

    aggregate: `-- Aggregate functions: Group students by major
SELECT
  major,
  COUNT(*) AS student_count,
  ROUND(AVG(gpa), 2) AS avg_gpa,
  MAX(gpa) AS highest_gpa,
  MIN(gpa) AS lowest_gpa
FROM Students
GROUP BY major
HAVING COUNT(*) >= 1
ORDER BY avg_gpa DESC;`,

    alter: `-- Alter Table: Add a graduation_year column to Students
ALTER TABLE Students
ADD COLUMN graduation_year INTEGER DEFAULT 2027;`,

    truncate: `-- Truncate Table: Remove all rows from Students
TRUNCATE TABLE Students;`
  };

  // SQL Token Sets for Syntax Highlighting
  const SQL_KEYWORDS = new Set([
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
    'DELETE', 'CREATE', 'TABLE', 'DROP', 'ALTER', 'ADD', 'COLUMN', 'RENAME',
    'TO', 'TRUNCATE', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER',
    'CROSS', 'ON', 'AS', 'AND', 'OR', 'NOT', 'NULL', 'IS', 'IN', 'BETWEEN',
    'LIKE', 'GLOB', 'ORDER', 'BY', 'ASC', 'DESC', 'GROUP', 'HAVING', 'LIMIT',
    'OFFSET', 'DISTINCT', 'ALL', 'UNION', 'INTERSECT', 'EXCEPT', 'EXISTS',
    'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'PRIMARY', 'KEY', 'FOREIGN',
    'REFERENCES', 'UNIQUE', 'CHECK', 'DEFAULT', 'AUTOINCREMENT', 'CONSTRAINT',
    'IF', 'PRAGMA', 'EXPLAIN', 'SHOW', 'TABLES', 'DESCRIBE', 'RETURNING',
    'INDEX', 'VIEW', 'CASCADE', 'RESTRICT', 'BEGIN', 'COMMIT', 'ROLLBACK'
  ]);

  const SQL_FUNCTIONS = new Set([
    'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'ABS', 'LENGTH', 'LOWER',
    'UPPER', 'TRIM', 'LTRIM', 'RTRIM', 'SUBSTR', 'SUBSTRING', 'COALESCE',
    'IFNULL', 'NULLIF', 'TYPEOF', 'CAST', 'DATE', 'TIME', 'DATETIME',
    'CURRENT_DATE', 'CURRENT_TIME', 'CURRENT_TIMESTAMP', 'GROUP_CONCAT', 'TOTAL'
  ]);

  const SQL_TYPES = new Set([
    'INTEGER', 'INT', 'BIGINT', 'SMALLINT', 'TINYINT', 'TEXT', 'VARCHAR',
    'CHAR', 'CHARACTER', 'CLOB', 'REAL', 'FLOAT', 'DOUBLE', 'NUMERIC',
    'DECIMAL', 'BOOLEAN', 'BOOL', 'BLOB', 'DATE', 'DATETIME', 'TIMESTAMP'
  ]);

  // ---------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------
  const el = {
    engineStatus: document.getElementById('engineStatus'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    examplesDropdown: document.getElementById('examplesDropdown'),
    examplesBtn: document.getElementById('examplesBtn'),
    examplesMenu: document.getElementById('examplesMenu'),
    mobileExamplesBtn: document.getElementById('mobileExamplesBtn'),
    shareBtn: document.getElementById('shareBtn'),
    shareBtnLabel: document.getElementById('shareBtnLabel'),
    resetDbBtn: document.getElementById('resetDbBtn'),
    refreshSchemaBtn: document.getElementById('refreshSchemaBtn'),
    schemaList: document.getElementById('schemaList'),
    tableCountBadge: document.getElementById('tableCountBadge'),
    schemaTabCount: document.getElementById('schemaTabCount'),
    outputTabDot: document.getElementById('outputTabDot'),
    workspace: document.querySelector('.workspace'),
    mobileTabs: document.querySelectorAll('.mobile-tab'),
    sqlInput: document.getElementById('sqlInput'),
    codeHighlight: document.getElementById('codeHighlight'),
    codeHighlightInner: document.getElementById('codeHighlightInner'),
    lineNumbers: document.getElementById('lineNumbers'),
    cursorPos: document.getElementById('cursorPos'),
    keywordToolbar: document.getElementById('keywordToolbar'),
    runBtn: document.getElementById('runBtn'),
    clearBtn: document.getElementById('clearBtn'),
    outputBody: document.getElementById('outputBody'),
    execMeta: document.getElementById('execMeta'),
    outputActions: document.getElementById('outputActions'),
    copyCsvBtn: document.getElementById('copyCsvBtn'),
    verticalResizer: document.getElementById('verticalResizer'),
    horizontalResizer: document.getElementById('horizontalResizer'),
    schemaPanel: document.getElementById('schemaPanel'),
    editorPanel: document.getElementById('editorPanel'),
    toast: document.getElementById('toast')
  };

  // ---------------------------------------------------------
  // Application State
  // ---------------------------------------------------------
  let SQL = null;
  let db = null;
  let lastTableResult = null;
  let toastTimer = null;
  const collapsedTables = new Set();

  // ---------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function showToast(message, duration = 2400) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, duration);
  }

  function encodeBase64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeBase64Url(b64) {
    const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const binary = atob(normalized + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    document.body.removeChild(helper);
  }

  function quoteIdent(ident) {
    return '"' + String(ident).replace(/"/g, '""') + '"';
  }

  function stripQuotes(ident) {
    const s = ident.trim();
    if (
      (s.startsWith('"') && s.endsWith('"')) ||
      (s.startsWith('`') && s.endsWith('`')) ||
      (s.startsWith('[') && s.endsWith(']'))
    ) {
      return s.slice(1, -1);
    }
    return s;
  }

  // ---------------------------------------------------------
  // Theme Handling
  // ---------------------------------------------------------
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    const theme = saved || (prefersLight ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_KEY, next);
  }

  // ---------------------------------------------------------
  // SQL Syntax Highlighter & Editor Sync
  // ---------------------------------------------------------
  function highlightSql(code) {
    let out = '';
    let i = 0;
    const len = code.length;

    while (i < len) {
      const ch = code[i];

      // Line comment: --
      if (ch === '-' && code[i + 1] === '-') {
        let end = code.indexOf('\n', i);
        if (end === -1) end = len;
        out += `<span class="tok-comment">${escapeHtml(code.slice(i, end))}</span>`;
        i = end;
        continue;
      }

      // Block comment: /* ... */
      if (ch === '/' && code[i + 1] === '*') {
        let end = code.indexOf('*/', i + 2);
        end = end === -1 ? len : end + 2;
        out += `<span class="tok-comment">${escapeHtml(code.slice(i, end))}</span>`;
        i = end;
        continue;
      }

      // Single-quoted string literal
      if (ch === "'") {
        let j = i + 1;
        while (j < len) {
          if (code[j] === "'" && code[j + 1] === "'") {
            j += 2;
          } else if (code[j] === "'") {
            j++;
            break;
          } else {
            j++;
          }
        }
        out += `<span class="tok-string">${escapeHtml(code.slice(i, j))}</span>`;
        i = j;
        continue;
      }

      // Double-quoted or backtick identifier
      if (ch === '"' || ch === '`') {
        const quote = ch;
        let j = i + 1;
        while (j < len) {
          if (code[j] === quote && code[j + 1] === quote) {
            j += 2;
          } else if (code[j] === quote) {
            j++;
            break;
          } else {
            j++;
          }
        }
        out += escapeHtml(code.slice(i, j));
        i = j;
        continue;
      }

      // Numbers
      if (/[0-9]/.test(ch)) {
        let j = i + 1;
        while (j < len && /[0-9.]/.test(code[j])) j++;
        out += `<span class="tok-number">${escapeHtml(code.slice(i, j))}</span>`;
        i = j;
        continue;
      }

      // Identifiers / Keywords / Functions / Data Types
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i + 1;
        while (j < len && /[a-zA-Z0-9_$]/.test(code[j])) j++;
        const word = code.slice(i, j);
        const upper = word.toUpperCase();

        // Check if followed by '(' for function coloring
        let k = j;
        while (k < len && (code[k] === ' ' || code[k] === '\t')) k++;
        const isCall = code[k] === '(';

        if (SQL_KEYWORDS.has(upper)) {
          out += `<span class="tok-keyword">${escapeHtml(word)}</span>`;
        } else if (SQL_FUNCTIONS.has(upper) && (isCall || upper.startsWith('CURRENT_'))) {
          out += `<span class="tok-function">${escapeHtml(word)}</span>`;
        } else if (SQL_TYPES.has(upper)) {
          out += `<span class="tok-type">${escapeHtml(word)}</span>`;
        } else {
          out += escapeHtml(word);
        }
        i = j;
        continue;
      }

      // Operators
      if ('=<>!+-*/%'.includes(ch)) {
        let j = i + 1;
        if (j < len && '=<>'.includes(code[j])) j++;
        out += `<span class="tok-operator">${escapeHtml(code.slice(i, j))}</span>`;
        i = j;
        continue;
      }

      // Punctuation
      if ('();,.'.includes(ch)) {
        out += `<span class="tok-punct">${escapeHtml(ch)}</span>`;
        i++;
        continue;
      }

      out += escapeHtml(ch);
      i++;
    }

    // Ensure trailing newline renders with full line height in <pre>
    if (code.endsWith('\n') || code.length === 0) {
      out += '\n';
    }
    return out;
  }

  function updateEditorView() {
    const val = el.sqlInput.value;
    el.codeHighlightInner.innerHTML = highlightSql(val);

    const lineCount = val.split('\n').length;
    let nums = '';
    for (let i = 1; i <= lineCount; i++) {
      nums += i + (i < lineCount ? '\n' : '');
    }
    el.lineNumbers.textContent = nums;
    syncEditorScroll();
    updateCursorPos();
  }

  function syncEditorScroll() {
    el.codeHighlight.scrollTop = el.sqlInput.scrollTop;
    el.codeHighlight.scrollLeft = el.sqlInput.scrollLeft;
    el.lineNumbers.scrollTop = el.sqlInput.scrollTop;
  }

  function updateCursorPos() {
    const pos = el.sqlInput.selectionStart || 0;
    const before = el.sqlInput.value.slice(0, pos);
    const lines = before.split('\n');
    const ln = lines.length;
    const col = lines[lines.length - 1].length + 1;
    el.cursorPos.textContent = `Ln ${ln}, Col ${col}`;
  }

  function insertAtCursor(snippet) {
    const ta = el.sqlInput;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const value = ta.value;

    // Add a leading space if immediately after an alphanumeric token and snippet isn't ';'
    let prefix = '';
    if (snippet !== ';' && start > 0 && /[a-zA-Z0-9_)]/.test(value[start - 1])) {
      prefix = ' ';
    }

    const insertion = prefix + snippet;
    ta.value = value.slice(0, start) + insertion + value.slice(end);
    const nextPos = start + insertion.length;
    ta.focus();
    ta.setSelectionRange(nextPos, nextPos);
    updateEditorView();
  }

  // ---------------------------------------------------------
  // SQL Statement Splitter & Preprocessor
  // ---------------------------------------------------------
  function splitSqlStatements(sql) {
    const statements = [];
    let current = '';
    let i = 0;
    const len = sql.length;

    while (i < len) {
      const ch = sql[i];

      // Line comment
      if (ch === '-' && sql[i + 1] === '-') {
        let end = sql.indexOf('\n', i);
        if (end === -1) end = len;
        current += sql.slice(i, end);
        i = end;
        continue;
      }

      // Block comment
      if (ch === '/' && sql[i + 1] === '*') {
        let end = sql.indexOf('*/', i + 2);
        end = end === -1 ? len : end + 2;
        current += sql.slice(i, end);
        i = end;
        continue;
      }

      // Single-quoted string
      if (ch === "'") {
        let j = i + 1;
        while (j < len) {
          if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
          else if (sql[j] === "'") { j++; break; }
          else j++;
        }
        current += sql.slice(i, j);
        i = j;
        continue;
      }

      // Double-quoted / backtick identifier
      if (ch === '"' || ch === '`') {
        const q = ch;
        let j = i + 1;
        while (j < len) {
          if (sql[j] === q && sql[j + 1] === q) j += 2;
          else if (sql[j] === q) { j++; break; }
          else j++;
        }
        current += sql.slice(i, j);
        i = j;
        continue;
      }

      if (ch === ';') {
        const stripped = stripComments(current).trim();
        if (stripped) {
          statements.push(current.trim());
        }
        current = '';
        i++;
        continue;
      }

      current += ch;
      i++;
    }

    const trailing = stripComments(current).trim();
    if (trailing) {
      statements.push(current.trim());
    }
    return statements;
  }

  function stripComments(sql) {
    let out = '';
    let i = 0;
    const len = sql.length;
    while (i < len) {
      const ch = sql[i];
      if (ch === '-' && sql[i + 1] === '-') {
        let end = sql.indexOf('\n', i);
        i = end === -1 ? len : end;
        continue;
      }
      if (ch === '/' && sql[i + 1] === '*') {
        let end = sql.indexOf('*/', i + 2);
        i = end === -1 ? len : end + 2;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        const q = ch;
        let j = i + 1;
        while (j < len) {
          if (sql[j] === q && sql[j + 1] === q) j += 2;
          else if (sql[j] === q) { j++; break; }
          else j++;
        }
        out += sql.slice(i, j);
        i = j;
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  // ---------------------------------------------------------
  // SQLite WASM Engine Setup & Schema Introspection
  // ---------------------------------------------------------
  function setEngineStatus(state, label) {
    el.engineStatus.className = 'engine-badge ' + state;
    el.engineStatus.querySelector('.status-label').textContent = label;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function decodeBase64Bytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async function initDatabaseEngine() {
    try {
      setEngineStatus('', 'Loading Engine…');
      if (typeof initSqlJs !== 'function') {
        throw new Error('sql.js script failed to load.');
      }

      if (window.location.protocol === 'file:') {
        await loadScript('vendor/sql-wasm-binary.js');
        SQL = await initSqlJs({
          wasmBinary: decodeBase64Bytes(window.__SQL_WASM_B64__)
        });
      } else {
        try {
          SQL = await initSqlJs({
            locateFile: (file) => `vendor/${file}`
          });
        } catch (_) {
          await loadScript('vendor/sql-wasm-binary.js');
          SQL = await initSqlJs({
            wasmBinary: decodeBase64Bytes(window.__SQL_WASM_B64__)
          });
        }
      }

      createFreshDatabase();
      setEngineStatus('ready', 'SQLite Ready');
    } catch (err) {
      console.error(err);
      setEngineStatus('error', 'Engine Error');
      renderError(
        `SQL Error: Unable to initialize in-browser SQLite engine (${err.message}).`,
        'Make sure you are running this app over HTTP/HTTPS or with all vendor files intact.'
      );
    }
  }

  function createFreshDatabase() {
    if (db) {
      db.close();
    }
    db = new SQL.Database();
    db.run(SEED_SQL);
    refreshSchema();
  }

  function getTableRowCount(tableName) {
    const stmt = db.prepare(`SELECT COUNT(*) FROM ${quoteIdent(tableName)}`);
    try {
      stmt.step();
      return stmt.get()[0];
    } finally {
      stmt.free();
    }
  }

  function getForeignKeys(tableName) {
    const fks = new Set();
    const stmt = db.prepare(`PRAGMA foreign_key_list(${quoteIdent(tableName)})`);
    try {
      while (stmt.step()) {
        const row = stmt.getAsObject();
        if (row.from) fks.add(row.from);
      }
    } finally {
      stmt.free();
    }
    return fks;
  }

  function refreshSchema() {
    if (!db) return;
    const tables = [];
    const tblStmt = db.prepare(`
      SELECT name FROM sqlite_master
      WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
      ORDER BY name COLLATE NOCASE
    `);
    try {
      while (tblStmt.step()) {
        tables.push(tblStmt.get()[0]);
      }
    } finally {
      tblStmt.free();
    }

    el.tableCountBadge.textContent = String(tables.length);
    el.schemaTabCount.textContent = String(tables.length);

    if (tables.length === 0) {
      el.schemaList.innerHTML = `
        <div class="empty-state" style="padding: 24px 10px;">
          <p style="font-size: 12.5px;">No tables found in database.<br>Run a <code>CREATE TABLE</code> query or click <strong>Reset Database</strong>.</p>
        </div>
      `;
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const tableName of tables) {
      const card = document.createElement('div');
      card.className = 'table-card' + (collapsedTables.has(tableName) ? ' collapsed' : '');

      const rowCount = getTableRowCount(tableName);
      const fkSet = getForeignKeys(tableName);

      const cols = [];
      const colStmt = db.prepare(`PRAGMA table_info(${quoteIdent(tableName)})`);
      try {
        while (colStmt.step()) {
          cols.push(colStmt.getAsObject());
        }
      } finally {
        colStmt.free();
      }

      const header = document.createElement('div');
      header.className = 'table-card-header';
      header.innerHTML = `
        <div class="table-name-wrap">
          <svg class="table-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
          <span class="table-name" title="${escapeHtml(tableName)}">${escapeHtml(tableName)}</span>
        </div>
        <div class="table-meta-actions">
          <span class="row-count-badge">${rowCount} ${rowCount === 1 ? 'row' : 'rows'}</span>
          <button type="button" class="preview-table-btn" title="Select all from ${escapeHtml(tableName)}" aria-label="Preview ${escapeHtml(tableName)}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3"></polygon>
            </svg>
          </button>
        </div>
      `;

      header.addEventListener('click', (e) => {
        if (e.target.closest('.preview-table-btn')) return;
        if (collapsedTables.has(tableName)) {
          collapsedTables.delete(tableName);
          card.classList.remove('collapsed');
        } else {
          collapsedTables.add(tableName);
          card.classList.add('collapsed');
        }
      });

      header.querySelector('.preview-table-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        el.sqlInput.value = `SELECT * FROM ${tableName};`;
        updateEditorView();
        executeEditorQuery();
      });

      const colsWrap = document.createElement('div');
      colsWrap.className = 'table-columns';

      for (const col of cols) {
        const colRow = document.createElement('div');
        colRow.className = 'col-row';
        const isPk = Number(col.pk) > 0;
        const isFk = fkSet.has(col.name);
        const typeLabel = col.type ? col.type.toUpperCase() : 'ANY';

        colRow.innerHTML = `
          <div class="col-name-wrap">
            <span class="col-name">${escapeHtml(col.name)}</span>
            <span class="col-badges">
              ${isPk ? '<span class="key-badge key-pk" title="Primary Key">PK</span>' : ''}
              ${isFk ? '<span class="key-badge key-fk" title="Foreign Key">FK</span>' : ''}
            </span>
          </div>
          <span class="col-type">${escapeHtml(typeLabel)}</span>
        `;
        colsWrap.appendChild(colRow);
      }

      card.appendChild(header);
      card.appendChild(colsWrap);
      fragment.appendChild(card);
    }

    el.schemaList.innerHTML = '';
    el.schemaList.appendChild(fragment);
  }

  // ---------------------------------------------------------
  // Query Execution Engine
  // ---------------------------------------------------------
  function executeSingleStatement(rawStmt) {
    const clean = stripComments(rawStmt).trim();

    // 1. Handle TRUNCATE [TABLE] <table_name> (SQLite alias)
    const truncateMatch = clean.match(
      /^TRUNCATE\s+(?:TABLE\s+)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_]*)\s*$/i
    );
    if (truncateMatch) {
      const tableName = stripQuotes(truncateMatch[1]);
      db.run(`DELETE FROM ${quoteIdent(tableName)};`);
      const removed = db.getRowsModified();
      // Reset AUTOINCREMENT sequence if sqlite_sequence exists
      try {
        const seqCheck = db.prepare(
          `SELECT 1 FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'`
        );
        const hasSeq = seqCheck.step();
        seqCheck.free();
        if (hasSeq) {
          const resetSeq = db.prepare(`DELETE FROM sqlite_sequence WHERE name = ?`);
          resetSeq.run([tableName]);
          resetSeq.free();
        }
      } catch (_) {
        // Ignore if sqlite_sequence not present
      }
      return {
        kind: 'banner',
        message: `Query executed successfully. Table '${tableName}' truncated (${removed} ${removed === 1 ? 'row' : 'rows'} removed).`
      };
    }

    // 2. Handle SHOW TABLES (MySQL convenience alias)
    if (/^SHOW\s+TABLES\s*$/i.test(clean)) {
      return runPreparedQuery(
        `SELECT name AS table_name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name;`
      );
    }

    // 3. Handle DESCRIBE / DESC <table> (MySQL/Oracle convenience alias)
    const descMatch = clean.match(
      /^(?:DESCRIBE|DESC)\s+(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_]*)\s*$/i
    );
    if (descMatch) {
      const tableName = stripQuotes(descMatch[1]);
      const existsStmt = db.prepare(
        `SELECT 1 FROM sqlite_master WHERE type = 'table' AND LOWER(name) = LOWER(?)`
      );
      existsStmt.bind([tableName]);
      const exists = existsStmt.step();
      existsStmt.free();
      if (!exists) {
        throw new Error(`no such table: ${tableName}`);
      }
      return runPreparedQuery(`PRAGMA table_info(${quoteIdent(tableName)});`);
    }

    // 4. Standard SQLite execution via prepare() so 0-row SELECTs still return columns
    return runPreparedQuery(rawStmt, clean);
  }

  function runPreparedQuery(sqlText, cleanHint) {
    const clean = cleanHint || stripComments(sqlText).trim();
    const stmt = db.prepare(sqlText);
    try {
      const columns = stmt.getColumnNames();
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.get());
      }

      if (columns && columns.length > 0) {
        return {
          kind: 'table',
          columns,
          rows
        };
      }

      // Statement did not return a result set (DDL / DML)
      const affected = db.getRowsModified();
      return {
        kind: 'banner',
        message: buildSuccessBannerMessage(clean, affected)
      };
    } finally {
      stmt.free();
    }
  }

  function buildSuccessBannerMessage(cleanSql, affected) {
    let match;

    match = cleanSql.match(
      /^CREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_]*)/i
    );
    if (match) {
      return `Query executed successfully. Table '${stripQuotes(match[1])}' created.`;
    }

    match = cleanSql.match(
      /^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_]*)/i
    );
    if (match) {
      return `Query executed successfully. Table '${stripQuotes(match[1])}' dropped.`;
    }

    match = cleanSql.match(
      /^ALTER\s+TABLE\s+(`[^`]+`|"[^"]+"|\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_]*)/i
    );
    if (match) {
      return `Query executed successfully. Table '${stripQuotes(match[1])}' altered.`;
    }

    if (/^(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(cleanSql)) {
      return `Query executed successfully. ${affected} ${affected === 1 ? 'row' : 'rows'} affected.`;
    }

    return 'Query executed successfully.';
  }

  function executeEditorQuery() {
    if (!db) {
      showToast('SQL engine is still loading…');
      return;
    }

    const rawSql = el.sqlInput.value;
    const statements = splitSqlStatements(rawSql);

    if (statements.length === 0) {
      renderError('SQL Error: Editor is empty. Please enter a valid SQL query.');
      switchMobileTab('output', true);
      return;
    }

    const startTime = performance.now();
    const outcomes = [];

    try {
      for (const stmt of statements) {
        outcomes.push(executeSingleStatement(stmt));
      }
      const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));
      refreshSchema();
      renderOutcomes(outcomes, elapsedMs);
      switchMobileTab('output', false);
    } catch (err) {
      refreshSchema();
      const rawMsg = err && err.message ? err.message : String(err);
      const formatted = /^SQL Error:/i.test(rawMsg) ? rawMsg : `SQL Error: ${rawMsg}`;
      renderError(formatted, getErrorHint(rawMsg));
      switchMobileTab('output', true);
    }
  }

  function getErrorHint(msg) {
    const m = msg.toLowerCase();
    if (m.includes('no such table')) {
      return 'Check the Tables & Schema panel for exact table names, or click Reset Database to restore defaults.';
    }
    if (m.includes('no such column')) {
      return 'Expand the table in Tables & Schema to verify its column names.';
    }
    if (m.includes('unique constraint failed')) {
      return 'A row with this unique/primary key value already exists.';
    }
    if (m.includes('foreign key constraint failed')) {
      return 'The referenced parent key does not exist in the related table (or child rows still reference this record).';
    }
    if (m.includes('check constraint failed')) {
      return 'One of the inserted/updated values violates a CHECK rule on the table.';
    }
    if (m.includes('not null constraint failed')) {
      return 'A required NOT NULL column was left empty or assigned NULL.';
    }
    if (m.includes('syntax error')) {
      return 'Review SQL keyword spelling, commas, parentheses, and single quotes around string values.';
    }
    return '';
  }

  // ---------------------------------------------------------
  // Output Rendering
  // ---------------------------------------------------------
  function renderOutcomes(outcomes, elapsedMs) {
    el.outputBody.innerHTML = '';
    lastTableResult = null;

    let latestTableCount = 0;
    let totalRowsAcrossTables = 0;
    let tableCount = 0;

    outcomes.forEach((item, idx) => {
      if (item.kind === 'banner') {
        const banner = document.createElement('div');
        banner.className = 'banner banner-success';
        banner.innerHTML = `
          <svg class="banner-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22 4 12 14.01 9 11.01"></polyline>
          </svg>
          <div class="banner-content">
            <div class="banner-title">Success</div>
            <div class="banner-detail">${escapeHtml(item.message)}</div>
          </div>
        `;
        el.outputBody.appendChild(banner);
      } else if (item.kind === 'table') {
        tableCount++;
        latestTableCount = item.rows.length;
        totalRowsAcrossTables += item.rows.length;
        lastTableResult = item;

        const block = document.createElement('div');
        block.className = 'result-block';

        const rowLabel = `${item.rows.length} ${item.rows.length === 1 ? 'row' : 'rows'} returned`;
        const meta = document.createElement('div');
        meta.className = 'result-block-meta';
        meta.innerHTML = `
          <span>${outcomes.length > 1 ? `Result #${idx + 1} &middot; ` : ''}<strong>${rowLabel}</strong> in ${elapsedMs}ms</span>
          <span>${item.columns.length} ${item.columns.length === 1 ? 'column' : 'columns'}</span>
        `;
        block.appendChild(meta);

        const scrollWrap = document.createElement('div');
        scrollWrap.className = 'table-scroll';

        const table = document.createElement('table');
        table.className = 'result-table';

        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        for (const col of item.columns) {
          const th = document.createElement('th');
          th.textContent = col;
          headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        if (item.rows.length === 0) {
          const emptyRow = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = item.columns.length;
          td.style.color = 'var(--text-muted)';
          td.style.fontStyle = 'italic';
          td.textContent = 'Query returned 0 rows.';
          emptyRow.appendChild(td);
          tbody.appendChild(emptyRow);
        } else {
          for (const row of item.rows) {
            const tr = document.createElement('tr');
            for (const cell of row) {
              const td = document.createElement('td');
              if (cell === null || cell === undefined) {
                td.innerHTML = '<span class="cell-null">NULL</span>';
              } else if (typeof cell === 'number') {
                td.className = 'cell-num';
                td.textContent = String(cell);
              } else {
                td.textContent = String(cell);
                td.title = String(cell);
              }
              tr.appendChild(td);
            }
            tbody.appendChild(tr);
          }
        }

        table.appendChild(tbody);
        scrollWrap.appendChild(table);
        block.appendChild(scrollWrap);
        el.outputBody.appendChild(block);
      }
    });

    el.execMeta.classList.remove('is-error');
    if (tableCount === 1) {
      el.execMeta.textContent = `${latestTableCount} ${latestTableCount === 1 ? 'row' : 'rows'} returned in ${elapsedMs}ms`;
    } else if (tableCount > 1) {
      el.execMeta.textContent = `${totalRowsAcrossTables} rows across ${tableCount} tables in ${elapsedMs}ms`;
    } else {
      el.execMeta.textContent = `Executed in ${elapsedMs}ms`;
    }

    el.outputActions.hidden = !lastTableResult;
  }

  function renderError(errorText, hintText = '') {
    lastTableResult = null;
    el.outputActions.hidden = true;
    el.execMeta.textContent = 'Execution failed';
    el.execMeta.classList.add('is-error');

    el.outputBody.innerHTML = `
      <div class="banner banner-error" role="alert">
        <svg class="banner-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <div class="banner-content">
          <div class="banner-title">Query Failed</div>
          <div class="banner-detail">${escapeHtml(errorText)}</div>
          ${hintText ? `<div class="error-hint">Tip: ${escapeHtml(hintText)}</div>` : ''}
        </div>
      </div>
    `;
  }

  // ---------------------------------------------------------
  // Shareable URL Encoding / Loading
  // ---------------------------------------------------------
  function loadQueryFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get('q');
    const plain = params.get('sql');

    if (encoded) {
      try {
        return decodeBase64Url(encoded);
      } catch (err) {
        console.warn('Invalid shared query encoding:', err);
      }
    }
    if (plain) {
      return plain;
    }
    return null;
  }

  async function shareCurrentQuery() {
    const sql = el.sqlInput.value;
    if (!sql.trim()) {
      showToast('Write a SQL query before sharing.');
      return;
    }
    const encoded = encodeBase64Url(sql);
    const url = new URL(window.location.href);
    url.searchParams.delete('sql');
    url.searchParams.set('q', encoded);

    window.history.replaceState(null, '', url.toString());

    try {
      await copyToClipboard(url.toString());
      el.shareBtnLabel.textContent = 'Copied!';
      showToast('Shareable query link copied to clipboard!');
      setTimeout(() => {
        el.shareBtnLabel.textContent = 'Share Query';
      }, 2000);
    } catch (_) {
      showToast('URL updated — copy the link from your address bar.');
    }
  }

  // ---------------------------------------------------------
  // Mobile Tabs & Dropdowns
  // ---------------------------------------------------------
  function switchMobileTab(tabName, isError = false) {
    el.workspace.setAttribute('data-active-tab', tabName);
    el.mobileTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    if (tabName === 'output') {
      el.outputTabDot.hidden = true;
    } else if (tabName === 'editor') {
      // Keep dot state untouched
    }

    if (tabName === 'output' && window.innerWidth < 900) {
      el.outputTabDot.hidden = true;
    } else if (window.innerWidth < 900 && tabName !== 'output') {
      el.outputTabDot.hidden = false;
      el.outputTabDot.classList.toggle('is-error', isError);
    }
  }

  function closeExamplesMenu() {
    el.examplesDropdown.classList.remove('open');
    el.examplesBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleExamplesMenu() {
    const isOpen = el.examplesDropdown.classList.toggle('open');
    el.examplesBtn.setAttribute('aria-expanded', String(isOpen));
  }

  // ---------------------------------------------------------
  // Desktop Split-Pane Resizers
  // ---------------------------------------------------------
  function setupResizers() {
    // Vertical resizer (Sidebar width)
    let draggingV = false;
    el.verticalResizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      draggingV = true;
      el.verticalResizer.classList.add('dragging');
      document.body.style.cursor = 'col-resize';
    });

    // Horizontal resizer (Editor vs Output height)
    let draggingH = false;
    el.horizontalResizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      draggingH = true;
      el.horizontalResizer.classList.add('dragging');
      document.body.style.cursor = 'row-resize';
    });

    window.addEventListener('mousemove', (e) => {
      if (draggingV) {
        const rect = el.workspace.getBoundingClientRect();
        const newWidth = Math.min(460, Math.max(210, e.clientX - rect.left));
        el.schemaPanel.style.width = `${newWidth}px`;
      }
      if (draggingH) {
        const colRect = el.editorPanel.parentElement.getBoundingClientRect();
        const minH = 160;
        const maxH = colRect.height - 150;
        const newH = Math.min(maxH, Math.max(minH, e.clientY - colRect.top));
        el.editorPanel.style.height = `${newH}px`;
      }
    });

    window.addEventListener('mouseup', () => {
      if (draggingV || draggingH) {
        draggingV = false;
        draggingH = false;
        el.verticalResizer.classList.remove('dragging');
        el.horizontalResizer.classList.remove('dragging');
        document.body.style.cursor = '';
      }
    });
  }

  // ---------------------------------------------------------
  // Event Wiring
  // ---------------------------------------------------------
  function bindEvents() {
    el.themeToggleBtn.addEventListener('click', toggleTheme);

    // Editor input & scroll sync
    el.sqlInput.addEventListener('input', updateEditorView);
    el.sqlInput.addEventListener('scroll', syncEditorScroll);
    el.sqlInput.addEventListener('click', updateCursorPos);
    el.sqlInput.addEventListener('keyup', updateCursorPos);

    // Tab indentation & Ctrl/Cmd+Enter execution
    el.sqlInput.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        executeEditorQuery();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = el.sqlInput.selectionStart;
        const end = el.sqlInput.selectionEnd;
        const val = el.sqlInput.value;
        el.sqlInput.value = val.slice(0, start) + '  ' + val.slice(end);
        el.sqlInput.setSelectionRange(start + 2, start + 2);
        updateEditorView();
      }
    });

    // Quick-insert keyword toolbar
    el.keywordToolbar.addEventListener('click', (e) => {
      const chip = e.target.closest('.kw-chip');
      if (!chip) return;
      insertAtCursor(chip.dataset.insert);
    });

    // Run & Clear
    el.runBtn.addEventListener('click', executeEditorQuery);
    el.clearBtn.addEventListener('click', () => {
      el.sqlInput.value = '';
      el.sqlInput.focus();
      updateEditorView();
    });

    // Quick Examples dropdown
    el.examplesBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleExamplesMenu();
    });

    el.mobileExamplesBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleExamplesMenu();
    });

    el.examplesMenu.addEventListener('click', (e) => {
      const item = e.target.closest('.dropdown-item');
      if (!item) return;
      const key = item.dataset.example;
      if (EXAMPLES[key]) {
        el.sqlInput.value = EXAMPLES[key];
        updateEditorView();
        closeExamplesMenu();
        switchMobileTab('editor');
        el.sqlInput.focus();
        showToast(`Loaded "${item.textContent.trim().replace(/\s+/g, ' ')}" template`);
      }
    });

    document.addEventListener('click', (e) => {
      if (!el.examplesDropdown.contains(e.target) && e.target !== el.mobileExamplesBtn) {
        closeExamplesMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeExamplesMenu();
    });

    // Share Query
    el.shareBtn.addEventListener('click', shareCurrentQuery);

    // Reset Database
    el.resetDbBtn.addEventListener('click', () => {
      if (!SQL) return;
      createFreshDatabase();
      el.outputActions.hidden = true;
      lastTableResult = null;
      el.execMeta.textContent = 'Database reset';
      el.execMeta.classList.remove('is-error');
      el.outputBody.innerHTML = `
        <div class="banner banner-success">
          <svg class="banner-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22 4 12 14.01 9 11.01"></polyline>
          </svg>
          <div class="banner-content">
            <div class="banner-title">Database Reset</div>
            <div class="banner-detail">Sample tables 'Students' and 'Courses' have been restored to their initial state.</div>
          </div>
        </div>
      `;
      showToast('Database reset to default sample tables');
    });

    el.refreshSchemaBtn.addEventListener('click', () => {
      refreshSchema();
      showToast('Schema refreshed');
    });

    // Copy CSV
    el.copyCsvBtn.addEventListener('click', async () => {
      if (!lastTableResult) return;
      const escapeCsv = (val) => {
        if (val === null || val === undefined) return '';
        const s = String(val);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [
        lastTableResult.columns.map(escapeCsv).join(','),
        ...lastTableResult.rows.map((r) => r.map(escapeCsv).join(','))
      ];
      await copyToClipboard(lines.join('\n'));
      showToast('Result table copied as CSV');
    });

    // Mobile tabs
    el.mobileTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        switchMobileTab(tab.dataset.tab);
      });
    });

    setupResizers();
  }

  // ---------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------
  function init() {
    initTheme();
    bindEvents();

    const sharedQuery = loadQueryFromUrl();
    el.sqlInput.value = sharedQuery !== null ? sharedQuery : DEFAULT_QUERY;
    updateEditorView();

    if (sharedQuery !== null) {
      showToast('Loaded shared SQL query from link');
    }

    initDatabaseEngine();
  }

  init();
})();
