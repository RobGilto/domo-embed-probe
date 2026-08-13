// AppDB permission probe. Runs every read/write against three collections plus one
// collection that does not exist, and renders status + Domo error code for each.
var BASE = '/domo/datastores/v1/collections/';
var rows = 0;

function add(coll, op, status, code, body) {
  var tb = document.querySelector('#t tbody');
  var tr = document.createElement('tr');
  var cls = (status >= 200 && status < 300) ? 'ok' : 'bad';
  tr.innerHTML = '<td>' + (++rows) + '</td><td><code>' + coll + '</code></td><td>' + op +
    '</td><td class="' + cls + '">' + status + '</td><td><code>' + (code || '') +
    '</code></td><td><code>' + String(body).slice(0, 160).replace(/</g, '&lt;') + '</code></td>';
  tb.appendChild(tr);
}

function call(coll, op, method, path, payload) {
  var opts = { method: method, headers: { 'Content-Type': 'application/json' } };
  if (payload) opts.body = JSON.stringify(payload);
  return fetch(BASE + path, opts).then(function (r) {
    return r.text().then(function (t) {
      var code = '';
      try { var j = JSON.parse(t); code = j.message || j.statusReason || ''; } catch (e) {}
      add(coll, op, r.status, code, t || '(empty)');
    });
  }).catch(function (e) { add(coll, op, 'ERR', '', e.message); });
}

function suite(coll) {
  return call(coll, 'list docs', 'GET', coll + '/documents')
    .then(function () { return call(coll, 'create doc', 'POST', coll + '/documents', { content: { note: 'probe ' + Date.now() } }); });
}

fetch('/domo/environment/v1/').then(function (r) { return r.json(); }).then(function (env) {
  document.getElementById('who').textContent =
    'userId ' + env.userId + ' · ' + (env.userName || '') + ' · customer ' + (env.customer || '');
}).catch(function (e) {
  document.getElementById('who').textContent = 'environment call failed: ' + e.message;
});

// T1: declared collections, three permission shapes. T2: a collection that was never declared.
suite('probeNoPerms')
  .then(function () { return suite('probeFullPerms'); })
  .then(function () { return suite('probeOwnerOnly'); })
  .then(function () { return suite('probeDoesNotExist'); })
  .then(function () {
    var d = document.createElement('div');
    d.id = 'done'; d.textContent = 'PROBE COMPLETE';
    document.body.appendChild(d);
  });

// --- host-page reporting -------------------------------------------------
// The app runs on <instance>.domoapps.<pod>.domo.com, so a host page on another
// origin cannot read this DOM. Post the results out instead. The host page listens
// for {source:'appdb-probe'} messages and renders them.
(function () {
  function report() {
    var rows = [].slice.call(document.querySelectorAll('#t tbody tr')).map(function (tr) {
      var c = tr.children;
      return {
        collection: c[1].innerText.trim(),
        op: c[2].innerText.trim(),
        status: c[3].innerText.trim(),
        code: c[4].innerText.trim(),
        body: c[5].innerText.trim()
      };
    });
    try {
      var target = window.top || parent;
      target.postMessage({
        source: 'appdb-probe',
        who: document.getElementById('who').textContent,
        origin: location.origin,
        cookiesEnabled: navigator.cookieEnabled,
        cookieCount: (document.cookie || '').split(';').filter(Boolean).length,
        rows: rows,
        done: !!document.getElementById('done')
      }, '*');
      if (parent !== target) { try { parent.postMessage({source:'appdb-probe-relay'}, '*'); } catch(e){} }
    } catch (e) {}
  }
  setInterval(report, 1500);
  setTimeout(report, 500);
})();
