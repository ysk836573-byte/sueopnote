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
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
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

  // ---------- 카톡 초안 (입력값만 사용하는 문장 템플릿) ----------
  // 받침 여부: true / false / null(판단 불가)
  function hasBatchim(word) {
    var s = String(word).replace(/[\s)\]}.,!?'"”’~·]+$/, '');
    if (!s) return null;
    var ch = s.charAt(s.length - 1);
    var code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    if (/[0-9]/.test(ch)) return '013678'.indexOf(ch) >= 0; // 영 일 삼 육 칠 팔
    if (/[a-zA-Z]/.test(ch)) return /[lmnLMN]/.test(ch) ? true : null;
    return null;
  }
  function josa(word, withB, withoutB) {
    var b = hasBatchim(word);
    if (b === null) return withB + '(' + withoutB + ')';
    return b ? withB : withoutB;
  }
  function isSentence(s) {
    return /[.!?。]$|[다요죠]$/.test(s.trim());
  }
  function clean(s) { return String(s || '').trim().replace(/\s+/g, ' '); }
  function endSentence(s) {
    s = s.trim();
    return /[.!?。]$/.test(s) ? s : s + '.';
  }

  function makeDraft(r) {
    var content = clean(r.content);
    var stuck = clean(r.stuck);
    var hw = clean(r.homework);
    var lines = [];
    lines.push('안녕하세요. ' + fmtDate(r.date).replace(/ \(.\)$/, '') + ' 수업 내용 안내드립니다.');

    var body = [];
    if (content) {
      if (isSentence(content)) body.push(endSentence(content));
      else body.push('오늘은 ' + content + josa(content, '을', '를') + ' 공부했습니다.');
    }
    if (stuck) {
      if (isSentence(stuck)) body.push(endSentence(stuck));
      else {
        var s = /부분$/.test(stuck) ? stuck : stuck + ' 부분';
        body.push(s + '을 함께 연습했습니다.');
      }
    }
    if (hw) {
      if (isSentence(hw)) body.push(endSentence(hw));
      else if (/(번|쪽|문제|문항|페이지|p)$/i.test(hw)) body.push('다음 시간까지는 ' + hw + josa(hw, '을', '를') + ' 풀어오기로 했습니다.');
      else body.push('다음 시간까지는 ' + hw + josa(hw, '을', '를') + ' 해 오기로 했습니다.');
    }
    lines.push(body.join(' '));
    lines.push('감사합니다.');
    return lines.join('\n\n');
  }

  // ---------- 라우팅 ----------
  function route() {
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
      var ra = recordsOf(a.id)[0], rb = recordsOf(b.id)[0];
      var ka = ra ? ra.date + ra.createdAt : '', kb = rb ? rb.date + rb.createdAt : '';
      if (ka !== kb) return ka < kb ? 1 : -1;
      return a.createdAt - b.createdAt;
    });
    var html = '<section class="home">';
    html += '<p class="notice">기록은 이 브라우저에만 저장돼요. 실제 이름 대신 별명을 써 주세요.</p>';
    if (list.length) {
      html += '<h2 class="section-title">학생을 선택하세요</h2><ul class="student-list">';
      list.forEach(function (st) {
        var last = recordsOf(st.id)[0];
        var p = unitProgress(st);
        html += '<li><a class="student-card" href="#/s/' + st.id + '">' +
          '<span class="avatar">' + esc(st.nickname.charAt(0)) + '</span>' +
          '<span class="student-main"><strong>' + esc(st.nickname) + '</strong>' +
          '<span class="meta"><span class="chip">' + esc(st.subject) + '</span> ' +
          (last ? '최근 수업 ' + esc(fmtDate(last.date)) : '아직 기록 없음') + '</span></span>' +
          '<span class="progress-mini" title="단원 진도">' + p.done + '/' + p.total + '</span>' +
          '<span class="go">기록 ›</span></a></li>';
      });
      html += '</ul>';
    } else {
      html += '<div class="empty"><p>아직 학생이 없어요.</p><p>아래에서 별명으로 첫 학생을 추가해 주세요.</p></div>';
    }
    html += '<form id="addForm" class="card add-form" autocomplete="off">' +
      '<h2 class="section-title">학생 추가</h2>' +
      '<label class="field"><span>별명</span><input id="nick" name="nick" maxlength="20" placeholder="예: 화목 A, 민트" required></label>' +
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
      if (!nick) { toast('별명을 입력해 주세요.', true); return; }
      if (SUBJECTS.indexOf(subj) < 0) { toast('과목을 선택해 주세요.', true); return; }
      var st = { id: uid(), nickname: nick, subject: subj, checked: {}, createdAt: Date.now() };
      db.students.push(st);
      if (save()) {
        toast('‘' + nick + '’ 학생을 추가했어요.');
        location.hash = '#/s/' + st.id;
      }
    });
  }

  // ---------- 학생 화면: 수업 기록 + 초안 ----------
  var editingId = null; // 수정 중인 기록 id
  var currentRecordId = null; // 초안이 연결된 기록 id

  function renderStudent(st) {
    setHeader(st.nickname, st.subject, true);
    var recs = recordsOf(st.id);
    var lastHw = null;
    for (var i = 0; i < recs.length; i++) if (clean(recs[i].homework)) { lastHw = recs[i]; break; }
    var p = unitProgress(st);
    var editing = editingId ? db.records.filter(function (r) { return r.id === editingId; })[0] : null;
    if (editing && editing.studentId !== st.id) { editing = null; editingId = null; }
    var f = editing || { date: today(), content: '', stuck: '', homework: '' };

    var html = '<section class="student">';
    html += '<div class="student-tabs"><span class="tab active">수업 기록</span>' +
      '<a class="tab" href="#/s/' + st.id + '/units">단원 체크리스트 <b>' + p.done + '/' + p.total + '</b></a></div>';

    html += '<div class="layout">';
    // 왼쪽: 지난 숙제 + 입력폼
    html += '<div class="col">';
    html += '<div class="last-hw card">' + (lastHw
      ? '<span class="label">지난 숙제 · ' + esc(fmtDate(lastHw.date)) + '</span><p>' + esc(lastHw.homework) + '</p>'
      : '<span class="label">지난 숙제</span><p class="muted">기록된 숙제가 없어요.</p>') + '</div>';

    html += '<form id="recForm" class="card rec-form" autocomplete="off">' +
      '<h2 class="section-title">' + (editing ? '기록 수정' : '오늘 수업 기록') + '</h2>' +
      '<label class="field"><span>날짜</span><input type="date" id="fDate" value="' + esc(f.date) + '" required></label>' +
      '<label class="field"><span>오늘 수업 내용 <em>필수</em></span><textarea id="fContent" rows="2" placeholder="예: 이차함수의 최대·최소">' + esc(f.content) + '</textarea></label>' +
      '<label class="field"><span>막힌 부분</span><textarea id="fStuck" rows="2" placeholder="예: 정의역이 제한된 문제에서 꼭짓점과 구간의 양 끝값을 비교하는">' + esc(f.stuck) + '</textarea></label>' +
      '<label class="field"><span>다음 숙제</span><textarea id="fHw" rows="2" placeholder="예: 교재 52쪽 3~6번">' + esc(f.homework) + '</textarea></label>' +
      '<div class="form-actions">' +
      (editing ? '<button type="button" id="cancelEdit" class="btn ghost">취소</button>' : '') +
      '<button type="submit" class="btn primary big">' + (editing ? '수정 저장' : '저장하고 초안 만들기') + '</button></div>' +
      '</form>';
    html += '</div>';

    // 오른쪽: 초안 + 기록 목록
    html += '<div class="col">';
    html += '<div id="draftBox" class="card draft" hidden>' +
      '<div class="draft-head"><h2 class="section-title">카톡 초안</h2><span id="draftFor" class="muted small"></span></div>' +
      '<textarea id="draft" rows="8" aria-label="카톡 초안"></textarea>' +
      '<div class="form-actions"><button type="button" id="regen" class="btn ghost">입력값으로 다시 만들기</button>' +
      '<button type="button" id="copyBtn" class="btn primary big">복사하기</button></div>' +
      '<p class="muted small">입력한 내용만으로 만든 초안이에요. 고친 내용은 자동으로 저장돼요.</p></div>';

    html += '<div class="card"><h2 class="section-title">수업 기록 <span class="muted small">최신순 · ' + recs.length + '개</span></h2>';
    if (!recs.length) html += '<p class="muted">아직 기록이 없어요.</p>';
    else {
      html += '<ul class="rec-list">';
      recs.forEach(function (r) {
        html += '<li class="rec' + (r.id === editingId ? ' editing' : '') + '" data-id="' + r.id + '">' +
          '<div class="rec-date">' + esc(fmtDate(r.date)) + '</div>' +
          '<div class="rec-body"><p><b>내용</b> ' + esc(r.content) + '</p>' +
          (clean(r.stuck) ? '<p><b>막힌 부분</b> ' + esc(r.stuck) + '</p>' : '') +
          (clean(r.homework) ? '<p><b>숙제</b> ' + esc(r.homework) + '</p>' : '') + '</div>' +
          '<div class="rec-actions">' +
          '<button type="button" class="btn small" data-act="draft">초안</button>' +
          '<button type="button" class="btn small" data-act="edit">수정</button>' +
          '<button type="button" class="btn small danger" data-act="del">삭제</button></div></li>';
      });
      html += '</ul>';
    }
    html += '</div>';
    html += '<button type="button" id="delStudent" class="btn link danger">이 학생과 기록 모두 삭제</button>';
    html += '</div></div></section>';
    $app.innerHTML = html;

    var form = document.getElementById('recForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {
        date: document.getElementById('fDate').value || today(),
        content: document.getElementById('fContent').value.trim(),
        stuck: document.getElementById('fStuck').value.trim(),
        homework: document.getElementById('fHw').value.trim()
      };
      if (!data.content) {
        toast('오늘 수업 내용을 입력해 주세요.', true);
        document.getElementById('fContent').focus();
        return;
      }
      var rec;
      if (editing) {
        rec = editing;
        rec.date = data.date; rec.content = data.content; rec.stuck = data.stuck; rec.homework = data.homework;
        rec.updatedAt = Date.now();
      } else {
        rec = { id: uid(), studentId: st.id, createdAt: Date.now() };
        rec.date = data.date; rec.content = data.content; rec.stuck = data.stuck; rec.homework = data.homework;
        db.records.push(rec);
      }
      rec.draft = makeDraft(rec);
      if (!save()) return;
      var wasEditing = !!editing;
      editingId = null;
      currentRecordId = rec.id;
      renderStudent(st);
      showDraft(rec, true);
      toast(wasEditing ? '수정했어요.' : '저장했어요.');
    });
    var cancel = document.getElementById('cancelEdit');
    if (cancel) cancel.addEventListener('click', function () { editingId = null; renderStudent(st); });

    $app.querySelector('.rec-list') && $app.querySelector('.rec-list').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var id = btn.closest('.rec').getAttribute('data-id');
      var rec = db.records.filter(function (r) { return r.id === id; })[0];
      if (!rec) return;
      var act = btn.getAttribute('data-act');
      if (act === 'draft') { showDraft(rec, true); }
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
        if (currentRecordId === id) currentRecordId = null;
        if (save()) { renderStudent(st); toast('삭제했어요.'); }
      }
    });

    document.getElementById('delStudent').addEventListener('click', function () {
      if (!confirm('‘' + st.nickname + '’ 학생과 모든 수업 기록, 체크리스트를 삭제할까요?')) return;
      db.students = db.students.filter(function (s) { return s.id !== st.id; });
      db.records = db.records.filter(function (r) { return r.studentId !== st.id; });
      if (save()) { toast('삭제했어요.'); location.hash = '#/'; }
    });

    // 초안 영역 이벤트
    var draftEl = document.getElementById('draft');
    draftEl.addEventListener('input', function () {
      var rec = db.records.filter(function (r) { return r.id === currentRecordId; })[0];
      if (rec) { rec.draft = draftEl.value; save(); }
    });
    document.getElementById('regen').addEventListener('click', function () {
      var rec = db.records.filter(function (r) { return r.id === currentRecordId; })[0];
      if (!rec) return;
      rec.draft = makeDraft(rec);
      draftEl.value = rec.draft;
      save();
      toast('초안을 다시 만들었어요.');
    });
    document.getElementById('copyBtn').addEventListener('click', function () {
      copyText(draftEl.value, draftEl);
    });

    // 이전에 보던 초안 유지
    if (currentRecordId) {
      var cr = db.records.filter(function (r) { return r.id === currentRecordId && r.studentId === st.id; })[0];
      if (cr) showDraft(cr, false);
    }
  }

  function showDraft(rec, scroll) {
    currentRecordId = rec.id;
    var box = document.getElementById('draftBox');
    if (!box) return;
    box.hidden = false;
    document.getElementById('draft').value = rec.draft || makeDraft(rec);
    document.getElementById('draftFor').textContent = fmtDate(rec.date) + ' 기록';
    var lis = $app.querySelectorAll('.rec');
    for (var i = 0; i < lis.length; i++) lis[i].classList.toggle('selected', lis[i].getAttribute('data-id') === rec.id);
    if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function copyText(text, el) {
    function fallback() {
      try {
        el.focus();
        el.select();
        el.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy');
        el.setSelectionRange(text.length, text.length);
        toast(ok ? '복사했어요. 카톡에 붙여넣으세요.' : '복사하지 못했어요. 길게 눌러 직접 복사해 주세요.', !ok);
      } catch (e) {
        toast('복사하지 못했어요. 길게 눌러 직접 복사해 주세요.', true);
      }
    }
    if (!text.trim()) { toast('복사할 내용이 없어요.', true); return; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        toast('복사했어요. 카톡에 붙여넣으세요.');
      }, fallback);
    } else fallback();
  }

  // ---------- 단원 체크리스트 ----------
  function renderUnits(st) {
    setHeader(st.nickname, st.subject + ' 단원 체크리스트', true);
    st.checked = st.checked || {};
    var bigs = CUR[st.subject] || [];
    var html = '<section class="units">';
    html += '<div class="student-tabs"><a class="tab" href="#/s/' + st.id + '">수업 기록</a>' +
      '<span class="tab active">단원 체크리스트 <b id="totalProg"></b></span></div>';
    html += '<div class="card unit-summary"><div class="bar"><i id="totalBar"></i></div>' +
      '<p class="muted small">2022 개정 교육과정 기준이에요. 대단원이나 중단원을 체크하면 그 안의 소단원이 모두 바뀌어요.</p></div>';
    bigs.forEach(function (b) {
      html += '<div class="card big-unit" data-big="' + b.id + '"><div class="big-head">' +
        '<label class="chk big"><input type="checkbox" data-level="big" data-id="' + b.id + '"><span>' + esc(b.name) + '</span></label>' +
        '<span class="count" data-count="' + b.id + '"></span>' +
        '<button type="button" class="fold" aria-expanded="true" aria-label="접기/펼치기">▾</button></div><div class="big-body">';
      b.mids.forEach(function (m) {
        html += '<div class="mid-unit"><label class="chk mid"><input type="checkbox" data-level="mid" data-id="' + m.id + '"><span>' + esc(m.name) + '</span></label>' +
          '<span class="count" data-count="' + m.id + '"></span><ul class="small-list">';
        m.smalls.forEach(function (x) {
          html += '<li><label class="chk small"><input type="checkbox" data-level="small" data-id="' + x.id + '"' + (st.checked[x.id] ? ' checked' : '') + '>' +
            '<span>' + esc(x.name) + (x.check ? ' <em class="tag" title="성취기준에 명시되지 않았지만 교과서에서 보통 다루는 항목">확인 필요</em>' : '') +
            (x.code ? ' <small class="code">' + esc(x.code) + '</small>' : '') + '</span></label></li>';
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
