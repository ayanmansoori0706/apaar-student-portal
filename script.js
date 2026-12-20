const DB_KEY = "apaar_aicte_db_v1";

// Initial Pre-Loaded Demo Database
function getDefaultDB() {
  return {
    blockedDuplicates: 1,
    colleges: [
      { id: "AICTE-101", name: "Jaipur Institute of Technology", state: "Rajasthan", approvedIntake: 5 },
      { id: "AICTE-102", name: "National College of Computing", state: "Delhi", approvedIntake: 4 },
      { id: "AICTE-103", name: "Pune Technical University", state: "Maharashtra", approvedIntake: 6 }
    ],
    students: [
      {
        apaarId: "123456789012",
        name: "Aarav Sharma",
        dob: "2006-05-14",
        course: "BCA (AI & ML)",
        year: 2026,
        collegeId: "AICTE-101",
        status: "Verified",
        publicConsent: true
      },
      {
        apaarId: "234567890123",
        name: "Ananya Singh",
        dob: "2005-11-22",
        course: "B.Tech CSE",
        year: 2025,
        collegeId: "AICTE-101",
        status: "Verified",
        publicConsent: true
      },
      {
        apaarId: "345678901234",
        name: "Priya Verma",
        dob: "2006-08-03",
        course: "MCA",
        year: 2026,
        collegeId: "AICTE-102",
        status: "Verified",
        publicConsent: false
      },
      {
        apaarId: "456789012345",
        name: "Kabir Mehta",
        dob: "2005-02-19",
        course: "MBA",
        year: 2026,
        collegeId: "AICTE-103",
        status: "Pending",
        publicConsent: true
      }
    ],
    consentRequests: [
      {
        id: "REQ-1001",
        apaarId: "345678901234",
        requester: "TCS Background Verification",
        status: "Pending",
        timestamp: "2026-12-20 10:15 AM"
      }
    ],
    auditLogs: [
      {
        timestamp: "2026-12-20 09:30 AM",
        actor: "System Guard",
        action: "DUPLICATE_BLOCKED",
        details: "Blocked duplicate admission attempt for APAAR ID 123456789012 at AICTE-102"
      },
      {
        timestamp: "2026-12-20 09:00 AM",
        actor: "AICTE Admin",
        action: "SYSTEM_INIT",
        details: "Central APAAR Registry initialized with 3 approved institutions"
      }
    ]
  };
}

let db = loadDB();
let activeStudentApaar = null;
let lastVerifyState = { apaarId: "", verifier: "" };

function loadDB() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) {
    const initial = getDefaultDB();
    localStorage.setItem(DB_KEY, JSON.stringify(initial));
    return initial;
  }
  return JSON.parse(raw);
}

