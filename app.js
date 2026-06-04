const API = "http://"+window.location.hostname+":8080";
//   GLOBAL API FETCH

function apiFetch(url, options = {}) {
  const token = sessionStorage.getItem("token");
  options.headers = {
    ...(options.headers || {}),
    ...(token ? { "Authorization": "Bearer " + token } : {})
  };
  return fetch(url, options)
    .then(async (r) => {
      const text = await r.text();
      if (!r.ok) throw new Error(text || "Request failed");
      try { return JSON.parse(text); } catch { return text; }
    });
}
//   HEADER
function buildHeader(sectionLabel, badgeClass, badgeText) {
  const h = document.querySelector('header');
  if (!h) return;
  h.innerHTML = `
    <div class="header-left">
      <a class="header-wordmark" href="login.html">
        <span class="wm-versigent">VERSIGENT</span>
        <div class="wm-bar"></div>
        <span class="wm-s">APTIV</span>
      </a>
    </div>
    <div class="header-left" style="gap:14px">
      <div class="header-vbar"></div>
      <span class="header-section">${sectionLabel}</span>
    </div>
    <div class="header-badge ${badgeClass}">${badgeText}</div>
  `;
}
//   TOAST
function toast(msg, type = 'success') {
  let t = document.getElementById('_toast');
  if (!t) {
    t = document.createElement('div');
    t.id = '_toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3500);
}
//   LOGIN 
function login() {
  const email    = document.getElementById("username").value.trim(); // réutilise le champ
  const password = document.getElementById("password").value;
  if (!email || !password) { toast("Email & Password required", "error"); return; }

  apiFetch(`${API}/auth/login`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }) 
  })
  .then(data => {
    if (!data || !data.token || !data.role) {
      throw new Error("Réponse invalide du serveur");
    }
    sessionStorage.setItem("token", data.token);
    sessionStorage.setItem("role", data.role);
    sessionStorage.setItem("username", email);

    const role = data.role.toUpperCase().replace("ROLE_", "").trim();
    if      (role === "ADMIN")      window.location = "admin.html";
    else if (role === "USER_WRITE") window.location = "user_write.html";
    else                            window.location = "user_read.html";
  })
  .catch(err => toast("Échec: " + err.message, "error"));
} 

//   FORGOT PASSWORD
function showForgot() {
  document.getElementById("forgotBox").style.display = "block";
}

window.resetPassword = function() {
  const email       = document.getElementById("email").value;
  const code        = document.getElementById("code").value;
  const newPassword = document.getElementById("newPass").value;
  if (!email || !code || !newPassword) { toast("All fields required", "error"); return; }

  fetch(`${API}/auth/reset-password`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code, newPassword })
  })
  .then(r => {
    if (!r.ok) return r.text().then(msg => { throw new Error(msg); });
    return r.text();
  })
  .then(d => toast(d))
  .catch(err => toast(err.message || "Reset failed", "error"));
}

function sendCode() {
  const email = document.getElementById("email").value;
  if (!email) { toast("Email required", "error"); return; }

  fetch(`${API}/auth/send-code`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  })
  .then(r => {
    if (!r.ok) {
      return r.text().then(msg => { throw new Error(msg); });
    }
    return r.text();
  })
  .then(() => toast("Code envoyé !"))
  .catch(err => {
    toast(err.message || "Erreur envoi code", "error");
  });
}

