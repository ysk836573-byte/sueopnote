(function () {
  'use strict';

  var STORE_KEY = 'sueopnote.v1';
  var SUBJECTS = ['공통수학1', '공통수학2', '물리학', '화학'];
  var CUR = window.CURRICULUM || {};

  // ---------- 저장소 ----------
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE_KEY));
      if (d && Array.isArray(d.students) && Array.isArray(d.records)) return d;
    } catch (e) {}
    return { students: [], records: [] };
  }
  var db = load();
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(db));
      return true;
    } catch (e) {
      toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', true);
      return false;
    }
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function student(id) {
    for (var i = 0; i < db.students.length; i++) if (db.students[i].id === id) return db.students[i];
    return null;
  }
  function recordsOf(sid) {
    return db.records
      .filter(function (r) { return r.studentId === sid; })
      .sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }

  // ---------- 유틸 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function today(offsetDays) {
    var d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function clean(s) { return String(s || '').trim().replace(/\s+/g, ' '); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(s) {
    var p = (s || '').split('-');
    if (p.length !== 3) return s || '';
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '월 ' + (+p[2]) + '일 (' + '일월화수목금토'[d.getDay()] + ')';
  }
  var toastTimer;
  function toast(msg, isError) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast show' + (isError ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 1800);
  }
  var $app = document.getElementById('app');

  // ---------- 라우팅 ----------
  // 완료한 숙제 중 날짜가 7일보다 더 지난 기록은 영구 삭제 (완료 안 한 숙제는 절대 지우지 않음)
  function purgeOldDone() {
    var weekAgo = today(-7);
    var before = db.records.length;
    db.records = db.records.filter(function (r) { return !(r.done && r.date < weekAgo); });
    if (db.records.length !== before) save();
  }

  function route() {
    purgeOldDone();
    var h = location.hash.replace(/^#\/?/, '').split('/');
    if (h[0] === 's' && student(h[1])) {
      if (h[2] === 'units') renderUnits(student(h[1]));
      else renderStudent(student(h[1]));
    } else {
      renderHome();
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  document.getElementById('backBtn').addEventListener('click', function () {
    var h = location.hash.split('/');
    if (h[2] === 'units') location.hash = '#/s/' + h[1];
    else location.hash = '#/';
  });
  function setHeader(title, sub, back) {
    document.getElementById('title').textContent = title;
    document.getElementById('subtitle').textContent = sub || '';
    document.getElementById('backBtn').hidden = !back;
    document.title = title === '수업노트' ? '수업노트' : title + ' · 수업노트';
  }

  // ---------- 홈: 학생 목록 ----------
  function unitProgress(st) {
    var total = 0, done = 0, checked = st.checked || {};
    (CUR[st.subject] || []).forEach(function (b) {
      b.mids.forEach(function (m) {
        m.smalls.forEach(function (x) { total++; if (checked[x.id]) done++; });
      });
    });
    return { total: total, done: done };
  }

  function renderHome() {
    setHeader('수업노트', '', false);
    var list = db.students.slice().sort(function (a, b) {
      return a.nickname.localeCompare(b.nickname, 'ko'); // 가나다순
    });
    var html = '<section class="home">';
    if (list.length) {
      html += '<h2 class="section-title">학생을 선택하세요</h2><ul class="student-list">';
      list.forEach(function (st) {
        var p = unitProgress(st);
        html += '<li><a class="student-card" href="#/s/' + st.id + '">' +
          '<span class="avatar">' + esc(st.nickname.charAt(0)) + '</span>' +
          '<span class="student-main"><strong>' + esc(st.nickname) + '</strong>' +
          '<span class="meta"><span class="chip">' + esc(st.subject) + '</span>' +
          '</span></span>' +
          '<span class="progress-mini" title="단원 진도">' + p.done + '/' + p.total + '</span>' +
          '<span class="go">기록 ›</span></a></li>';
      });
      html += '</ul>';
    } else {
      html += '<div class="empty"><p>아직 학생이 없어요.</p><p>아래에서 첫 학생을 추가해 주세요.</p></div>';
    }
    html += '<form id="addForm" class="card add-form" autocomplete="off">' +
      '<h2 class="section-title">학생 추가</h2>' +
      '<label class="field"><span>이름</span><input id="nick" name="nick" maxlength="20" required></label>' +
      '<fieldset class="field"><legend>과목 (하나 선택)</legend><div class="subject-grid">' +
      SUBJECTS.map(function (s, i) {
        return '<label class="subject-opt"><input type="radio" name="subject" value="' + s + '"' + (i === 0 ? ' checked' : '') + '><span>' + s + '</span></label>';
      }).join('') +
      '</div></fieldset>' +
      '<button class="btn primary big" type="submit">학생 추가</button></form>';
    html += '</section>';
    $app.innerHTML = html;

    document.getElementById('addForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var nick = clean(document.getElementById('nick').value);
      var subj = (this.querySelector('input[name=subject]:checked') || {}).value;
      if (!nick) { toast('이름을 입력해 주세요.', true); return; }
      if (SUBJECTS.indexOf(subj) < 0) { toast('과목을 선택해 주세요.', true); return; }
      var st = { id: uid(), nickname: nick, subject: subj, checked: {}, createdAt: Date.now() };
      db.students.push(st);
      if (save()) {
        toast('‘' + nick + '’ 학생을 추가했어요.');
        location.hash = '#/s/' + st.id;
      }
    });
  }

  // ---------- 숙제 표시: "쎈 p.52 3~6번", "p.52 3번 ~ p.53 6번" ----------
  function formatHw(h) {
    function pg(p) { return p ? 'p.' + p : ''; }
    function no(n) { return n ? n + '번' : ''; }
    function join(a, b) { return [a, b].filter(Boolean).join(' '); }
    var start = join(pg(h.sp), no(h.sn));
    var range = start;
    if (h.ep || h.en) {
      var samePage = !h.ep || h.ep === h.sp;
      if (samePage && h.sn && h.en) range = join(pg(h.sp), h.sn + '~' + h.en + '번');
      else if (samePage && !h.en) range = start;
      else if (samePage) range = start + ' ~ ' + no(h.en);
      else range = start + ' ~ ' + join(pg(h.ep), no(h.en));
    }
    return join(h.book, range);
  }

  // ---------- 학생 화면: 숙제 기록 ----------
  var editingId = null; // 수정 중인 기록 id

  function renderStudent(st) {
    setHeader(st.nickname, st.subject, true);
    var recs = recordsOf(st.id);
    // 지난 숙제: 오늘 이전 날짜의 숙제 전부 (기기 현지 날짜 기준).
    // 완료 안 한 숙제는 오래돼도 계속 보이고, 완료한 숙제는 7일이 지나면 purgeOldDone()이 지웁니다.
    var todayStr = today();
    var pastHw = recs.filter(function (r) { return r.date < todayStr && clean(r.homework); });
    var p = unitProgress(st);
    var editing = editingId ? db.records.filter(function (r) { return r.id === editingId; })[0] : null;
    if (editing && editing.studentId !== st.id) { editing = null; editingId = null; }
    // 수정할 때는 저장된 값, 새로 쓸 때(저장·수정 직후 포함)는 날짜=오늘, 나머지 칸은 비움
    var h = editing ? (editing.hw || { book: editing.homework || '' }) : {}; // 예전 자유 입력 숙제는 교재 칸에 그대로
    var f = { date: editing ? editing.date : today() };
    function num(id, label, val) {
      return '<label class="mini"><input type="text" inputmode="numeric" id="' + id + '" value="' + esc(val || '') + '" aria-label="' + label + '"><span>' + (label.indexOf('페이지') >= 0 ? '쪽' : '번') + '</span></label>';
    }

    var html = '<section class="student">';
    html += '<div class="student-tabs"><span class="tab active">수업 기록</span>' +
      '<a class="tab" href="#/s/' + st.id + '/units">단원 체크리스트 <b>' + p.done + '/' + p.total + '</b></a></div>';

    html += '<div class="layout">';
    // 왼쪽: 지난 숙제 + 입력폼
    html += '<div class="col">';
    html += '<div class="last-hw card"><span class="label">지난 숙제</span>';
    if (!pastHw.length) html += '<p class="muted">지난 숙제가 없어요.</p>';
    else {
      html += '<ul class="past-list">';
      pastHw.forEach(function (r) {
        html += '<li class="past' + (r.done ? ' done' : '') + '" data-id="' + r.id + '">' +
          '<span class="past-date">' + esc(fmtDate(r.date)) + '</span>' +
          '<span class="past-hw">' + esc(r.homework) + '</span>' +
          '<button type="button" class="btn tiny status ' + (r.done ? 'is-done' : 'is-todo') + '" data-act="done" aria-pressed="' + !!r.done + '">' + (r.done ? '완료' : '미완') + '</button></li>';
      });
      html += '</ul>';
    }
    html += '</div>';

    html += '<form id="recForm" class="card rec-form" autocomplete="off">' +
      '<h2 class="section-title">' + (editing ? '숙제 수정' : '오늘 숙제 기록') + '</h2>' +
      '<label class="field"><span>날짜</span><input type="date" id="fDate" value="' + esc(f.date) + '" required></label>' +
      '<label class="field"><span>교재</span><input type="text" id="fBook" maxlength="40" value="' + esc(h.book) + '"></label>' +
      '<div class="field"><span>페이지와 번호</span>' +
      '<div class="range"><div class="range-row"><b class="range-label">부터</b>' + num('fSp', '시작 페이지', h.sp) + num('fSn', '시작 번호', h.sn) + '</div>' +
      '<div class="range-row"><b class="range-label">~ 까지</b>' + num('fEp', '끝 페이지', h.ep) + num('fEn', '끝 번호', h.en) + '</div></div>' +
      '</div>' +
      '<div class="form-actions">' +
      (editing ? '<button type="button" id="cancelEdit" class="btn ghost">취소</button>' : '') +
      '<button type="submit" class="btn primary big">' + (editing ? '수정 저장' : '저장') + '</button></div>' +
      '</form>';
    html += '</div>';

    // 오른쪽: 기록 목록
    html += '<div class="col">';

    if (recs.length) {
      html += '<div class="card"><ul class="rec-list">';
      recs.forEach(function (r) {
        // 목록에는 날짜, 숙제, 수정, 삭제만 (예전 수업 내용·막힌 부분은 저장만 되어 있음)
        html += '<li class="rec' + (r.id === editingId ? ' editing' : '') + '" data-id="' + r.id + '">' +
          '<div class="rec-date">' + esc(fmtDate(r.date)) + '</div>' +
          '<div class="rec-hw">' + (clean(r.homework) ? esc(r.homework) : '<span class="muted">숙제 없음</span>') + '</div>' +
          '<div class="rec-actions">' +
          '<button type="button" class="btn tiny" data-act="edit">수정</button>' +
          '<button type="button" class="btn tiny danger" data-act="del">삭제</button></div></li>';
      });
      html += '</ul></div>';
    }
    html += '<button type="button" id="delStudent" class="btn link danger">이 학생과 기록 모두 삭제</button>';
    html += '</div></div></section>';
    $app.innerHTML = html;

    var form = document.getElementById('recForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      function v(id) { return clean(document.getElementById(id).value); }
      var hw = { book: v('fBook'), sp: v('fSp'), sn: v('fSn'), ep: v('fEp'), en: v('fEn') };
      if ((hw.ep || hw.en) && !hw.sp && !hw.sn) {
        toast('잘못된 입력이에요. ‘부터’를 먼저 입력해 주세요.', true);
        document.getElementById('fSp').focus();
        return;
      }
      if (!hw.book && !hw.sp && !hw.sn) {
        toast('교재나 페이지·번호를 입력해 주세요.', true);
        document.getElementById('fBook').focus();
        return;
      }
      var date = document.getElementById('fDate').value || today();
      var rec;
      if (editing) {
        rec = editing; // 예전 기록의 수업 내용·막힌 부분은 그대로 둡니다.
        rec.updatedAt = Date.now();
      } else {
        rec = { id: uid(), studentId: st.id, createdAt: Date.now(), content: '', stuck: '' };
        db.records.push(rec);
      }
      rec.date = date; rec.hw = hw; rec.homework = formatHw(hw);
      if (!save()) return;
      var wasEditing = !!editing;
      editingId = null;
      renderStudent(st);
      toast(wasEditing ? '수정했어요.' : '저장했어요.');
    });
    var cancel = document.getElementById('cancelEdit');
    if (cancel) cancel.addEventListener('click', function () { editingId = null; renderStudent(st); });

    var pastList = $app.querySelector('.past-list');
    if (pastList) pastList.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act=done]');
      if (!btn) return;
      var id = btn.closest('.past').getAttribute('data-id');
      var rec = db.records.filter(function (r) { return r.id === id; })[0];
      if (!rec) return;
      rec.done = !rec.done;
      if (save()) { renderStudent(st); toast(rec.done ? '완료했어요.' : '완료를 취소했어요.'); }
    });

    $app.querySelector('.rec-list') && $app.querySelector('.rec-list').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = btn.closest('.rec').getAttribute('data-id');
      var rec = db.records.filter(function (r) { return r.id === id; })[0];
      if (!rec) return;
      var act = btn.getAttribute('data-act');
      if (act === 'edit') {
        editingId = id;
        renderStudent(st);
        var fc = document.getElementById('recForm');
        fc.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (act === 'del') {
        if (!confirm(fmtDate(rec.date) + ' 기록을 삭제할까요?')) return;
        db.records = db.records.filter(function (r) { return r.id !== id; });
        if (editingId === id) editingId = null;
        if (save()) { renderStudent(st); toast('삭제했어요.'); }
      }
    });

    document.getElementById('delStudent').addEventListener('click', function () {
      if (!confirm('‘' + st.nickname + '’ 학생과 모든 수업 기록, 체크리스트를 삭제할까요?')) return;
      db.students = db.students.filter(function (s) { return s.id !== st.id; });
      db.records = db.records.filter(function (r) { return r.studentId !== st.id; });
      if (save()) { toast('삭제했어요.'); location.hash = '#/'; }
    });
  }

  // ---------- 단원 체크리스트 ----------
  function renderUnits(st) {
    setHeader(st.nickname, st.subject + ' 단원 체크리스트', true);
    st.checked = st.checked || {};
    var bigs = CUR[st.subject] || [];
    var html = '<section class="units">';
    html += '<div class="student-tabs"><a class="tab" href="#/s/' + st.id + '">수업 기록</a>' +
      '<span class="tab active">단원 체크리스트 <b id="totalProg"></b></span></div>';
    html += '<div class="card unit-summary"><div class="bar"><i id="totalBar"></i></div></div>';
    bigs.forEach(function (b) {
      // 전부 체크됐거나 전부 안 된 대단원은 접힌 채로 시작, 일부만 체크된 대단원은 펼침
      var bt = 0, bd = 0;
      b.mids.forEach(function (m) { m.smalls.forEach(function (x) { bt++; if (st.checked[x.id]) bd++; }); });
      var startOpen = bd > 0 && bd < bt;
      html += '<div class="card big-unit' + (startOpen ? '' : ' closed') + '" data-big="' + b.id + '"><div class="big-head">' +
        '<label class="chk big"><input type="checkbox" data-level="big" data-id="' + b.id + '"><span>' + esc(b.name) + '</span></label>' +
        '<span class="count" data-count="' + b.id + '"></span>' +
        '<button type="button" class="fold" aria-expanded="' + startOpen + '" aria-label="접기/펼치기">▾</button></div><div class="big-body">';
      b.mids.forEach(function (m) {
        html += '<div class="mid-unit"><label class="chk mid"><input type="checkbox" data-level="mid" data-id="' + m.id + '"><span>' + esc(m.name) + '</span></label>' +
          '<span class="count" data-count="' + m.id + '"></span><ul class="small-list">';
        m.smalls.forEach(function (x) {
          html += '<li><label class="chk small"><input type="checkbox" data-level="small" data-id="' + x.id + '"' + (st.checked[x.id] ? ' checked' : '') + '>' +
            '<span>' + esc(x.name) + '</span></label></li>';
        });
        html += '</ul></div>';
      });
      html += '</div></div>';
    });
    html += '</section>';
    $app.innerHTML = html;

    function smallsUnder(level, id) {
      var out = [];
      bigs.forEach(function (b) {
        b.mids.forEach(function (m) {
          m.smalls.forEach(function (x) {
            if (level === 'small' ? x.id === id : level === 'mid' ? m.id === id : b.id === id) out.push(x.id);
          });
        });
      });
      return out;
    }
    function refresh() {
      var all = 0, done = 0;
      bigs.forEach(function (b) {
        var bt = 0, bd = 0;
        b.mids.forEach(function (m) {
          var mt = m.smalls.length, md = 0;
          m.smalls.forEach(function (x) { if (st.checked[x.id]) md++; });
          setBox('mid', m.id, md, mt);
          bt += mt; bd += md;
        });
        setBox('big', b.id, bd, bt);
        all += bt; done += bd;
      });
      document.getElementById('totalProg').textContent = done + '/' + all;
      document.getElementById('totalBar').style.width = (all ? Math.round(done / all * 100) : 0) + '%';
    }
    function setBox(level, id, d, t) {
      var cb = $app.querySelector('input[data-level="' + level + '"][data-id="' + id + '"]');
      cb.checked = t > 0 && d === t;
      cb.indeterminate = d > 0 && d < t;
      var c = $app.querySelector('[data-count="' + id + '"]');
      c.textContent = d + '/' + t;
      c.classList.toggle('done', t > 0 && d === t);
    }
    var sec = $app.querySelector('.units');
    sec.addEventListener('click', function (e) {
      var f = e.target.closest('.fold');
      if (!f) return;
      var card = f.closest('.big-unit');
      var closed = card.classList.toggle('closed');
      f.setAttribute('aria-expanded', String(!closed));
    });
    sec.addEventListener('change', function (e) {
      var cb = e.target;
      if (!cb.matches || !cb.matches('input[type=checkbox][data-level]')) return;
      var ids = smallsUnder(cb.getAttribute('data-level'), cb.getAttribute('data-id'));
      ids.forEach(function (id) {
        if (cb.checked) st.checked[id] = true; else delete st.checked[id];
        var s = $app.querySelector('input[data-level="small"][data-id="' + id + '"]');
        if (s) s.checked = cb.checked;
      });
      save();
      refresh();
    });
    refresh();
  }

  route();

  // ---------- 서비스 워커 (오프라인, 홈 화면 앱) ----------
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