function saveDB() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function addAuditLog(actor, action, details) {
  const now = new Date().toLocaleString("en-IN", {
    year: "numeric", month: "short", day: "2-digit",
    hour: "2-digit", minute: "2-digit"
  });
  db.auditLogs.unshift({ timestamp: now, actor, action, details });
  saveDB();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCollegeName(collegeId) {
  const col = db.colleges.find(c => c.id === collegeId);
  return col ? col.name : collegeId;
}

function getActiveCountForCollege(collegeId) {
  return db.students.filter(s => s.collegeId === collegeId && s.status !== "Rejected").length;
}

// ==================== CORE VALIDATION & REGISTRATION ====================
function registerStudentRecord({ apaarId, name, dob, course, year, collegeId }, actorLabel) {
  const cleanId = String(apaarId).trim();

  // Rule 1: 12-Digit Format Check
  if (!/^\d{12}$/.test(cleanId)) {
    return { ok: false, reason: `Invalid APAAR ID (${cleanId}). Must be exactly 12 digits.` };
  }

  // Rule 2: Duplicate APAAR ID Check across ALL colleges
  const existing = db.students.find(s => s.apaarId === cleanId);
  if (existing) {
    db.blockedDuplicates += 1;
    addAuditLog(
      actorLabel,
      "DUPLICATE_BLOCKED",
      `Duplicate APAAR ID ${cleanId} already registered at ${getCollegeName(existing.collegeId)}`
    );
    return {
      ok: false,
      reason: `DUPLICATE BLOCKED: APAAR ID ${cleanId} is already enrolled in ${getCollegeName(existing.collegeId)}.`
    };
  }

  // Rule 3: AICTE Sanctioned Intake Check
  const college = db.colleges.find(c => c.id === collegeId);
  if (!college) {
    return { ok: false, reason: "Selected college not found." };
  }
  const currentCount = getActiveCountForCollege(collegeId);
  if (currentCount >= college.approvedIntake) {
    addAuditLog(
      actorLabel,
      "INTAKE_EXCEEDED",
      `Admission blocked for ${cleanId}: ${college.name} reached approved intake (${college.approvedIntake})`
    );
    return {
      ok: false,
      reason: `SEAT LIMIT FULL: ${college.name} has reached its AICTE approved intake of ${college.approvedIntake} seats.`
    };
  }

  // All checks passed -> Add student
  db.students.unshift({
    apaarId: cleanId,
    name: name.trim(),
    dob: dob.trim(),
    course: course.trim(),
    year: Number(year) || 2026,
    collegeId,
    status: "Pending",
    publicConsent: true
  });

  addAuditLog(actorLabel, "STUDENT_REGISTERED", `Registered ${name.trim()} (${cleanId}) at ${college.name}`);
  saveDB();
  return { ok: true, reason: `Success! ${name.trim()} (${cleanId}) registered and sent for AICTE approval.` };
}

// ==================== RENDERING FUNCTIONS ====================
function renderAll() {
  renderStats();
  renderCollegeDropdowns();
  renderIntakeMonitoring();
  renderAicteTable();
  renderAuditLogs();
  if (activeStudentApaar) {
    renderStudentProfile(activeStudentApaar);
  }
}

function renderStats() {
  document.getElementById("stat-colleges").textContent = db.colleges.length;
  document.getElementById("stat-students").textContent = db.students.length;
  document.getElementById("stat-duplicates").textContent = db.blockedDuplicates;
  document.getElementById("stat-logs").textContent = db.auditLogs.length;
}

function renderCollegeDropdowns() {
  const optionsHtml = db.colleges
    .map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${c.state}) — Intake: ${c.approvedIntake}</option>`)
    .join("");
  const s1 = document.getElementById("col-select");
  const s2 = document.getElementById("csv-college-select");
  const prev1 = s1.value;
  const prev2 = s2.value;
  s1.innerHTML = optionsHtml;
  s2.innerHTML = optionsHtml;
  if (prev1) s1.value = prev1;
  if (prev2) s2.value = prev2;
}

function renderIntakeMonitoring() {
  const container = document.getElementById("college-intake-list");
  container.innerHTML = db.colleges.map(col => {
    const filled = getActiveCountForCollege(col.id);
    const pct = Math.min(100, Math.round((filled / col.approvedIntake) * 100));
    const isFull = filled >= col.approvedIntake;
    return `
      <div class="intake-item">
        <div class="intake-top">
          <span>${escapeHtml(col.name)}</span>
          <span style="color:${isFull ? '#dc2626' : '#1d4ed8'}">${filled} / ${col.approvedIntake} Seats</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${isFull ? 'full' : ''}" style="width:${pct}%"></div>
        </div>
        <small style="color:#64748b">${col.id} • ${col.state} • ${pct}% Occupied ${isFull ? '(LIMIT REACHED)' : ''}</small>
      </div>
    `;
  }).join("");
}

function renderAicteTable() {
  const query = document.getElementById("aicte-search").value.trim().toLowerCase();
  const tbody = document.getElementById("aicte-students-tbody");

  const filtered = db.students.filter(s => {
    const colName = getCollegeName(s.collegeId).toLowerCase();
    return (
      s.apaarId.includes(query) ||
      s.name.toLowerCase().includes(query) ||
      colName.includes(query) ||
      s.course.toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#64748b;">No matching student records found.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(s => {
    const statusClass =
      s.status === "Verified" ? "badge-verified" :
      s.status === "Rejected" ? "badge-rejected" : "badge-pending";
    return `
      <tr>
        <td><strong>${s.apaarId}</strong></td>
        <td>${escapeHtml(s.name)}</td>
        <td>${escapeHtml(getCollegeName(s.collegeId))}</td>
        <td>${escapeHtml(s.course)} (${s.year})</td>
        <td><span class="badge ${s.publicConsent ? 'badge-on' : 'badge-off'}">${s.publicConsent ? 'ON' : 'LOCKED'}</span></td>
        <td><span class="badge ${statusClass}">${s.status}</span></td>
        <td>
          <button class="btn-sm btn-approve" onclick="updateStudentStatus('${s.apaarId}', 'Verified')">Approve</button>
          <button class="btn-sm btn-reject" onclick="updateStudentStatus('${s.apaarId}', 'Rejected')">Reject</button>
        </td>
      </tr>
    `;
  }).join("");
}

function renderAuditLogs() {
  const tbody = document.getElementById("audit-logs-tbody");
  tbody.innerHTML = db.auditLogs.slice(0, 15).map(log => `
    <tr>
      <td>${escapeHtml(log.timestamp)}</td>
      <td><strong>${escapeHtml(log.actor)}</strong></td>
      <td><span class="badge badge-on">${escapeHtml(log.action)}</span></td>
      <td>${escapeHtml(log.details)}</td>
    </tr>
  `).join("");
}

// ==================== AICTE ADMIN ACTIONS ====================
window.updateStudentStatus = function (apaarId, newStatus) {
  const student = db.students.find(s => s.apaarId === apaarId);
  if (!student) return;
  student.status = newStatus;
  addAuditLog("AICTE Admin", "STATUS_UPDATE", `Marked ${student.name} (${apaarId}) as ${newStatus}`);
  saveDB();
  renderAll();
};

// ==================== VERIFICATION PORTAL ====================
window.fillVerifyId = function (id) {
  document.getElementById("verify-apaar-input").value = id;
};

function runVerification(apaarId, verifierName) {
  const box = document.getElementById("verify-result-box");
  box.className = "verify-result";

  if (!/^\d{12}$/.test(apaarId)) {
    box.classList.add("verify-fail");
    box.innerHTML = `<strong>Invalid Input:</strong> Please enter a valid 12-digit APAAR ID.`;
    return;
  }

  const student = db.students.find(s => s.apaarId === apaarId);
  addAuditLog(verifierName, "VERIFY_LOOKUP", `Verification check for APAAR ID ${apaarId}`);
  renderStats();
  renderAuditLogs();

  if (!student) {
    box.classList.add("verify-fail");
    box.innerHTML = `
      <h4>Record Not Found</h4>
      <p>No AICTE-registered student exists with APAAR ID <strong>${apaarId}</strong>.</p>
    `;
    return;
  }

  // Privacy Consent Check (DPDP Act)
  if (!student.publicConsent) {
    lastVerifyState = { apaarId, verifier: verifierName };
    box.classList.add("verify-lock");
    box.innerHTML = `
      <h4>Privacy Consent Required (DPDP Protected)</h4>
      <p>Student with APAAR ID <strong>${apaarId}</strong> exists in AICTE records, but their profile is privacy-locked.</p>
      <button type="button" class="btn-primary" style="margin-top:10px" onclick="sendConsentRequest()">
        Send Verification Consent Request to Student
      </button>
    `;
    return;
  }

  // Verified Profile Display
  box.classList.add("verify-ok");
  box.innerHTML = `
    <h4 style="color:#166534;margin-bottom:8px;">AICTE Record Verified</h4>
    <p><strong>Student Name:</strong> ${escapeHtml(student.name)}</p>
    <p><strong>APAAR ID:</strong> ${student.apaarId}</p>
    <p><strong>Institution:</strong> ${escapeHtml(getCollegeName(student.collegeId))}</p>
    <p><strong>Program & Year:</strong> ${escapeHtml(student.course)} (${student.year})</p>
    <p><strong>AICTE Approval Status:</strong> <span class="badge ${student.status === 'Verified' ? 'badge-verified' : 'badge-pending'}">${student.status}</span></p>
  `;
}

window.sendConsentRequest = function () {
  const { apaarId, verifier } = lastVerifyState;
  if (!apaarId) return;

  db.consentRequests.unshift({
    id: "REQ-" + Math.floor(1000 + Math.random() * 9000),
    apaarId,
    requester: verifier,
    status: "Pending",
    timestamp: new Date().toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })
  });
  addAuditLog(verifier, "CONSENT_REQUESTED", `Requested verification consent from ${apaarId}`);
  saveDB();
  renderAll();

  const box = document.getElementById("verify-result-box");
  box.innerHTML = `
    <h4>Consent Request Sent!</h4>
    <p>Request has been sent to student <strong>${apaarId}</strong>. Go to <strong>Tab 4 (Student Portal)</strong> and login with this APAAR ID to approve it.</p>
  `;
};

// ==================== STUDENT PORTAL ====================
window.loginStudentDemo = function (id) {
  document.getElementById("student-login-apaar").value = id;
  openStudentProfile(id);
};

function openStudentProfile(apaarId) {
  const msg = document.getElementById("student-login-msg");
  const area = document.getElementById("student-profile-area");
  const student = db.students.find(s => s.apaarId === apaarId);

  if (!student) {
    area.classList.add("hidden");
    msg.className = "msg-box msg-error";
    msg.textContent = `No student account found for APAAR ID ${apaarId}.`;
    return;
  }

  msg.classList.add("hidden");
  activeStudentApaar = apaarId;
  area.classList.remove("hidden");
  renderStudentProfile(apaarId);
}

function renderStudentProfile(apaarId) {
  const student = db.students.find(s => s.apaarId === apaarId);
  if (!student) return;

  const formattedId = student.apaarId.replace(/(\d{4})(\d{4})(\d{4})/, "$1 $2 $3");
  document.getElementById("card-stu-name").textContent = student.name;
  document.getElementById("card-stu-id").textContent = formattedId;
  document.getElementById("card-stu-college").textContent = getCollegeName(student.collegeId);
  document.getElementById("card-stu-course").textContent = `${student.course} (${student.year})`;
  document.getElementById("card-stu-dob").textContent = student.dob;
  document.getElementById("card-stu-status").textContent = student.status;

  const toggleBtn = document.getElementById("btn-toggle-consent");
  toggleBtn.textContent = student.publicConsent ? "Consent: ON (Click to Lock)" : "Consent: LOCKED (Click to Unlock)";

  // Render consent requests
  const listEl = document.getElementById("student-requests-list");
  const reqs = db.consentRequests.filter(r => r.apaarId === apaarId);
  if (reqs.length === 0) {
    listEl.innerHTML = `<p style="color:#64748b;font-size:13px;">No verification requests yet.</p>`;
    return;
  }

  listEl.innerHTML = reqs.map(r => `
    <div class="req-item">
      <p><strong>${escapeHtml(r.requester)}</strong> requested access <small style="color:#64748b">(${escapeHtml(r.timestamp)})</small></p>
      <p>Status: <span class="badge ${r.status === 'Approved' ? 'badge-verified' : r.status === 'Denied' ? 'badge-rejected' : 'badge-pending'}">${r.status}</span></p>
      ${r.status === "Pending" ? `
        <button class="btn-sm btn-approve" onclick="handleConsentRequest('${r.id}', 'Approved')">Approve & Unlock</button>
        <button class="btn-sm btn-reject" onclick="handleConsentRequest('${r.id}', 'Denied')">Deny</button>
      ` : ""}
    </div>
  `).join("");
}

window.handleConsentRequest = function (reqId, decision) {
  const req = db.consentRequests.find(r => r.id === reqId);
  if (!req) return;
  req.status = decision;

  if (decision === "Approved") {
    const stu = db.students.find(s => s.apaarId === req.apaarId);
    if (stu) stu.publicConsent = true;
  }

  addAuditLog(`Student (${req.apaarId})`, "CONSENT_" + decision.toUpperCase(), `${decision} request from ${req.requester}`);
  saveDB();
  renderAll();
};

// ==================== CSV UPLOAD & SAMPLE DOWNLOAD ====================
function downloadSampleCSV() {
  const csvContent = [
    "apaar_id,name,dob,course,year",
    "678901234567,Vikram Joshi,2006-03-11,BCA (AI & ML),2026",
    "123456789012,Duplicate Student,2005-07-01,B.Tech CSE,2026",
    "12345,Invalid ID Student,2006-01-15,MCA,2026"
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sample_apaar_students.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function handleCSVUpload() {
  const fileInput = document.getElementById("csv-file-input");
  const collegeId = document.getElementById("csv-college-select").value;
  const resultBox = document.getElementById("csv-result-box");

  if (!fileInput.files.length) {
    resultBox.className = "msg-box msg-error";
    resultBox.textContent = "Please choose a .csv file first.";
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    const lines = e.target.result.trim().split(/\r?\n/);
    let added = 0;
    const errors = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const parts = line.split(",");
      if (parts.length < 5) {
        errors.push(`Row ${i + 1}: Incomplete columns.`);
        continue;
      }
      const res = registerStudentRecord(
        {
          apaarId: parts[0],
          name: parts[1],
          dob: parts[2],
          course: parts[3],
          year: parts[4],
          collegeId
        },
        `College CSV (${collegeId})`
      );
      if (res.ok) added++;
      else errors.push(`Row ${i + 1}: ${res.reason}`);
    }

    renderAll();
    resultBox.className = added > 0 ? "msg-box msg-info" : "msg-box msg-error";
    resultBox.innerHTML = `
      <strong>CSV Processing Complete:</strong> ${added} added, ${errors.length} rejected.
      ${errors.length ? `<ul style="margin-top:6px;padding-left:18px;">${errors.map(err => `<li>${escapeHtml(err)}</li>`).join("")}</ul>` : ""}
    `;
  };
  reader.readAsText(fileInput.files[0]);
}

// ==================== EVENT LISTENERS ====================
document.addEventListener("DOMContentLoaded", () => {
  renderAll();

  // Tab Switching
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-section").forEach(s => s.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    });
  });

  // Search filter
  document.getElementById("aicte-search").addEventListener("input", renderAicteTable);

  // Add single student form
  document.getElementById("add-student-form").addEventListener("submit", e => {
    e.preventDefault();
    const res = registerStudentRecord(
      {
        collegeId: document.getElementById("col-select").value,
        apaarId: document.getElementById("stu-apaar").value,
        name: document.getElementById("stu-name").value,
        dob: document.getElementById("stu-dob").value,
        course: document.getElementById("stu-course").value,
        year: document.getElementById("stu-year").value
      },
      "College Admin"
    );

    const msgBox = document.getElementById("college-form-msg");
    msgBox.className = res.ok ? "msg-box msg-success" : "msg-box msg-error";
    msgBox.textContent = res.reason;

    if (res.ok) {
      e.target.reset();
      document.getElementById("stu-year").value = "2026";
    }
    renderAll();
  });

  // CSV actions
  document.getElementById("btn-download-sample").addEventListener("click", downloadSampleCSV);
  document.getElementById("btn-upload-csv").addEventListener("click", handleCSVUpload);

  // Verification form
  document.getElementById("verify-form").addEventListener("submit", e => {
    e.preventDefault();
    const apaar = document.getElementById("verify-apaar-input").value.trim();
    const verifier = document.getElementById("verifier-name-input").value.trim() || "Public Verifier";
    runVerification(apaar, verifier);
  });

  // Student portal login
  document.getElementById("student-login-form").addEventListener("submit", e => {
    e.preventDefault();
    const id = document.getElementById("student-login-apaar").value.trim();
    openStudentProfile(id);
  });

  // Student consent toggle
  document.getElementById("btn-toggle-consent").addEventListener("click", () => {
    if (!activeStudentApaar) return;
    const stu = db.students.find(s => s.apaarId === activeStudentApaar);
    if (!stu) return;
    stu.publicConsent = !stu.publicConsent;
    addAuditLog(
      `Student (${stu.apaarId})`,
      "PRIVACY_TOGGLE",
      `Set public verification consent to ${stu.publicConsent ? "ON" : "LOCKED"}`
    );
    saveDB();
    renderAll();
  });

  // Reset demo data
  document.getElementById("btn-reset-db").addEventListener("click", () => {
    localStorage.removeItem(DB_KEY);
    db = loadDB();
    activeStudentApaar = null;
    document.getElementById("student-profile-area").classList.add("hidden");
    document.getElementById("verify-result-box").classList.add("hidden");
    document.getElementById("college-form-msg").classList.add("hidden");
    document.getElementById("csv-result-box").classList.add("hidden");
    renderAll();
  });
});