window.sendCode = sendCode;
window.showForgot = showForgot;
//create users:
function createUser() {
  const username = document.getElementById("u").value;
  const password = document.getElementById("p").value;
  const email    = document.getElementById("e") ? document.getElementById("e").value : "";
  const role     = document.getElementById("role").value;
  if (!username || !password || !role) { toast("All fields required", "error"); return; }
  //email obligatoir:
  if (!email) {
    toast("Email obligatoire", "error");
    document.getElementById('e').style.borderColor = '#c0392b';
    setTimeout(() => document.getElementById('e').style.borderColor = '', 3000);
    return;
  }
 if (!email.toLowerCase().endsWith("@gmail.com")) {
    toast("Email doit être @gmail.com", "error"); return;
  }


    apiFetch(`${API}/admin/create-user`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, email, role })
  })
  .then(() => {
    toast(`User "${username}" créé `);
    document.getElementById("u").value = "";
    document.getElementById("p").value = "";
    document.getElementById("e").value = "";
  })
  .catch(err => {
    if (err.message.includes('EMAIL_EXISTS')) {
      toast("Cet email existe déjà !", "error");
      document.getElementById('e').style.borderColor = '#c0392b';
      setTimeout(() => document.getElementById('e').style.borderColor = '', 3000);
    } else {
      toast("Error: " + err.message, "error");
    }
  })
}
//   SEARCH :
function search() {
  const key     = document.getElementById("search")?.value || "";
  const isAdmin = window.location.pathname.includes("admin");
  const isWrite = window.location.pathname.includes("user_write");
  

  apiFetch(`${API}/admin/search?key=${encodeURIComponent(key)}`)
    .then(data => {
      renderTable(data, isAdmin, isWrite);
      if (typeof updateOsChart === 'function') updateOsChart(data);
      toast(`${data.length} résultat(s)`);
    })
    .catch(err => toast(err.message, "error"));
}
//   UPLOAD EXCEL : 
function upload() {
  const file = document.getElementById("file").files[0];
  if (!file) { toast("Choisir un fichier", "error"); return; }

  const fd = new FormData();
  fd.append("file", file);

  apiFetch(`${API}/admin/import`, { method: "POST", body: fd })
    .then(result => {
      if (result && typeof result === 'object' && 'inserted' in result) {
        toast(`✓ ${result.inserted} ligne(s) importée(s)`);
        if (result.duplicates && result.duplicates.length > 0) {
          setTimeout(() => toast(
            `${result.duplicates.length} ignoré(s): ${result.duplicates.join(', ')}`,
            'error'
          ), 1200);
        }
      } else {
        toast("Import terminé ");
      }
      search();
    })
    .catch(err => toast("Import error: " + err.message, "error"));
}
//   QR MODAL
function showQRModal(label, value) {
  let overlay = document.getElementById('qrModalOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'qrModalOverlay';
    overlay.className = 'qr-modal-overlay';
    overlay.innerHTML = `
      <div class="qr-modal">
        <button class="qr-modal-close" onclick="document.getElementById('qrModalOverlay').classList.remove('open')">×</button>
        <div class="qr-modal-title" id="qrModalLabel"></div>
        <div id="qrModalCanvas" style="display:inline-block;"></div>
        <div class="qr-modal-value" id="qrModalValue"></div>
      </div>`;
    document.body.appendChild(overlay);
  }
  document.getElementById('qrModalLabel').textContent = label;
  document.getElementById('qrModalValue').textContent = value;
  const canvas = document.getElementById('qrModalCanvas');
  canvas.innerHTML = '';
  if (window.QRCode) {
    new QRCode(canvas, {
      text: value || ' ', width: 200, height: 200,
      colorDark: '#ffffff', colorLight: '#0A192F',
      correctLevel: QRCode.CorrectLevel.M
    });
  }
  overlay.classList.add('open');
  overlay.onclick = (e) => { if (e.target === overlay) overlay.classList.remove('open'); };
}
//   INSERT MODAL
function openInsertModal() { document.getElementById('insertModalOverlay').classList.add('open'); }
function closeInsertModal() {
  document.getElementById('insertModalOverlay').classList.remove('open');
  const inp = document.getElementById('in_hostname');
  if (inp) { inp.style.borderColor = ''; inp.style.boxShadow = ''; }
}
function saveInsert() {
  const payload = {
    state:     document.getElementById('in_state').value,
    hostname:  document.getElementById('in_hostname').value.trim(),
    username:  document.getElementById('in_username').value,
    password:  document.getElementById('in_password').value,
    ipAddress: document.getElementById('in_ip').value,
    os:        document.getElementById('in_os').value.trim(),
  };
  if (!payload.hostname) { toast("Hostname required", "error"); return; }

  if (!validateOS(payload.os)) {
    toast("OS invalide — format: 'windows 10' ou 'windows 11' 'windows 7' ....", "error");
    document.getElementById('in_os').style.borderColor = '#c0392b';
    setTimeout(() => document.getElementById('in_os').style.borderColor = '', 3000);
    return;
  }

  apiFetch(`${API}/admin/insert`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(() => { toast('Row inserted '); closeInsertModal(); search(); })
  .catch(err => {
    if (err.message.includes('HOSTNAME_EXISTS')) {
      const input = document.getElementById('in_hostname');
      if (input) {
        input.style.borderColor = '#c0392b';
        input.style.boxShadow = '0 0 0 3px rgba(192,57,43,0.25)';
        setTimeout(() => { input.style.borderColor=''; input.style.boxShadow=''; }, 3000);
      }
      toast(` Hostname "${payload.hostname}" existe déjà!`, 'error');
    } else {
      toast(err.message, "error");
    }
  });
  function validateOS(os) {
  const pattern = /^windows\s(10|11|7|8|9)$/i;
  return pattern.test(os.trim());
}
}

//   EDIT MODAL :
let _editHostname = '';

function openEditModal(rowId, d) {
  _editHostname = d.hostname;
  document.getElementById('em_state').value    = d.state     || '';
  document.getElementById('em_hostname').value = d.hostname  || '';
  document.getElementById('em_username').value = d.username  || '';
  document.getElementById('em_password').value = d.password  || '';
  document.getElementById('em_ip').value       = d.ipAddress || '';
  document.getElementById('em_os').value       = d.os        || '';
  document.getElementById('editModalOverlay').classList.add('open');
}
function closeEditModal() { document.getElementById('editModalOverlay').classList.remove('open'); }
function saveEdit() {
  const payload = {
    state:     document.getElementById('em_state').value,
    hostname:  document.getElementById('em_hostname').value,
    username:  document.getElementById('em_username').value,
    password:  document.getElementById('em_password').value,
    ipAddress: document.getElementById('em_ip').value,
    os:        document.getElementById('em_os').value.trim(),
  };
  //pur la validation de format de OS
  function validateOS(os) {
  const pattern = /^windows\s(10|11|7|8|9)$/i;
  return pattern.test(os.trim());
}
 if (!validateOS(payload.os)) {
    toast("OS invalide — format: 'windows 10' ou 'windows 11' ....", "error");
    document.getElementById('in_os').style.borderColor = '#c0392b';
    setTimeout(() => document.getElementById('in_os').style.borderColor = '', 3000);
    return;
  }
  apiFetch(`${API}/admin/update?hostname=${encodeURIComponent(_editHostname)}`, {
    method: "PUT",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(() => { toast('Row updated '); closeEditModal(); search(); })
  .catch(err => toast(err.message, "error"));
}
//   DELETE
function deleteRow(hostname) {
  if (!confirm(`DROP row for hostname: ${hostname}?`)) return;
  apiFetch(`${API}/admin/delete?hostname=${encodeURIComponent(hostname)}`, { method: "DELETE" })
    .then(() => { toast("Deleted "); search(); })
    .catch(err => toast(err.message, "error"));
}
//   RENDER TABLE
function renderTable(data, isAdmin = false, isWrite = false) {
  const tbody = document.querySelector('#mainTable tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  data.forEach(d => {
    const rowId = `row_${Math.random().toString(36).substr(2, 8)}`;
    const safeD = JSON.stringify(d).replace(/\\/g,'\\\\').replace(/'/g,"\\'");

    const qrCell = `
      <td>
        <div class="qr-cell">
          <div class="qr-mini" onclick="showQRModal('Username · ${d.hostname}','${(d.username||'').replace(/'/g,"\\'")}')">
            <div id="qru_${rowId}"></div>
            <span class="qr-label">User</span>
          </div>
          <div class="qr-mini" onclick="showQRModal('Password · ${d.hostname}','${(d.password||'').replace(/'/g,"\\'")}')">
            <div id="qrp_${rowId}"></div>
            <span class="qr-label">Pass</span>
          </div>
        </div>
      </td>`;

    const actions = (isAdmin || isWrite) ? `
      <td>
        <div style="display:flex;gap:6px;">
          <button class="btn-ghost" style="padding:6px 10px;font-size:11px; background:green; color:white;"
            onclick='openEditModal("${rowId}",${safeD})'> Edit</button>
          ${isAdmin ? `<button class="btn-danger" style="padding:6px 10px;font-size:11px;"
            onclick="deleteRow('${d.hostname}')"> Drop</button>` : ''}
        </div>
      </td>` : '';

    tbody.innerHTML += `
      <tr id="${rowId}">
        <td>${d.state     || '—'}</td>
        <td>${d.hostname  || '—'}</td>
        <td>${d.username  || '—'}</td>
        <td>${d.password  || '—'}</td>
        <td>${d.ipAddress || '—'}</td>
        <td>${d.os        || '—'}</td>
        ${qrCell}
        ${actions}
      </tr>`;

    setTimeout(() => {
      const uEl = document.getElementById(`qru_${rowId}`);
      const pEl = document.getElementById(`qrp_${rowId}`);
      if (uEl && window.QRCode) new QRCode(uEl, { text:d.username||' ', width:52, height:52, colorDark:'#ffffff', colorLight:'#0A192F', correctLevel:QRCode.CorrectLevel.M });
      if (pEl && window.QRCode) new QRCode(pEl, { text:d.password||' ', width:52, height:52, colorDark:'#ffffff', colorLight:'#0A192F', correctLevel:QRCode.CorrectLevel.M });
    }, 150);
  });

  
}
//   OS CHART
let _osChartInstance = null;

function updateOsChart(data) {
  const counts = {};
  data.forEach(d => {
    const os = (d.os || 'Unknown').trim();
    counts[os] = (counts[os] || 0) + 1;
  });
  const osLabels = Object.keys(counts);
  const osValues = Object.values(counts);
  const palette  = ['#B30000','#2980b9','#8e44ad','#27ae60','#1E5799','#16a085','#d35400','#FF7A00','#f39c12','#c0392b'];
  const colors   = osLabels.map((_, i) => palette[i % palette.length]);

  const osTableBody = document.getElementById('osTableBody');
  if (osTableBody) {
    osTableBody.innerHTML = osLabels.map((os, i) => `
      <tr>
        <td style="padding:8px 14px;">
          <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${colors[i]};margin-right:8px;"></span>${os}
        </td>
        <td style="padding:8px 14px;text-align:center;font-family:'Rajdhani',sans-serif;font-size:17px;font-weight:700;color:var(--orange);">${osValues[i]}</td>
      </tr>`).join('');
  }

  const chartEl = document.getElementById('osChart');
  if (!chartEl || !window.Chart) return;
  const ctx = chartEl.getContext('2d');

  if (_osChartInstance) {
    _osChartInstance.data.labels = osLabels;
    _osChartInstance.data.datasets[0].data = osValues;
    _osChartInstance.data.datasets[0].backgroundColor = colors.map(c => c + 'CC');
    _osChartInstance.data.datasets[0].borderColor = colors;
    _osChartInstance.update('active');
  } else {
    _osChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: osLabels,
        datasets: [{ label:'Machines', data:osValues, backgroundColor:colors.map(c=>c+'CC'), borderColor:colors, borderWidth:2, borderRadius:6, borderSkipped:false }]
      },
      options: {
        responsive:true, maintainAspectRatio:false, animation:{duration:400},
        datasets: { bar:{ barPercentage:0.35, categoryPercentage:0.6 } },
        layout: { padding:{ top:30 } },
        plugins: {
          legend: { display:false },
          tooltip: {
            callbacks:{ label: ctx => ` ${ctx.parsed.y} machine${ctx.parsed.y>1?'s':''}` },
            backgroundColor:'#0e2244', borderColor:'#fac798', borderWidth:1, titleColor:'#fef4ea', bodyColor:'#E8E8E8'
          },
          datalabels: { anchor:'end', align:'end', offset:4, color:'#fcf8f5', font:{family:'Rajdhani',size:15,weight:'bold'}, formatter:v=>v, clip:false }
        },
        scales: {
          x: { ticks:{ color:'#7a9bbf', font:{family:'Exo 2',size:11}, maxRotation:30 }, grid:{ color:'rgba(255,255,255,0.04)' } },
          y: { beginAtZero:true, ticks:{ color:'#7a9bbf', stepSize:1, precision:0, font:{size:11} }, grid:{ color:'rgba(255,255,255,0.06)' } }
        }
      }
    });
  }
}
//   HISTORIQUE
let _logInterval = null;
let _allLogs     = [];

