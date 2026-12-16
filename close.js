/* CloseProof — the close-out record, the six elements, the deadline maths and the
   client certificate. Loaded by index.html, app.html and share.html.
   No dependencies, no network calls. */
(function () {
  "use strict";

  var MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return MAP[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 9); }
  function num(v, d) { var n = parseFloat(v); return isNaN(n) ? d : n; }
  function clamp(n, lo, hi) { n = num(n, lo); return Math.max(lo, Math.min(hi, n)); }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    if (isNaN(d)) return '';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  function fmtDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso); if (isNaN(d)) return '';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' +
      d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function toDay(iso) {
    if (!iso) return null;
    var d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
    return isNaN(d) ? null : Math.floor(d.getTime() / 864e5);
  }
  function addDays(iso, n) {
    var t = toDay(iso); if (t == null) return '';
    return new Date((t + n) * 864e5).toISOString().slice(0, 10);
  }
  function daysBetween(a, b) { var x = toDay(a), y = toDay(b); return (x == null || y == null) ? null : y - x; }
  /* The register counts in the reader's own calendar, not in UTC. */
  function today(now) {
    if (now) return String(now).slice(0, 10);
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  /* ---------------- what a close-out is made of ----------------
     The six things a client asks about after a project ends, and the reason this
     page exists. Each has a test below; the certificate prints all six, done or open. */
  var ELEMENTS = [
    { k: 'access', name: 'Access revoked', short: 'Every system we could reach, and the day we lost the key',
      ask: 'Can they still get in?' },
    { k: 'deliver', name: 'Files handed over', short: 'What you received and where it lives now',
      ask: 'Where is the work?' },
    { k: 'transfer', name: 'Domain, repository, licences', short: 'What moved into your name, and what did not',
      ask: 'Whose account is it on?' },
    { k: 'data', name: 'Your data returned or deleted', short: 'What we held, what happened to it and by when',
      ask: 'Is my data gone?' },
    { k: 'warranty', name: 'Support, and when it ends', short: 'The last day a defect is our problem',
      ask: 'Are you still fixing this in March?' },
    { k: 'nda', name: 'Confidentiality re-confirmed', short: 'What stays quiet, and who can release it',
      ask: 'Can I talk about this?' }
  ];

  /* The systems a freelancer usually holds a key to. Offered as suggestions in the
     editor; the rows themselves are free text. */
  var SYSTEMS = ['GitHub', 'GitLab', 'Vercel', 'Netlify', 'Cloudflare', 'AWS', 'Google Cloud',
    'Figma', 'Notion', 'Slack', 'Google Analytics', 'Search Console', 'WordPress admin',
    'cPanel', 'Stripe', 'Mailchimp', '1Password', 'DNS registrar', 'Client CMS', 'Database console'];

  var TRANSFER_KINDS = [
    { k: 'domain', name: 'Domain name', short: 'domain' },
    { k: 'hosting', name: 'Hosting or server', short: 'hosting' },
    { k: 'repo', name: 'Code repository', short: 'repository' },
    { k: 'licence', name: 'Licence or subscription', short: 'licence' },
    { k: 'account', name: 'Account or profile', short: 'account' },
    { k: 'asset', name: 'Fonts or bought assets', short: 'assets' }
  ];

  var METHODS = [
    { k: 'deleted', name: 'Deleted', short: 'deleted', line: 'Deleted from our systems and the copy we worked in' },
    { k: 'returned', name: 'Returned, then deleted here', short: 'returned', line: 'Returned to you, then deleted from ours' },
    { k: 'retained', name: 'Kept, with a date it goes', short: 'kept', line: 'Kept for now, with a date it goes' },
    { k: 'none', name: 'None held', short: 'none held', line: 'We held none of your data' }
  ];

  function method(k) {
    for (var i = 0; i < METHODS.length; i++) if (METHODS[i].k === k) return METHODS[i];
    return null;
  }
  function methodName(k) { var m = method(k); return m ? m.name : 'Not recorded'; }
  function transferKind(k) {
    for (var i = 0; i < TRANSFER_KINDS.length; i++) if (TRANSFER_KINDS[i].k === k) return TRANSFER_KINDS[i];
    return TRANSFER_KINDS[0];
  }

  /* ---------------- the six tests ----------------
     One function per element, so the register, the warnings and the certificate all
     read the same answer. */
  function accessRows(r) { return ((r && r.access && r.access.rows) || []); }
  function accessDone(r) {
    var a = (r && r.access) || {};
    if (a.none) return true;
    var rows = accessRows(r);
    if (!rows.length) return false;
    return rows.every(function (x) { return !!x.removed && !!x.on; });
  }
  function openAccess(r) {
    return accessRows(r).filter(function (x) { return !(x.removed && x.on); });
  }
  function deliverRows(r) { return ((r && r.deliver && r.deliver.rows) || []); }
  function deliverDone(r) {
    var rows = deliverRows(r);
    if (!rows.length) return false;
    return rows.every(function (x) { return !!x.done && String(x.where || '').trim(); });
  }
  function transferRows(r) { return ((r && r.transfer && r.transfer.rows) || []); }
  function transferDone(r) {
    var t = (r && r.transfer) || {};
    if (t.none) return true;
    var rows = transferRows(r);
    if (!rows.length) return false;
    return rows.every(function (x) { return !!x.moved && String(x.to || '').trim(); });
  }
  function dataDone(r) {
    var d = (r && r.data) || {};
    if (d.method === 'none') return true;
    return (d.method === 'deleted' || d.method === 'returned') && !!d.on;
  }
  function warrantyDone(r) {
    var w = (r && r.warranty) || {};
    return !w.on || !!w.until;
  }
  function ndaDone(r) {
    var n = (r && r.nda) || {};
    return !n.on || !!n.ack;
  }

  function setDone(r) {
    return {
      access: accessDone(r), deliver: deliverDone(r), transfer: transferDone(r),
      data: dataDone(r), warranty: warrantyDone(r), nda: ndaDone(r)
    };
  }
  function progress(r) {
    var s = setDone(r), n = 0, k;
    for (k in s) if (Object.prototype.hasOwnProperty.call(s, k) && s[k]) n++;
    return { done: n, total: ELEMENTS.length, state: s };
  }
  function elementState(r, k) { var p = progress(r); return !!p.state[k]; }

  /* ---------------- the clock ----------------
     A close-out has two dates that matter: the day the client's data has to be gone,
     and the day support ends. Both are counted from the day the project ended. */
  function dataDeadline(r) {
    if (!r || !r.ended) return '';
    return addDays(r.ended, Math.round(clamp(r.retention, 0, 365)));
  }
  function backupDeadline(r) {
    if (!r || !r.ended) return '';
    var d = Math.round(clamp(r.backupDays, 0, 400));
    return d > 0 ? addDays(r.ended, d) : '';
  }
  function dataClosed(r) {
    var d = (r && r.data) || {};
    return d.method === 'deleted' || d.method === 'returned' || d.method === 'none';
  }
  function fixDays(r) { return Math.round(clamp((r && r.fix), 1, 30)); }

  function firstOpen(r) {
    var s = setDone(r);
    if (!s.access) {
      var o = openAccess(r), all = accessRows(r);
      if (!all.length) return 'List the systems you could reach, or say there were none';
      return o.length + ' system' + (o.length === 1 ? '' : 's') + ' still to revoke';
    }
    if (!s.deliver) return deliverRows(r).length ? 'Say where the files live for each one handed over' : 'List what you handed over and where it lives';
    if (!s.transfer) return 'Finish the domain, repository or licence transfer, or tick that nothing moves';
    if (!s.data) return 'Return or delete their data and record the date';
    if (!s.warranty) return 'Set the day support ends';
    if (!s.nda) return 'Confirm the confidentiality terms still apply';
    return 'Send the certificate';
  }

  function status(r, now) {
    var t = today(now);
    if (!r) return { k: 'draft', label: 'No record', tone: 'draft', days: null, next: '' };
    if (!r.ended) {
      return { k: 'draft', label: 'Not closed', tone: 'draft', days: null,
        next: 'Set the day the project ended' };
    }
    var dl = dataDeadline(r), left = dl ? daysBetween(t, dl) : null;
    var d = r.data || {};
    if (!dataClosed(r) && left != null && left < 0) {
      return { k: 'overdue', label: 'Data overdue', tone: 'bad', days: left, deadline: dl,
        next: 'Their data was due ' + fmtDate(dl) + ' — ' + (-left) + ' day' + (left === -1 ? '' : 's') + ' late' };
    }
    if (r.issuedAt && !r.confirmed) {
      var since = daysBetween(r.issuedAt, t);
      return { k: 'unconfirmed', label: 'Not confirmed', tone: 'warn', days: left, deadline: dl,
        next: 'Sent ' + fmtDate(r.issuedAt) + ' — ' + (since == null ? 'no' : since + ' day' + (since === 1 ? '' : 's') + ' and no') + ' confirmation' };
    }
    if (!dataClosed(r) && left != null && left <= 21) {
      return { k: 'deleteSoon', label: 'Data due', tone: 'warn', days: left, deadline: dl,
        next: 'Their data goes in ' + left + ' day' + (left === 1 ? '' : 's') };
    }
    var w = r.warranty || {};
    if (w.on && w.until) {
      var wl = daysBetween(t, w.until);
      if (wl != null && wl >= 0 && wl <= 30) {
        return { k: 'warrantySoon', label: 'Support ends', tone: 'warn', days: wl, deadline: w.until,
          next: 'Support ends in ' + wl + ' day' + (wl === 1 ? '' : 's') };
      }
    }
    var pr = progress(r);
    var supportOver = !w.on || !w.until || (daysBetween(t, w.until) != null && daysBetween(t, w.until) < 0);
    if (dataClosed(r) && r.confirmed && pr.done === pr.total && supportOver) {
      return { k: 'closed', label: 'Closed', tone: 'ok', days: left, deadline: dl,
        next: 'Confirmed ' + fmtDate(r.confirmed) + ' · nothing left on the clock' };
    }
    if (dataClosed(r) && r.confirmed && pr.done === pr.total) {
      return { k: 'open', label: 'Under support', tone: 'plain', days: left, deadline: dl,
        next: 'Nothing to do · support runs to ' + fmtDate(w.until) };
    }
    if (d.method === 'retained' && r.confirmed) {
      return { k: 'open', label: 'Data kept', tone: 'plain', days: left, deadline: dl,
        next: 'Their data is kept' + (d.until ? ' until ' + fmtDate(d.until) : ' with no date it goes') };
    }
    return { k: 'open', label: pr.done === pr.total ? 'Ready to send' : 'Open', tone: 'plain', days: left, deadline: dl,
      next: pr.done === pr.total ? 'Send the certificate' : firstOpen(r) };
  }

  function needsAttention(r, now) {
    var k = status(r, now).k;
    return k === 'overdue' || k === 'unconfirmed' || k === 'deleteSoon' || k === 'warrantySoon';
  }

  function counts(r) {
    return {
      access: accessRows(r).filter(function (x) { return !!x.removed; }).length,
      accessTotal: accessRows(r).length,
      deliver: deliverRows(r).filter(function (x) { return !!x.done; }).length,
      deliverTotal: deliverRows(r).length,
      transfer: transferRows(r).filter(function (x) { return !!x.moved; }).length,
      transferTotal: transferRows(r).length
    };
  }

  function summaryLine(r) {
    var c = counts(r), w = r.warranty || {}, d = r.data || {};
    var parts = [];
    parts.push(r.ended ? 'Ended ' + fmtDate(r.ended) : 'No end date');
    parts.push(c.accessTotal ? c.access + ' of ' + c.accessTotal + ' systems revoked' : 'No systems listed');
    parts.push(d.method ? methodName(d.method).toLowerCase() : 'data not recorded');
    parts.push(w.on && w.until ? 'support to ' + fmtDate(w.until) : 'no support period');
    return parts.join(' · ');
  }

  /* ---------------- what the client is asked to confirm ----------------
     Six sentences, printed ticked or blank. Four of them carry a number or a date
     from the record, so a page cannot drift from the promise behind it. */
  function statements(r) {
    r = r || {};
    var d = r.data || {}, w = r.warranty || {}, n = r.nda || {}, a = r.access || {};
    var dl = dataDeadline(r), fx = fixDays(r);
    var out = [];

    out.push({
      k: 's1',
      short: 'The systems on this page are the whole of what we could reach.',
      long: 'If you find an account we were given and this page does not list, tell us and it is removed within ' +
        fx + ' business day' + (fx === 1 ? '' : 's') + ', then written on this page.'
    });

    var o = openAccess(r);
    out.push(a.none
      ? { k: 's2',
        short: 'We were never given access to a system of yours.',
        long: 'No password, no admin account and no key to a service that holds your data. If that is wrong, this page is wrong.' }
      : (o.length
        ? { k: 's2',
          short: o.length + ' system' + (o.length === 1 ? ' is' : 's are') + ' still to be revoked, as this page shows.',
          long: 'We are not hiding it: those are open today, and each gets a date on this page when it is done.' }
        : { k: 's2',
          short: 'Access is removed on every system listed, on the dates shown.',
          long: 'Removed by the person named, not left to expire. We do not keep a spare admin account.' }));

    out.push({
      k: 's3',
      short: 'The files are where this page says they are.',
      long: 'You have your own copy of everything handed over. Our working copy goes with the rest of your data.'
    });

    if (d.method === 'none') {
      out.push({ k: 's4',
        short: 'We held none of your data, so there is nothing to hand back.',
        long: 'The work ran on your own accounts. Nothing of yours was copied to ours.' });
    } else if (d.method === 'deleted' || d.method === 'returned') {
      out.push({ k: 's4',
        short: (d.method === 'returned' ? 'Your data was returned to you and then deleted from our systems' : 'Your data was deleted from our systems') +
          (d.on ? ' on ' + fmtDate(d.on) : '') + '.',
        long: 'Deleted from the working copy, the backups we control and the devices we used' +
          (backupDeadline(r) ? '; backup copies fall out by ' + fmtDate(backupDeadline(r)) + '.' : '.') });
    } else if (d.method === 'retained') {
      out.push({ k: 's4',
        short: 'Your data is still with us' + (d.until ? ' until ' + fmtDate(d.until) : ', with no date it goes') + '.',
        long: 'Kept on purpose, for the reason written above, and gone by the date on this page. Ask sooner and it goes sooner.' });
    } else {
      out.push({ k: 's4',
        short: 'Your data goes by ' + (dl ? fmtDate(dl) : 'the date your contract sets') + '.',
        long: 'Returned or deleted by then, and this page gets the date when it happens.' });
    }

    out.push(w.on
      ? { k: 's5',
        short: 'Support and defect repairs end on ' + (w.until ? fmtDate(w.until) : 'a date still to be set') + '.',
        long: (w.covers ? w.covers + '. ' : '') + 'After that date a change is a new project, quoted like any other.' +
          (num(w.reply, 0) > 0 ? ' While it runs, we answer within ' + Math.round(clamp(w.reply, 1, 30)) + ' business days.' : '') }
      : { k: 's5',
        short: 'No support period was included in this project.',
        long: 'The work is handed over as it stands. Anything after this page is a new piece of work, quoted before it starts.' });

    out.push(n.on
      ? { k: 's6',
        short: 'What was confidential stays confidential' + (n.until ? ' until ' + fmtDate(n.until) : ' as your contract says') + '.',
        long: 'Re-confirmed in writing on ' + (n.ack ? fmtDate(n.ack) : 'a date still to be set') + '.' +
          (n.release ? ' ' + n.release + ' can release any part of it.' : '') }
      : { k: 's6',
        short: 'No confidentiality terms carried over from this project.',
        long: 'If your contract has an NDA, it still applies. This page does not release anything it protected.' });

    return out;
  }

  /* What the app says before a certificate goes out. Blunt on purpose. */
  function warnings(r, now) {
    var out = [];
    if (!r) return out;
    var a = r.access || {}, d = r.data || {}, w = r.warranty || {}, n = r.nda || {}, t = r.transfer || {};
    var t0 = today(now);

    if (!String(r.client || '').trim()) out.push('No client name. A close-out the client cannot recognise is not a close-out.');
    if (!String(r.project || '').trim()) out.push('No project name.');
    if (!String(r.brief || '').trim()) out.push('No line saying what the project was. The certificate opens with an empty shelf otherwise.');
    if (!String(r.contact || '').trim()) out.push('No named person at the client. “The client” is a hard thing to confirm with.');
    if (!String(r.reply || '').trim()) out.push('No address to reply to. The page promises a fix window, and there is nowhere to send the message.');
    if (!r.ended) out.push('No end date. Until you set the day the project ended, the register calls this a draft and nothing is counted.');

    /* access */
    var rows = accessRows(r);
    if (a.none && rows.length) out.push('“No access to any system” is ticked and ' + rows.length + ' system' + (rows.length === 1 ? ' is' : 's are') + ' listed. One of the two is wrong.');
    if (!a.none && !rows.length) out.push('No systems listed. Access is the first thing a client asks about after a project ends.');
    rows.forEach(function (x) {
      if (x.removed && !x.on) out.push('“' + (String(x.system || '').trim() || 'A system') + '” is marked revoked with no date.');
    });
    if (!a.none && rows.length && openAccess(r).length) {
      out.push(openAccess(r).length + ' system' + (openAccess(r).length === 1 ? '' : 's') + ' still show access. Remove them, or leave them open knowingly — the certificate prints them as open.');
    }

    /* deliverables */
    var dr = deliverRows(r);
    if (!dr.length) out.push('Nothing in the handover list. Say what you delivered and where it lives now.');
    dr.forEach(function (x) {
      if (x.done && !String(x.where || '').trim()) out.push('“' + (String(x.what || '').trim() || 'An item') + '” is marked handed over with no place it lives. The client will look for it.');
    });
    if (dr.length && dr.some(function (x) { return !x.done; })) out.push(dr.filter(function (x) { return !x.done; }).length + ' item' + (dr.filter(function (x) { return !x.done; }).length === 1 ? '' : 's') + ' in the handover list are not marked delivered.');

    /* transfers */
    if (!t.none && !transferRows(r).length) out.push('Nothing under the transfer, and “nothing moves” is off. Tick it if the domain, the repository and the licences stay with you.');
    if (t.none && transferRows(r).length) out.push('“Nothing moves” is ticked and ' + transferRows(r).length + ' item' + (transferRows(r).length === 1 ? ' is' : 's are') + ' listed.');
    transferRows(r).forEach(function (x) {
      if (x.moved && !String(x.to || '').trim()) out.push('“' + (String(x.what || '').trim() || 'A transfer') + '” is marked moved with no account or owner named.');
    });

    /* data */
    if (!d.method) out.push('No method for their data. Returned, deleted, kept, or none held — the page needs one of them.');
    if ((d.method === 'deleted' || d.method === 'returned') && !d.on) out.push('The data is marked ' + d.method + ' with no date. The date is the whole point of a deletion record.');
    if (d.method === 'retained') out.push('Keeping their data is a decision, not a close-out. Write the date it goes, and why it stayed.');
    if (d.method === 'none' && String(d.what || '').trim()) out.push('“None held” is chosen and there is a description of what was held.');
    if (d.method && d.method !== 'none' && !String(d.what || '').trim()) out.push('No description of what you held. “Their order data and 40 product photos” is the line that makes the rest believable.');
    if (d.method === 'returned' && !String(d.where || '').trim()) out.push('The data was returned, and the page does not say where to. Name the folder, drive or address.');
    if (!(num(r.retention, 0) > 0)) out.push('The contract window is not set. Say how many days after the end date you have.');
    var dl = dataDeadline(r);
    if (dl && (d.method === 'deleted' || d.method === 'returned') && d.on && daysBetween(d.on, dl) < 0) {
      out.push('The data was ' + d.method + ' on ' + fmtDate(d.on) + ', after the ' + Math.round(clamp(r.retention, 0, 365)) + '-day window closed on ' + fmtDate(dl) + '. Say so on the page rather than let it surface later.');
    }
    if (dl && !dataClosed(r) && daysBetween(t0, dl) < 0) out.push('The window closed on ' + fmtDate(dl) + ' and their data is still here. Delete it today, or write down why it stayed.');
    if (d.method === 'retained' && d.until && dl && daysBetween(dl, d.until) > 0) out.push('The date the kept data goes falls after the contract window. Most clients will ask about that.');

    /* support */
    if (w.on && !w.until) out.push('Support and repairs are on with no end date. That is how a three-week fix becomes a year.');
    if (w.on && w.until && r.ended && daysBetween(r.ended, w.until) < 0) out.push('The support period ends before the project did.');
    if (!w.on && w.until) out.push('No support was included, and an end date is set anyway. Untick one.');
    if (!w.on && !w.until && !w.covers) { /* nothing to say */ }

    /* confidentiality */
    if (n.on && !n.ack) out.push('Confidentiality is on with no date you confirmed it still applies. That re-confirmation is the sixth thing this record exists for.');

    /* statements */
    var stats = String(r.stats || '111111');
    if (/0/.test(stats)) out.push('Some of the six statements are switched off. The client page prints them as blanks, which is a strange thing to send.');
    if (n.on && stats.charAt(5) !== '1') out.push('Confidentiality is on and the confidentiality statement is off.');
    if (d.method && d.method !== 'none' && stats.charAt(3) !== '1') out.push('Data is being handed back and the data statement is off.');

    if (num(r.fix, 3) > 5) out.push('A fix window longer than five business days is more than most clients accept, and it weakens the line on the page.');

    var pr = progress(r);
    if (r.issuedAt && pr.done < pr.total) {
      out.push('The certificate went out on ' + fmtDate(r.issuedAt) + ' with ' + (pr.total - pr.done) + ' of the six elements still open. It prints them as open — send it only if you mean to.');
    }
    return out;
  }

  /* ---------------- share-link codec ----------------
     The record travels inside the link fragment: no server, no account.
     'z' + base64url(deflate-raw(JSON)) when CompressionStream exists,
     'p' + base64url(JSON) otherwise. */
  function b64urlEncode(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    var s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function encode(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream === 'function') {
      return new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')))
        .arrayBuffer()
        .then(function (buf) { return 'z' + b64urlEncode(new Uint8Array(buf)); })
        .catch(function () { return 'p' + b64urlEncode(bytes); });
    }
    return Promise.resolve('p' + b64urlEncode(bytes));
  }
  function decode(payload) {
    payload = String(payload || '');
    if (payload.length < 3) return Promise.reject(new Error('empty payload'));
    var tag = payload[0], bytes = b64urlDecode(payload.slice(1));
    if (tag === 'z') {
      if (typeof DecompressionStream !== 'function') return Promise.reject(new Error('no DecompressionStream'));
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')))
        .arrayBuffer()
        .then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
    }
    if (tag !== 'p') return Promise.reject(new Error('unknown payload'));
    return Promise.resolve(JSON.parse(new TextDecoder().decode(bytes)));
  }

  /* ---------------- the certificate ---------------- */
  function tick(on, cls) { return '<span class="r-tick ' + (cls || '') + '" aria-hidden="true">' + (on ? '✓' : '') + '</span>'; }

  function stamp(on, yes, no) { return '<span class="r-word ' + (on ? 'on' : 'off') + '">' + esc(on ? (yes || 'Done') : (no || 'Open')) + '</span>'; }

  function renderCertificate(r) {
    r = r || {};
    var pr = progress(r), st = status(r), c = counts(r);
    var a = r.access || {}, d = r.data || {}, w = r.warranty || {}, n = r.nda || {};
    var dl = dataDeadline(r), bd = backupDeadline(r), fx = fixDays(r);
    var m = method(d.method);
    var h = '';

    h += '<header class="r-head">';
    h += '<div class="r-eyebrow">Project close-out and data handover</div>';
    h += '<h1 class="r-title">' + esc(r.project || 'Untitled project') + '</h1>';
    var meta = [];
    if (r.client) meta.push(esc(r.client));
    if (r.brief) meta.push(esc(r.brief));
    if (r.by) meta.push('prepared by ' + esc(r.by));
    if (meta.length) h += '<div class="r-meta">' + meta.join('<span class="dot">·</span>') + '</div>';
    h += '<div class="r-snap">' + (r.at ? 'Snapshot of this record: ' + esc(fmtDateTime(r.at)) + '. This link keeps showing that version.' :
      'This record was made with CloseProof.') + '</div>';
    h += '</header>';

    h += '<section class="r-hero">';
    h += '<div class="r-herotop"><div class="r-what">The close-out</div>' +
      '<div class="r-stat"><b>' + pr.done + '</b><span>of ' + pr.total + ' elements done</span></div>' +
      '<div class="r-stat"><b>' + (a.none ? '0' : c.access) + '</b><span>' + (a.none ? 'systems given to us' : 'of ' + c.accessTotal + ' systems revoked') + '</span></div>' +
      '<div class="r-stat wide"><b>' + (dataClosed(r) ? (d.method === 'none' ? 'none held' : (d.on ? esc(fmtDate(d.on)) : 'done')) : (dl ? esc(fmtDate(dl)) : 'no date')) + '</b><span>' +
        (d.method === 'none' ? 'your data' : (dataClosed(r) ? 'your data left us' : 'your data goes by')) + '</span></div></div>';
    h += '<p class="r-scope">' + esc(summaryLine(r)) + '</p>';
    h += '<p class="r-fine">' + (r.ended
      ? 'The project ended on ' + esc(fmtDate(r.ended)) + '. Window for your data: ' + Math.round(clamp(r.retention, 0, 365)) + ' days.' +
        (r.issuedAt ? ' Certificate issued ' + esc(fmtDate(r.issuedAt)) + '.' : '') +
        (r.confirmed ? ' You confirmed it on ' + esc(fmtDate(r.confirmed)) + (r.confirmedBy ? ' as ' + esc(r.confirmedBy) : '') + '.' : '')
      : 'The project end date is not set. This page is not a close-out yet.') + '</p>';
    h += '</section>';

    /* the six */
    h += '<section class="r-sec"><h2>The six things a close-out settles</h2><ul class="r-rail">';
    ELEMENTS.forEach(function (e) {
      var on = pr.state[e.k];
      var line = '';
      if (e.k === 'access') line = a.none ? 'none given' : (on ? c.access + ' of ' + c.accessTotal + ' revoked' : openAccess(r).length + ' still open');
      if (e.k === 'deliver') line = c.deliverTotal ? c.deliver + ' of ' + c.deliverTotal + ' handed over' : 'nothing listed';
      if (e.k === 'transfer') line = (r.transfer || {}).none ? 'nothing moves' : (c.transferTotal ? c.transfer + ' of ' + c.transferTotal + ' moved' : 'nothing listed');
      if (e.k === 'data') line = m ? m.short + (d.on ? ' ' + fmtDate(d.on) : '') : 'not recorded';
      if (e.k === 'warranty') line = w.on ? (w.until ? 'to ' + fmtDate(w.until) : 'no end date') : 'none included';
      if (e.k === 'nda') line = n.on ? (n.ack ? 're-confirmed ' + fmtDate(n.ack) : 'not re-confirmed') : 'none carried over';
      h += '<li class="' + (on ? 'on' : 'off') + '">' + tick(on) + '<span><b>' + esc(e.name) + '</b><span>' + esc(line) + '</span></span></li>';
    });
    h += '</ul></section>';

    /* access table */
    h += '<section class="r-sec r-access"><h2>What we could reach, and how it ended</h2>';
    if (a.none) {
      h += '<p class="r-policy">We were never given a password, an admin account or a key to a system of yours. Nothing to revoke.</p>';
    } else if (!c.accessTotal) {
      h += '<p class="r-policy">No system is listed on this record. Ask us for it in writing before you file this page.</p>';
    } else {
      h += '<table class="r-table"><thead><tr><th>System</th><th>Account we used</th><th class="w">Access</th><th class="w">Removed</th></tr></thead><tbody>';
      accessRows(r).forEach(function (x) {
        h += '<tr><td>' + esc(x.system || '—') + '</td><td>' + esc(x.account || '—') + '</td>' +
          '<td class="w">' + stamp(!!x.removed, 'revoked', 'open') + '</td>' +
          '<td class="w nw">' + esc(x.on ? fmtDate(x.on) : (x.removed ? 'no date' : '—')) + '</td></tr>';
      });
      h += '</tbody></table>';
    }
    h += '</section>';

    /* deliverables */
    h += '<section class="r-sec r-deliver"><h2>What you received</h2>';
    if (!c.deliverTotal) {
      h += '<p class="r-policy">No handover is listed on this record.</p>';
    } else {
      h += '<table class="r-table"><thead><tr><th>What</th><th>Where it lives now</th><th class="w">Handed over</th></tr></thead><tbody>';
      deliverRows(r).forEach(function (x) {
        h += '<tr><td>' + esc(x.what || '—') + '</td><td>' + esc(x.where || '—') + '</td>' +
          '<td class="w nw">' + (x.done ? esc(x.on ? fmtDate(x.on) : 'yes') : stamp(false, '', 'open')) + '</td></tr>';
      });
      h += '</tbody></table>';
    }
    h += '</section>';

    /* transfers */
    h += '<section class="r-sec r-transfer"><h2>What moved into your name</h2>';
    if ((r.transfer || {}).none) {
      h += '<p class="r-policy">Nothing moved: the domain, the hosting, the repository and the licences stay with us, as the contract has them.</p>';
    } else if (!c.transferTotal) {
      h += '<p class="r-policy">No transfer is listed on this record.</p>';
    } else {
      h += '<table class="r-table"><thead><tr><th>What</th><th>Kind</th><th>Now with</th><th class="w">Moved</th></tr></thead><tbody>';
      transferRows(r).forEach(function (x) {
        h += '<tr><td>' + esc(x.what || '—') + '</td><td>' + esc(transferKind(x.kind).name) + '</td>' +
          '<td>' + esc(x.to || '—') + '</td><td class="w nw">' + (x.moved ? esc(x.on ? fmtDate(x.on) : 'yes') : stamp(false, '', 'open')) + '</td></tr>';
      });
      h += '</tbody></table>';
    }
    h += '</section>';

    /* data */
    h += '<section class="r-sec r-data"><h2>Your data</h2><div class="r-time four">';
    h += '<div class="r-cell"><div class="r-lab">What we held</div><div class="r-val">' + esc(d.method === 'none' ? 'nothing' : (String(d.what || '').trim() || 'not described')) + '</div></div>';
    h += '<div class="r-cell"><div class="r-lab">What happened</div><div class="r-val">' + esc(m ? m.line : 'not recorded') + '</div></div>';
    h += '<div class="r-cell"><div class="r-lab">' + (d.method === 'retained' ? 'Goes by' : 'Date') + '</div><div class="r-val">' +
      esc(d.method === 'none' ? '—' : (d.method === 'retained' ? (d.until ? fmtDate(d.until) : 'no date') : (d.on ? fmtDate(d.on) : 'no date'))) + '</div></div>';
    h += '<div class="r-cell"><div class="r-lab">Contract window</div><div class="r-val">' + Math.round(clamp(r.retention, 0, 365)) + ' days' +
      (dl ? ' · to ' + esc(fmtDate(dl)) : '') + '</div></div>';
    h += '</div>';
    if (d.method === 'returned' && String(d.where || '').trim()) h += '<p class="r-fine">Returned to: ' + esc(d.where) + '.</p>';
    if (d.method === 'retained' && String(d.why || '').trim()) h += '<p class="r-fine">Why it stayed: ' + esc(d.why) + '.</p>';
    if (bd && d.method !== 'none') h += '<p class="r-fine">Backup copies we control fall out by ' + esc(fmtDate(bd)) + '. Your storage providers keep their own records of deletion at their end.</p>';
    h += '</section>';

    /* support */
    h += '<section class="r-sec r-support"><h2>Support, and when it ends</h2>';
    if (w.on) {
      h += '<div class="r-time four">';
      h += '<div class="r-cell"><div class="r-lab">Last day</div><div class="r-val">' + esc(w.until ? fmtDate(w.until) : 'not set') + '</div></div>';
      h += '<div class="r-cell"><div class="r-lab">Covers</div><div class="r-val">' + esc(String(w.covers || '').trim() || 'defects in what was delivered') + '</div></div>';
      h += '<div class="r-cell"><div class="r-lab">Answer within</div><div class="r-val">' + (num(w.reply, 0) > 0 ? Math.round(clamp(w.reply, 1, 30)) + ' business days' : 'not stated') + '</div></div>';
      h += '<div class="r-cell"><div class="r-lab">After that</div><div class="r-val">a new project, quoted first</div></div>';
      h += '</div>';
    } else {
      h += '<p class="r-policy">No support or defect period was included. The work is handed over as it stands.</p>';
    }
    h += '</section>';

    /* nda */
    h += '<section class="r-sec r-nda"><h2>What stays confidential</h2>';
    h += n.on
      ? '<p class="r-policy">Confidentiality still applies' + (n.until ? ' until ' + esc(fmtDate(n.until)) : ', for as long as your contract says') +
        '. Re-confirmed in writing' + (n.ack ? ' on ' + esc(fmtDate(n.ack)) : '') + '. ' +
        (n.release ? esc(n.release) + ' can release any part of it.' : 'Ask us in writing to release any part of it.') +
        (String(n.what || '').trim() ? ' In scope: ' + esc(n.what) + '.' : '') + '</p>'
      : '<p class="r-policy">No confidentiality terms carried over from this project. If your contract has an NDA, it still applies, and this page does not release anything it protected.</p>';
    h += '</section>';

    /* statements */
    var stats = String(r.stats || '111111');
    var S = statements(r);
    h += '<section class="r-sec r-claims-sec"><h2>What this page puts in writing</h2><ul class="r-claims">';
    S.forEach(function (s, i) {
      var on = stats.charAt(i) === '1';
      h += '<li class="' + (on ? 'on' : 'off') + '">' + tick(on) + '<span><b>' + esc(s.short) + '</b>' +
        (on ? '<span class="r-adet">' + esc(s.long) + '</span>'
          : '<span class="r-adet blank">Not part of this record. Ask us about it before you reply.</span>') + '</span></li>';
    });
    h += '</ul><p class="r-fine">Something on this page wrong? Write to us and it is fixed within ' + fx + ' business day' + (fx === 1 ? '' : 's') + ', then written back here.</p></section>';

    if (r.note) {
      h += '<section class="r-sec r-note"><h2>A note from us</h2><p>' + esc(r.note).replace(/\n/g, '<br>') + '</p></section>';
    }

    if ((r.log || []).length) {
      h += '<section class="r-sec r-history"><h2>What happened, in order <span class="r-n">' + r.log.length + '</span></h2><ul class="r-log">';
      r.log.forEach(function (g) {
        h += '<li><span class="d">' + esc(fmtDate(g[0]) || '—') + '</span><span class="t">' + esc(g[1] || '') + '</span></li>';
      });
      h += '</ul><p class="r-fine">Kept by us as the project closed, so this page can be checked against what actually happened.</p></section>';
    }

    h += '<section class="r-sec r-not"><h2>What this page is not</h2><ul class="r-notlist">' +
      '<li>Not a contract and not legal advice. Your agreement is the agreement; this page records what we did under it.</li>' +
      '<li>Not a deletion certificate from a storage provider. It says what we deleted and when; the providers keep their own record at their end.</li>' +
      '<li>Not an audit. Every line was written by us from what we did, and no third party checked it.</li>' +
      '<li>Not an e-signature. Your confirmation is a dated line you can keep; the signed contract is a separate document.</li>' +
      '<li>Not a notification. There is no server behind this page, so nothing reaches us until you send the line back yourself.</li>' +
      '</ul></section>';

    h += '<footer class="r-foot"><span>' + (r.by ? 'Prepared by ' + esc(r.by) : 'Prepared with CloseProof') + '</span>' +
      '<span>' + (r.reply ? 'Reply to ' + esc(r.reply) : 'CloseProof') + '</span>' +
      '<span>' + (r.bf ? 'Made with CloseProof · free plan' : 'CloseProof') + '</span>' +
      ((r.log || []).length ? '<span class="r-histnote">Dated history: ' + r.log.length + ' line' +
        (r.log.length === 1 ? '' : 's') + ', in the link and on request. The sheet carries the close-out.</span>' : '') +
      '</footer>';
    if (r.bf) h += '<div class="r-wm" aria-hidden="true">CLOSEPROOF · FREE PLAN</div>';
    return h;
  }

  window.CP = {
    esc: esc, uid: uid, num: num, clamp: clamp,
    fmtDate: fmtDate, fmtDateTime: fmtDateTime, today: today, addDays: addDays, daysBetween: daysBetween,
    ELEMENTS: ELEMENTS, SYSTEMS: SYSTEMS, TRANSFER_KINDS: TRANSFER_KINDS, METHODS: METHODS,
    method: method, methodName: methodName, transferKind: transferKind,
    accessRows: accessRows, deliverRows: deliverRows, transferRows: transferRows, openAccess: openAccess,
    accessDone: accessDone, deliverDone: deliverDone, transferDone: transferDone,
    dataDone: dataDone, warrantyDone: warrantyDone, ndaDone: ndaDone,
    setDone: setDone, progress: progress, elementState: elementState,
    dataDeadline: dataDeadline, backupDeadline: backupDeadline, dataClosed: dataClosed, fixDays: fixDays,
    status: status, needsAttention: needsAttention, counts: counts, summaryLine: summaryLine, firstOpen: firstOpen,
    statements: statements, warnings: warnings, warningList: warnings,
    encode: encode, decode: decode, renderCertificate: renderCertificate
  };
})();
