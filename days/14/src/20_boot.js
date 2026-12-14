// ---- go
try { boot(); } catch (e) { const f = document.getElementById('fatal'); f.style.display = 'block'; f.textContent = 'Something went wrong: ' + e.message; throw e; }