function loadLogs() {
  apiFetch(`${API}/admin/logs`)
    .then(data => renderLogs(data))
    .catch(err => console.warn("Log fetch error:", err));
}

function renderLogs(data) {
  _allLogs = data;
  filterLogs();
}

function filterLogs() {
  const query = (document.getElementById('logSearch')?.value || '').toLowerCase();
  const tbody = document.querySelector("#logTable tbody");
  if (!tbody) return;

  const filtered = _allLogs.filter(log =>
    (log.username || '').toLowerCase().includes(query) ||
    (log.action   || '').toLowerCase().includes(query) ||
    (log.hostname || '').toLowerCase().includes(query) ||
    (log.detail   || '').toLowerCase().includes(query)
  );

  tbody.innerHTML = "";
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="padding:14px;color:var(--text-dim);text-align:center;">Aucun résultat</td></tr>`;
    return;
  }

  const actionColor = { INSERT:'#27ae60', UPDATE:'#FF7A00', DELETE:'#c0392b', IMPORT:'#2980b9', LOGIN:'#8e44ad', RESET_PWD:'#16a085' };

  filtered.slice().reverse().forEach(log => {
    const date  = log.date ? new Date(log.date).toLocaleString('fr-FR') : '—';
    const color = actionColor[log.action] || '#7a9bbf';
    tbody.innerHTML += `
      <tr>
        <td>${log.username || '—'}</td>
        <td><span style="background:${color}22;border:1px solid ${color};color:${color};padding:2px 10px;border-radius:3px;font-size:11px;font-weight:700;letter-spacing:1px;">${log.action||'—'}</span></td>
        <td>${log.hostname || '—'}</td>
        <td style="color:var(--text-muted);font-size:12px;max-width:280px;word-break:break-word;">${log.detail || '—'}</td>
        <td>${date}</td>
      </tr>`;
  });
}

function startLogAutoRefresh() {
  if (_logInterval) return;
  loadLogs();
  _logInterval = setInterval(loadLogs, 5000);
}
//   TOGGLE HISTORIQUE
let _historiqueOpen = true;

function toggleHistorique() {
  const content = document.getElementById('historiqueContent');
  const arrow   = document.getElementById('historiqueArrow');
  if (_historiqueOpen) {
    content.style.maxHeight = '0px';
    content.style.opacity   = '0';
    arrow.style.transform   = 'rotate(-90deg)';
  } else {
    content.style.maxHeight = '1000px';
    content.style.opacity   = '1';
    arrow.style.transform   = 'rotate(0deg)';
  }
  _historiqueOpen = !_historiqueOpen;
}
//   CHANGE PASSWORD
function changeMyPassword() {

  const token = sessionStorage.getItem("token");
  console.log("TOKEN:", token);
  
  const oldPassword = document.getElementById("oldPass")?.value;
  const newPassword = document.getElementById("newPassAdmin")?.value;
  const confirm     = document.getElementById("confirmPass")?.value;

  if (!oldPassword || !newPassword || !confirm) { toast("Tous les champs requis", "error"); return; }
  if (newPassword !== confirm) { toast("Mots de passe différents", "error"); return; }
  if (newPassword.length < 4) { toast("Mot de passe trop court", "error"); return; }

  apiFetch(`${API}/admin/change-my-password`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oldPassword, newPassword })
  })
  .then(msg => {
    toast(msg + " — Reconnexion...");
    document.getElementById("oldPass").value      = "";
    document.getElementById("newPassAdmin").value = "";
    document.getElementById("confirmPass").value  = "";
    setTimeout(() => { sessionStorage.clear(); window.location = "login.html"; }, 2000); 
  })
  .catch(err => toast(err.message, "error"));
}
//   SEND PASSWORD BY EMAIL 
function sendPasswordByEmail() {
  const targetUsername = document.getElementById("emailResetUser")?.value.trim();
  
  const email          = document.getElementById("emailResetEmail")?.value.trim();
  const newPassword    = document.getElementById("emailResetPass")?.value;

  if (!targetUsername || !newPassword) { toast("Username et mot de passe requis", "error"); return; }



    if (!email.toLowerCase().endsWith("@gmail.com")) {
    toast("Email doit être @gmail.com", "error"); return;
  }
   apiFetch(`${API}/admin/send-password-email`, {
    method: "POST",
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: targetUsername, email, newPassword })
  })
  .then(msg => {
    toast(msg);
    document.getElementById("emailResetUser").value  = "";
    document.getElementById("emailResetEmail").value = "";
    document.getElementById("emailResetPass").value  = "";
  })
  .catch(err => toast(err.message, "error"));

}
 