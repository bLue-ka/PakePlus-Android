/* 练一个 · 应用层（视图 / 状态 / 交互） */
(function () {
  'use strict';
  var E = window.FitEngine;
  var KEY = 'fitpilot.v2';
  var OLD_KEY = 'fitpilot.v1';
  var SLOTS = ['早餐', '午餐', '晚餐', '加餐'];

  var app = document.getElementById('app');
  var modal = document.getElementById('modal');
  var toastEl = document.getElementById('toast');
  var restbar = document.getElementById('restbar');
  var restfill = document.getElementById('restfill');
  var restlabel = document.getElementById('restlabel');
  var resttime = document.getElementById('resttime');

  var db = load();
  var route = 'home';
  var homeDay = 0;
  var planEditDay = null;
  var picker = null;
  var foodDate = today();
  var foodSheet = null;
  var calEdit = null;
  var statsSeg = 'train';
  var wizard = null;
  var session = null;
  var toastTimer = null;
  var modalTimer = null;
  var modalOpen = false;
  var savedScroll = 0;

  /* ---------------- 工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return (+n || 0).toLocaleString('en-US'); }
  function round1(n) { return Math.round((+n || 0) * 10) / 10; }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function key(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function today() { return key(new Date()); }
  function parseKey(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function shiftDay(s, n) { var d = parseKey(s); d.setDate(d.getDate() + n); return key(d); }
  function fmtClock(sec) { sec = Math.max(0, Math.round(sec)); return pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60); }
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60); return m + ' 分钟'; }
  function cnDate(s) {
    var d = parseKey(s), t = parseKey(today());
    var diff = Math.round((d - t) / 86400000);
    var wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    var label = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + wd;
    if (diff === 0) return '今天 · ' + label;
    if (diff === -1) return '昨天 · ' + label;
    if (diff === 1) return '明天 · ' + label;
    return label;
  }
  function greet() {
    var h = new Date().getHours();
    return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 1900);
  }

  /* ---------------- 存储 ---------------- */
  function blank() {
    return {
      v: 2,
      profile: {
        goal: 'muscle', level: 2, equip: ['body', 'dumbbell', 'band'], limits: [],
        sex: 'male', age: 30, height: 172, weight: 70
      },
      plan: { days: [] },
      logs: [],
      weights: [],
      meals: {},
      foods: [],
      ui: { view: 'home' }
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.profile) return patch(s);
      }
      var old = localStorage.getItem(OLD_KEY);
      if (old) {
        var v1 = JSON.parse(old);
        if (v1 && v1.profile) {
          var d = migrate(v1);
          localStorage.setItem(KEY, JSON.stringify(d));
          return d;
        }
      }
    } catch (err) { /* 忽略损坏数据 */ }
    return blank();
  }
  function patch(s) {
    var b = blank();
    s.v = 2;
    s.profile = Object.assign(b.profile, s.profile || {});
    s.profile.equip = (s.profile.equip || ['body']).concat(['body']).filter(function (x, i, a) { return a.indexOf(x) === i; });
    s.plan = s.plan && Array.isArray(s.plan.days) ? s.plan : { days: [] };
    s.logs = s.logs || [];
    s.weights = s.weights || [];
    s.meals = s.meals || {};
    s.foods = s.foods || [];
    s.ui = s.ui || { view: 'home' };
    return s;
  }
  function migrate(v1) {
    var d = blank();
    var p = v1.profile || {};
    d.profile.goal = p.goal || 'muscle';
    d.profile.level = p.level || 2;
    d.profile.equip = (p.equipment || ['body']).concat(['body']).filter(function (x, i, a) { return a.indexOf(x) === i; });
    d.profile.limits = p.limits || [];
    d.logs = (v1.logs || []).map(function (l) {
      return {
        id: l.id || ('l' + Date.now() + Math.random()),
        date: l.date, dayId: l.dayId || '', dayName: l.dayName, focus: l.focus || '',
        startedAt: l.startedAt, finishedAt: l.finishedAt, durationSec: l.durationSec,
        sets: l.sets, volume: l.volume, note: l.note || '',
        items: (l.items || []).map(function (it) { return { exId: it.exId, sets: it.sets || [] }; })
      };
    });
    d.weights = v1.weights || [];
    d.plan = { days: [] };
    if (v1.plan && v1.plan.days) {
      d.plan.days = v1.plan.days.map(function (day, i) {
        return {
          id: 'm' + i + '-' + Math.floor(Math.random() * 900 + 100),
          name: day.name,
          focus: day.focus,
          items: (day.exIds || []).filter(function (id) { return E.BY_ID[id]; }).map(function (id) {
            return E.prescription(E.BY_ID[id], p.goal || 'muscle', p.level || 2);
          })
        };
      });
    }
    var lastW = d.weights.length ? d.weights[d.weights.length - 1].kg : 70;
    d.profile.weight = lastW;
    d.ui = { view: 'home' };
    return d;
  }
  function save() {
    db.plan.days.forEach(function (d) { d.focus = E.focusOf(d.items); });
    db.ui = { view: route };
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (err) { toast('保存失败：存储空间不足'); }
  }

  /* ---------------- 草稿 ---------------- */
  var DRAFT = 'fitpilot.draft.v2';
  function saveDraft() {
    try {
      if (session) localStorage.setItem(DRAFT, JSON.stringify(session));
      else localStorage.removeItem(DRAFT);
    } catch (err) { /* ignore */ }
  }
  function loadDraft() {
    try {
      var raw = localStorage.getItem(DRAFT);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.items || !s.items.length) return null;
      return s;
    } catch (err) { return null; }
  }

  /* ---------------- 派生数据 ---------------- */
  function profile() { return db.profile; }
  function planDays() { return db.plan.days; }
  function currentWeight() {
    var w = db.weights.slice().sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    return w.length ? +w[0].kg : +db.profile.weight || 70;
  }
  function recordWeight(kg) {
    var d = today();
    db.weights = db.weights.filter(function (w) { return w.d !== d; });
    db.weights.push({ d: d, kg: +kg });
    db.weights.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    db.profile.weight = +kg;
  }
  function targets() { return E.nutritionTargets(profile(), currentWeight()); }
  function dayById(id) {
    return planDays().filter(function (d) { return d.id === id; })[0] || null;
  }
  function suggestedDay() {
    var days = planDays();
    if (!days.length) return 0;
    var last = null;
    db.logs.forEach(function (l) { if (!last || l.date > last.date) last = l; });
    if (!last) return 0;
    var idx = -1;
    days.forEach(function (d, i) { if (d.id === last.dayId) idx = i; });
    if (idx < 0) { days.forEach(function (d, i) { if (d.name === last.dayName) idx = i; }); }
    return idx < 0 ? 0 : (idx + 1) % days.length;
  }
  function dayEstimate(day) { return E.estimateMinutes(day.items, profile()); }
  function logsSinceWeek() {
    var s = startOfWeek(new Date()).getTime();
    return db.logs.filter(function (l) { return parseKey(l.date).getTime() >= s; });
  }
  function startOfWeek(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var wd = x.getDay();
    x.setDate(x.getDate() - (wd === 0 ? 6 : wd - 1));
    return x;
  }
  function streakWeeks() {
    var weeks = {};
    db.logs.forEach(function (l) { weeks[startOfWeek(parseKey(l.date)).getTime()] = true; });
    var cur = startOfWeek(new Date());
    if (!weeks[cur.getTime()]) cur.setDate(cur.getDate() - 7);
    var n = 0;
    while (weeks[cur.getTime()]) { n++; cur.setDate(cur.getDate() - 7); }
    return n;
  }
  function weeklyTarget() {
    var days = planDays().length;
    return days || 3;
  }
  function lastWeight(exId) {
    for (var i = 0; i < db.logs.length; i++) {
      var items = db.logs[i].items || [];
      for (var j = 0; j < items.length; j++) {
        if (items[j].exId === exId) {
          var sets = items[j].sets || [];
          for (var k = sets.length - 1; k >= 0; k--) {
            if (sets[k].done && +sets[k].weight > 0) return +sets[k].weight;
          }
        }
      }
    }
    return 0;
  }

  /* ---------------- 导航 ---------------- */
  var TABS = [
    { id: 'home', label: '今日' },
    { id: 'plan', label: '计划' },
    { id: 'food', label: '饮食' },
    { id: 'stats', label: '数据' },
    { id: 'me', label: '我的' }
  ];
  function navIcon(id) {
    var icons = {
      home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z"/>',
      plan: '<path d="M5 6h14M5 12h14M5 18h14"/>',
      food: '<path d="M5 10h14a7 7 0 0 1-14 0Z"/><path d="M9 6c0-1 1-1.6 1-2.6M13 6c0-1 1-1.6 1-2.6"/>',
      stats: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
      me: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-4 3.4-6 7-6s6.4 2 7 6"/>'
    };
    return '<svg class="tab__ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[id] + '</svg>';
  }
  function tabs() {
    return '<nav class="tabs">' + TABS.map(function (t) {
      return '<button class="tab' + (route === t.id ? ' is-on' : '') + '" data-action="nav" data-view="' + t.id + '">' +
        navIcon(t.id) + '<span>' + t.label + '</span></button>';
    }).join('') + '</nav>';
  }

  /* ---------------- 渲染 ---------------- */
  function render() {
    if (wizard) {
      app.innerHTML = renderWizard();
      return;
    }
    var html = '';
    if (route === 'home') html = viewHome();
    else if (route === 'plan') html = viewPlan();
    else if (route === 'food') html = viewFood();
    else if (route === 'stats') html = viewStats();
    else if (route === 'me') html = viewMe();
    else if (route === 'train') html = viewTrain();
    app.innerHTML = html + (route === 'train' ? '' : tabs());
  }

  /* ---------------- 今日 ---------------- */
  function viewHome() {
    var days = planDays();
    if (!days.length) {
      return '<div class="page">' +
        '<header class="topbar"><div><div class="topbar__eyebrow">' + today() + ' · ' + greet() + '</div>' +
        '<h1 class="topbar__title">练一个</h1></div></header>' +
        '<section class="card empty-state">' +
        '<div class="empty-state__mark">＋</div>' +
        '<h3>还没有训练计划</h3>' +
        '<p class="muted">从动作库里挑动作，排出你自己的训练日；也可以先让「快速生成」给个起点，再慢慢改。</p>' +
        '<button class="btn btn--primary btn--block" data-action="nav" data-view="plan">去排计划</button>' +
        '</section></div>';
    }
    if (homeDay >= days.length) homeDay = 0;
    var day = days[homeDay];
    var p = profile();
    var preview = day.items.slice(0, 4).map(function (it) {
      var ex = E.BY_ID[it.exId];
      if (!ex) return '';
      return '<li class="exlist__item"><span class="exlist__name">' + esc(ex.name) + '</span>' +
        '<span class="exlist__meta">' + it.sets + ' 组 × ' +
        (ex.mode === 'time' ? (it.seconds || 35) + ' 秒' : it.low + '–' + it.high + ' 次') + '</span></li>';
    }).join('');
    var chips = days.map(function (d, i) {
      var short = d.name.indexOf('·') >= 0 ? d.name.split('·')[1].trim() : d.name;
      return '<button class="chip' + (i === homeDay ? ' is-on' : '') + '" data-action="day" data-day="' + i + '">' +
        (i + 1) + ' · ' + esc(short) + '</button>';
    }).join('');
    var dots = ['一', '二', '三', '四', '五', '六', '日'].map(function (w, i) {
      var d = startOfWeek(new Date());
      d.setDate(d.getDate() + i);
      var done = db.logs.some(function (l) { return l.date === key(d); });
      var isToday = key(d) === today();
      return '<div class="weekdot' + (done ? ' is-done' : '') + (isToday ? ' is-today' : '') + '">' +
        '<span>' + w + '</span><i>' + (done ? '✓' : '') + '</i></div>';
    }).join('');
    var week = logsSinceWeek();
    var target = weeklyTarget();
    var pct = Math.min(1, week.length / target);
    var t = targets();
    var meals = db.meals[today()] || [];
    var mt = E.dayTotals(meals);
    var left = t.kcal - mt.kcal;
    var draftBanner = session
      ? '<button class="continue" data-action="resume"><span>上次训练还没结束</span><b>继续 →</b></button>'
      : '';

    return '<div class="page">' +
      '<header class="topbar"><div><div class="topbar__eyebrow">' + today() + ' · ' + greet() + '</div>' +
      '<h1 class="topbar__title">练一个</h1></div>' +
      (streakWeeks() ? '<div class="streak"><b>' + streakWeeks() + '</b><span>连续周</span></div>' : '') +
      '</header>' +
      draftBanner +
      '<section class="card card--hero">' +
        '<div class="hero__label">今天练 · 第 ' + (homeDay + 1) + ' 天</div>' +
        '<h2 class="hero__title">' + esc(day.name) + '</h2>' +
        '<p class="hero__sub">' + (day.items.length ? esc(day.focus) + ' · ' + day.items.length + ' 个动作 · 约 ' + dayEstimate(day) + ' 分钟' : '这一天还没有动作') + '</p>' +
        (days.length > 1 ? '<div class="chips">' + chips + '</div>' : '') +
        (day.items.length ? '<ul class="exlist">' + preview + '</ul>' : '') +
        (day.items.length > 4 ? '<p class="hero__more">另有 ' + (day.items.length - 4) + ' 个动作，开始训练后逐个出现</p>' : '') +
        (day.items.length
          ? '<button class="btn btn--primary btn--block" data-action="start">开始训练</button>'
          : '<button class="btn btn--ghost btn--block" data-action="nav" data-view="plan">去安排动作</button>') +
      '</section>' +
      '<section class="card">' +
        '<div class="row row--between"><h3 class="card__title">今日饮食</h3>' +
        '<button class="linkbtn" data-action="nav" data-view="food">记录 →</button></div>' +
        '<div class="kcal-line"><b>' + num(mt.kcal) + '</b><span class="unit">/ ' + num(t.kcal) + ' kcal</span>' +
        '<span class="kcal-left ' + (left < 0 ? 'is-over' : '') + '">' + (left >= 0 ? '还能吃 ' + num(left) : '超出 ' + num(-left)) + '</span></div>' +
        '<div class="progress"><i style="width:' + Math.min(100, Math.round(mt.kcal / t.kcal * 100)) + '%"></i></div>' +
        '<div class="macro-row">' +
          macroCell('蛋白', mt.p, t.p, 'p') + macroCell('碳水', mt.c, t.c, 'c') + macroCell('脂肪', mt.f, t.f, 'f') +
        '</div>' +
      '</section>' +
      '<section class="card">' +
        '<div class="row row--between"><h3 class="card__title">本周训练</h3>' +
        '<span class="muted small">' + week.length + ' / ' + target + ' 次</span></div>' +
        '<div class="progress"><i style="width:' + Math.round(pct * 100) + '%"></i></div>' +
        '<div class="weekdots">' + dots + '</div>' +
        '<p class="muted small">' + (week.length ? '本周已练 ' + week.length + ' 次，继续保持。' : '本周还没有记录，今天动一下？') + '</p>' +
      '</section>' +
      '<p class="footnote">数据只存在这台设备的浏览器里，换设备请先导出备份。</p>' +
      '</div>';
  }
  function macroCell(label, cur, total, cls) {
    var pct = total ? Math.min(100, Math.round(cur / total * 100)) : 0;
    return '<div class="macro">' +
      '<div class="macro__top"><span>' + label + '</span><b>' + Math.round(cur) + '<i>/' + total + 'g</i></b></div>' +
      '<div class="macro__bar macro__bar--' + cls + '"><i style="width:' + pct + '%"></i></div>' +
      '</div>';
  }

  /* ---------------- 计划 ---------------- */
  function viewPlan() {
    var days = planDays();
    var cards = days.map(function (day, i) {
      var editing = planEditDay === day.id;
      var rows = day.items.map(function (it, idx) {
        var ex = E.BY_ID[it.exId];
        if (!ex) return '';
        var meta = it.sets + ' 组 × ' + (ex.mode === 'time' ? (it.seconds || 35) + ' 秒' : it.low + '–' + it.high + ' 次') +
          ' · 休息 ' + it.rest + 's';
        var ctrl = editing
          ? '<span class="rowtools">' +
            '<button class="mini" data-action="item-up" data-i="' + i + '" data-idx="' + idx + '" aria-label="上移">↑</button>' +
            '<button class="mini" data-action="item-down" data-i="' + i + '" data-idx="' + idx + '" aria-label="下移">↓</button>' +
            '<button class="mini mini--danger" data-action="item-del" data-i="' + i + '" data-idx="' + idx + '" aria-label="删除">×</button>' +
            '</span>'
          : '';
        return '<div class="planrow" data-action="item-edit" data-i="' + i + '" data-idx="' + idx + '">' +
          '<div class="planrow__main"><div class="exlist__name">' + esc(ex.name) + '</div>' +
          '<div class="exlist__meta">' + meta + '</div></div>' + ctrl + '</div>';
      }).join('');
      return '<section class="card daycard">' +
        '<div class="daycard__head">' +
          '<div><div class="daycard__idx">第 ' + (i + 1) + ' 天</div>' +
          '<h3 class="daycard__name">' + esc(day.name) + '</h3>' +
          '<p class="muted small">' + (day.items.length ? esc(day.focus) + ' · ' + day.items.length + ' 个动作 · 约 ' + dayEstimate(day) + ' 分钟' : '还没有动作') + '</p></div>' +
          '<div class="daycard__ops">' +
            '<button class="btn btn--sm" data-action="start-day" data-day="' + i + '">开练</button>' +
            '<button class="linkbtn" data-action="' + (editing ? 'plan-edit-off' : 'plan-edit-on') + '" data-i="' + i + '">' + (editing ? '完成' : '编辑') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="dayset">' + rows + '</div>' +
        (editing
          ? '<button class="btn btn--ghost btn--block" data-action="picker-open" data-i="' + i + '">+ 添加动作</button>' +
            '<button class="linkbtn linkbtn--danger" data-action="plan-del-day" data-i="' + i + '">删除这一天</button>'
          : (day.items.length ? '' : '<button class="btn btn--ghost btn--block" data-action="picker-open" data-i="' + i + '">+ 添加动作</button>')) +
        '</section>';
    }).join('');

    return '<div class="page">' +
      '<header class="topbar"><div><div class="topbar__eyebrow">每周 ' + (days.length || 0) + ' 练</div>' +
      '<h1 class="topbar__title">训练计划</h1></div>' +
      '<button class="linkbtn" data-action="plan-gen">快速生成</button></header>' +
      '<p class="muted small page-lead">点动作行可以改组数、次数和休息；「编辑」里能排序、删除、加动作。</p>' +
      (cards || '<section class="card empty-state"><div class="empty-state__mark">＋</div><h3>还没有训练日</h3><p class="muted">先建一天，再从动作库里挑动作。</p></section>') +
      '<button class="btn btn--ghost btn--block" data-action="plan-add-day">+ 新建训练日</button>' +
      '</div>';
  }

  /* ---------------- 动作选择器（弹窗内） ---------------- */
  function pickerBody() {
    var day = planDays()[picker.dayIndex];
    var allowed = E.allowedExercises(profile());
    var all = E.EXERCISES;
    var base = picker.onlyOwn ? allowed : all;
    var owned = {};
    allowed.forEach(function (ex) { owned[ex.id] = true; });
    var q = picker.query || '';
    var list = base.filter(function (ex) {
      if (picker.filter !== '全部' && ex.group !== picker.filter) return false;
      if (q && ex.name.indexOf(q) < 0) return false;
      return true;
    });
    var inDay = {};
    day.items.forEach(function (it) { inDay[it.exId] = true; });
    var rows = list.map(function (ex) {
      var added = inDay[ex.id];
      var out = !owned[ex.id];
      return '<div class="pickrow' + (out ? ' pickrow--out' : '') + '">' +
        '<div class="pickrow__main"><div class="exlist__name">' + esc(ex.name) + '</div>' +
        '<div class="exlist__meta">' + ex.group + ' · ' + E.EQUIP_LABEL[ex.equip] + ' · 难度 ' + ex.level +
        (out ? ' <span class="muted">· 未选器材</span>' : '') + '</div></div>' +
        '<button class="pickbtn' + (added ? ' is-added' : '') + '" data-action="picker-add" data-ex="' + ex.id + '">' +
        (added ? '✓ 已加' : '＋') + '</button></div>';
    }).join('');
    var chips = ['全部'].concat(E.MUSCLES).map(function (g) {
      return '<button class="chip' + (picker.filter === g ? ' is-on' : '') + '" data-action="picker-filter" data-g="' + g + '">' + g + '</button>';
    }).join('');
    return '<div class="sheet">' +
      '<div class="sheet__head"><div><h3>添加到「' + esc(day.name) + '」</h3>' +
      '<p class="muted small" id="pickCount">' + day.items.length + ' 个动作 · 约 ' + dayEstimate(day) + ' 分钟</p></div>' +
      '<button class="linkbtn" data-action="picker-done">完成</button></div>' +
      '<div class="search"><input class="inp" id="pickSearch" placeholder="搜索动作名" value="' + esc(q) + '"></div>' +
      '<div class="chips chips--wrap">' +
        '<button class="chip' + (picker.onlyOwn ? ' is-on' : '') + '" data-action="picker-all">仅看我的器材</button>' + chips +
      '</div>' +
      '<div class="picklist">' + (rows || '<p class="muted small" style="padding:16px">没有符合条件的动作</p>') + '</div>' +
      '</div>';
  }

  /* ---------------- 训练 ---------------- */
  function startWorkout(dayIndex) {
    var day = planDays()[dayIndex];
    if (!day) return;
    if (!day.items.length) { toast('这一天还没有动作'); return; }
    session = {
      dayIndex: dayIndex,
      dayId: day.id,
      startedAt: Date.now(),
      items: day.items.map(function (it) {
        var ex = E.BY_ID[it.exId];
        var sets = [];
        for (var i = 0; i < it.sets; i++) {
          sets.push({
            weight: ex.mode === 'reps' ? lastWeight(it.exId) : 0,
            reps: ex.mode === 'reps' ? it.high : (it.seconds || 35),
            done: false
          });
        }
        return { exId: it.exId, target: { low: it.low, high: it.high, seconds: it.seconds, rest: it.rest }, sets: sets };
      })
    };
    route = 'train';
    saveDraft();
    render();
    window.scrollTo(0, 0);
  }
  function viewTrain() {
    if (!session) { route = 'home'; return viewHome(); }
    var days = planDays();
    var day = days[session.dayIndex] || { name: '训练', focus: '' };
    var all = 0, done = 0;
    session.items.forEach(function (it) { it.sets.forEach(function (s) { all++; if (s.done) done++; }); });
    var exHtml = session.items.map(function (it, ei) {
      var ex = E.BY_ID[it.exId];
      if (!ex) return '';
      var rest = (it.target && it.target.rest) || 75;
      var sets = it.sets.map(function (s, si) {
        var isTime = ex.mode === 'time';
        if (isTime) {
          return '<div class="setrow setrow--time' + (s.done ? ' is-done' : '') + '">' +
            '<span class="setrow__idx">' + (si + 1) + '</span>' +
            '<span class="setrow__sec">' + (s.reps || 0) + ' 秒</span>' +
            '<button class="chk' + (s.done ? ' is-on' : '') + '" data-action="set-toggle" data-i="' + ei + '" data-s="' + si + '" aria-label="' + (s.done ? '取消这组' : '完成这组') + '">' +
            (s.done ? '✓' : '') + '</button></div>';
        }
        return '<div class="setrow' + (s.done ? ' is-done' : '') + '">' +
          '<span class="setrow__idx">' + (si + 1) + '</span>' +
          '<input class="inp inp--cell set-w" type="number" inputmode="decimal" min="0" step="0.5" ' +
            'data-action="set-weight" data-i="' + ei + '" data-s="' + si + '" value="' + (s.weight || '') + '" placeholder="—">' +
          '<input class="inp inp--cell set-r" type="number" inputmode="numeric" min="0" step="1" ' +
            'data-action="set-reps" data-i="' + ei + '" data-s="' + si + '" value="' + (s.reps || '') + '" placeholder="—">' +
          '<button class="chk' + (s.done ? ' is-on' : '') + '" data-action="set-toggle" data-i="' + ei + '" data-s="' + si + '" aria-label="' + (s.done ? '取消这组' : '完成这组') + '">' +
          (s.done ? '✓' : '') + '</button></div>';
      }).join('');
      var isTime = ex.mode === 'time';
      return '<section class="card excard">' +
        '<div class="excard__head"><h3 class="excard__name">' + esc(ex.name) + '</h3>' +
        '<span class="tag">' + E.EQUIP_LABEL[ex.equip] + '</span></div>' +
        '<p class="excard__meta">' + ex.group + ' · ' + it.sets.length + ' 组 × ' +
          (isTime ? ((it.target && it.target.seconds) || 35) + ' 秒' : (it.target ? it.target.low + '–' + it.target.high + ' 次' : '')) + '</p>' +
        (ex.cue ? '<p class="excard__cue">' + esc(ex.cue) + '</p>' : '') +
        '<div class="setrow setrow--head"><span class="setrow__idx">组</span>' +
          (isTime ? '<span class="setrow__th">时长</span><span></span>' : '<span class="setrow__th">重量 kg</span><span class="setrow__th">次数</span>') +
          '<span></span></div>' +
        sets +
        '</section>';
    }).join('');

    return '<div class="page page--train">' +
      '<header class="tbar">' +
        '<button class="tbar__close" data-action="abort" aria-label="退出训练">×</button>' +
        '<div class="tbar__mid"><span class="muted small">' + esc(day.name) + ' · 第 ' + (session.dayIndex + 1) + ' 天</span>' +
        '<b class="tbar__title" id="trainTitle">' + esc(day.name) + '</b></div>' +
        '<span class="clock" id="clock">00:00</span>' +
      '</header>' +
      '<div class="progress"><i style="width:' + (all ? Math.round(done / all * 100) : 0) + '%"></i></div>' +
      '<div class="row row--between train-meta"><span class="muted small">已完成 ' + done + ' / ' + all + ' 组</span>' +
        '<span class="muted small">点右侧 ✓ 记一组，自动开始休息计时</span></div>' +
      exHtml +
      '<button class="btn btn--primary btn--block btn--finish" data-action="finish">完成训练</button>' +
      '</div>';
  }

  /* ---------------- 完成记录 ---------------- */
  function finishWorkout() {
    var anyDone = session.items.some(function (it) { return it.sets.some(function (s) { return s.done; }); });
    if (!anyDone) { toast('还没有完成任何一组'); return; }
    var day = planDays()[session.dayIndex] || { name: '训练', focus: '' };
    var sets = E.setsDone(session.items);
    var vol = E.volumeOf(session.items);
    var dur = Math.max(60, Math.round((Date.now() - session.startedAt) / 1000));
    openModal(
      '<h3 class="modal__title">训练完成</h3>' +
      '<p class="muted small">' + esc(day.name) + ' · ' + sets + ' 组 · ' + fmtClock(dur) + '</p>' +
      '<div class="statrow">' +
        '<div class="statcell"><b>' + sets + '</b><span>完成组数</span></div>' +
        '<div class="statcell"><b>' + (vol > 0 ? num(vol) : '—') + '</b><span>总容量 kg</span></div>' +
        '<div class="statcell"><b>' + fmtClock(dur) + '</b><span>训练时长</span></div>' +
      '</div>' +
      '<label class="field"><span class="field__label">备注（可选）</span>' +
      '<textarea class="inp" id="logNote" rows="2" placeholder="今天状态如何？">' + '</textarea></label>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="cancel-log">取消</button>' +
      '<button class="btn btn--primary" data-action="save-log">保存记录</button></div>'
    );
  }
  function saveLog() {
    var kept = 0;
    session.items.forEach(function (it) { it.sets.forEach(function (s) { if (s.done) kept++; }); });
    if (!kept) return;
    var day = planDays()[session.dayIndex] || { name: '训练', focus: '' };
    var noteEl = document.getElementById('logNote');
    var log = {
      id: 'l' + Date.now() + '-' + (db.logs.length + 1),
      date: today(),
      dayId: day.id,
      dayName: day.name,
      focus: day.focus,
      startedAt: session.startedAt,
      finishedAt: Date.now(),
      durationSec: Math.max(60, Math.round((Date.now() - session.startedAt) / 1000)),
      sets: E.setsDone(session.items),
      volume: E.volumeOf(session.items),
      note: noteEl ? noteEl.value.trim() : '',
      items: session.items.map(function (it) { return { exId: it.exId, sets: it.sets }; })
    };
    db.logs.unshift(log);
    session = null;
    saveDraft();
    stopRest();
    closeModal();
    homeDay = suggestedDay();
    save();
    route = 'home';
    render();
    toast('记录已保存');
  }

  /* ---------------- 饮食 ---------------- */
  function mealsOf(date) { return db.meals[date] || []; }
  function saveMeals(date, list) { db.meals[date] = list; save(); }
  function recentFoods() {
    var count = {}, last = {};
    Object.keys(db.meals).forEach(function (d) {
      db.meals[d].forEach(function (m) {
        if (!m.foodId) return;
        count[m.foodId] = (count[m.foodId] || 0) + 1;
        last[m.foodId] = m;
      });
    });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).slice(0, 5)
      .map(function (id) { return { id: id, item: last[id], n: count[id] }; });
  }

  function viewFood() {
    var t = targets();
    var meals = mealsOf(foodDate);
    var totals = E.dayTotals(meals);
    var left = t.kcal - totals.kcal;
    var slots = SLOTS.map(function (slot) {
      var list = meals.filter(function (m) { return m.slot === slot; });
      var st = E.dayTotals(list);
      var rows = list.map(function (m) {
        return '<div class="entry">' +
          '<div class="entry__main"><div class="entry__name">' + esc(m.name) + '</div>' +
          '<div class="entry__sub">' + (m.grams ? m.grams + 'g · ' : '') + '蛋白 ' + round1(m.p) + 'g · 碳水 ' + round1(m.c) + 'g · 脂肪 ' + round1(m.f) + 'g</div></div>' +
          '<div class="entry__kcal">' + Math.round(m.kcal) + '<span>kcal</span></div>' +
          '<button class="entry__del" data-action="meal-del" data-id="' + m.id + '" aria-label="删除">×</button>' +
          '</div>';
      }).join('');
      return '<section class="card mealslot">' +
        '<div class="row row--between"><h3 class="card__title">' + slot + '</h3>' +
        '<span class="muted small">' + (list.length ? Math.round(st.kcal) + ' kcal' : '') + '</span></div>' +
        (rows || '<p class="muted small mealslot__empty">还没有记录</p>') +
        '<button class="btn btn--ghost btn--block btn--sm" data-action="food-add" data-slot="' + slot + '">+ 添加食物</button>' +
        '</section>';
    }).join('');
    var quick = recentFoods();
    var quickHtml = quick.length
      ? '<section class="card"><h3 class="card__title">常吃</h3><div class="quicklist">' + quick.map(function (q) {
          var m = q.item;
          return '<button class="chip" data-action="food-quick" data-food="' + m.foodId + '" data-grams="' + (m.grams || 100) + '">' +
            esc(m.name) + ' · ' + (m.grams || 100) + 'g</button>';
        }).join('') + '</div></section>'
      : '';
    return '<div class="page">' +
      '<header class="topbar"><div><div class="topbar__eyebrow">每日记录</div><h1 class="topbar__title">饮食</h1></div></header>' +
      '<div class="datestrip">' +
        '<button class="datestrip__btn" data-action="food-prev" aria-label="前一天">‹</button>' +
        '<div class="datestrip__mid">' + cnDate(foodDate) + '</div>' +
        '<button class="datestrip__btn" data-action="food-next" aria-label="后一天">›</button>' +
      '</div>' +
      (foodDate === today() ? '' : '<button class="linkbtn" data-action="food-today">回到今天</button>') +
      '<section class="card card--target">' +
        '<div class="kcal-line"><b>' + num(totals.kcal) + '</b><span class="unit">/ ' + num(t.kcal) + ' kcal</span>' +
        '<span class="kcal-left ' + (left < 0 ? 'is-over' : '') + '">' + (left >= 0 ? '还能吃 ' + num(left) : '超出 ' + num(-left)) + '</span></div>' +
        '<div class="progress"><i style="width:' + Math.min(100, Math.round(totals.kcal / t.kcal * 100)) + '%"></i></div>' +
        '<div class="macro-row">' +
          macroCell('蛋白', totals.p, t.p, 'p') + macroCell('碳水', totals.c, t.c, 'c') + macroCell('脂肪', totals.f, t.f, 'f') +
        '</div>' +
        '<p class="muted small">' + (calModeOf(profile()) === 'auto'
        ? '目标按「' + goalLabel(profile().goal) + '」与体重 ' + currentWeight() + 'kg 估算，可在「我的」里改身体数据或热量设置。'
        : '每日热量的缺口/目标是手动设置的，可在「我的 → 每日目标 → 调整」里改。') + '</p>' +
      '</section>' +
      quickHtml +
      slots +
      '</div>';
  }

  /* 选食物：先选食物，再填克数 */
  function openFoodPicker(slot) {
    foodSheet = { slot: slot, step: 'pick', query: '', custom: false };
    renderFoodSheet();
  }
  function renderFoodSheet(keepFocus) {
    if (!foodSheet) return closeModal();
    if (foodSheet.step === 'amount') return renderAmountSheet();
    if (foodSheet.step === 'custom') return renderCustomSheet();
    var caret = null;
    if (keepFocus) {
      var active = document.activeElement;
      caret = active && active.selectionStart;
    }
    var q = foodSheet.query || '';
    var list = builtinFoods().concat(db.foods).filter(function (f) { return !q || f.name.indexOf(q) >= 0; });
    var rows = list.map(function (f) {
      return '<div class="pickrow" data-action="food-pick" data-food="' + f.id + '">' +
        '<div class="pickrow__main"><div class="exlist__name">' + esc(f.name) + '</div>' +
        '<div class="exlist__meta">每 100g · ' + f.kcal + ' kcal · 蛋白 ' + f.p + 'g</div></div>' +
        '<span class="pickrow__go">›</span></div>';
    }).join('');
    openModal('<div class="sheet">' +
      '<div class="sheet__head"><div><h3>添加 · ' + esc(foodSheet.slot) + '</h3>' +
      '<p class="muted small">选一个食物，或自己填</p></div>' +
      '<button class="linkbtn" data-action="food-custom">自定义</button></div>' +
      '<div class="search"><input class="inp" id="foodSearch" placeholder="搜索食物" value="' + esc(q) + '"></div>' +
      '<div class="picklist">' + (rows || '<p class="muted small" style="padding:16px">没有找到，点「自定义」自己填</p>') + '</div>' +
      '</div>');
    if (keepFocus) {
      var inp = document.getElementById('foodSearch');
      if (inp) {
        inp.focus();
        if (caret != null) { try { inp.setSelectionRange(caret, caret); } catch (e) { } }
      }
    }
  }
  function renderAmountSheet() {
    var f = foodSheet.food;
    var g = foodSheet.grams;
    var k = g / 100;
    var kcal = Math.round(f.kcal * k), p = round1(f.p * k), c = round1(f.c * k), ft = round1(f.f * k);
    openModal('<div class="sheet">' +
      '<div class="sheet__head"><div><h3>' + esc(f.name) + '</h3><p class="muted small">每 100g · ' + f.kcal + ' kcal</p></div></div>' +
      '<label class="field"><span class="field__label">份量（克）</span>' +
      '<input class="inp" id="foodGrams" type="number" inputmode="decimal" min="1" step="10" value="' + g + '"></label>' +
      '<div class="preview">' +
        '<div class="preview__cell"><b>' + num(kcal) + '</b><span>kcal</span></div>' +
        '<div class="preview__cell"><b>' + p + '</b><span>蛋白 g</span></div>' +
        '<div class="preview__cell"><b>' + c + '</b><span>碳水 g</span></div>' +
        '<div class="preview__cell"><b>' + ft + '</b><span>脂肪 g</span></div>' +
      '</div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="food-back">返回</button>' +
      '<button class="btn btn--primary" data-action="food-submit">加到' + esc(foodSheet.slot) + '</button></div>' +
      '</div>');
  }
  function renderCustomSheet() {
    openModal('<div class="sheet">' +
      '<div class="sheet__head"><div><h3>自定义食物</h3><p class="muted small">按包装上的每 100g 填</p></div></div>' +
      '<div class="grid2">' +
        '<label class="field"><span class="field__label">名称</span><input class="inp" id="cfName" placeholder="例如 酸奶碗"></label>' +
        '<label class="field"><span class="field__label">热量 kcal</span><input class="inp" id="cfKcal" type="number" inputmode="numeric" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">蛋白 g</span><input class="inp" id="cfP" type="number" inputmode="decimal" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">碳水 g</span><input class="inp" id="cfC" type="number" inputmode="decimal" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">脂肪 g</span><input class="inp" id="cfF" type="number" inputmode="decimal" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">这次吃多少克</span><input class="inp" id="cfGrams" type="number" inputmode="decimal" value="100"></label>' +
      '</div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="food-back">返回</button>' +
      '<button class="btn btn--primary" data-action="food-custom-save">保存并添加</button></div>' +
      '</div>');
  }
  function builtinFoods() { return E.FOODS; }
  function foodById(id) { return E.FOOD_BY_ID[id] || db.foods.filter(function (f) { return f.id === id; })[0] || null; }
  function addMealEntry(entry) {
    var list = mealsOf(foodDate).concat([entry]);
    saveMeals(foodDate, list);
    closeModal();
    render();
    toast('已记录 ' + entry.name);
  }

  /* ---------------- 数据 ---------------- */
  function viewStats() {
    return '<div class="page">' +
      '<header class="topbar"><div><div class="topbar__eyebrow">全部记录</div>' +
      '<h1 class="topbar__title">数据</h1></div></header>' +
      '<div class="segs"><button class="seg' + (statsSeg === 'train' ? ' is-on' : '') + '" data-action="stats-seg" data-seg="train">训练</button>' +
      '<button class="seg' + (statsSeg === 'diet' ? ' is-on' : '') + '" data-action="stats-seg" data-seg="diet">饮食</button></div>' +
      (statsSeg === 'train' ? statsTrain() : statsDiet()) +
      '</div>';
  }
  function statsTrain() {
    var logs = db.logs;
    var sets = logs.reduce(function (a, l) { return a + (l.sets || 0); }, 0);
    var mins = logs.reduce(function (a, l) { return a + (l.durationSec || 0); }, 0);
    var weeks = [];
    var base = startOfWeek(new Date());
    for (var w = 7; w >= 0; w--) {
      var s = new Date(base); s.setDate(s.getDate() - w * 7);
      var e = new Date(s); e.setDate(e.getDate() + 7);
      var vol = 0;
      logs.forEach(function (l) {
        var t = parseKey(l.date);
        if (t >= s && t < e) vol += l.volume || 0;
      });
      weeks.push({ label: w === 0 ? '本周' : (s.getMonth() + 1) + '/' + s.getDate(), vol: vol });
    }
    var maxV = Math.max.apply(null, weeks.map(function (w) { return w.vol; }).concat([1]));
    var bars = weeks.map(function (w) {
      var h = Math.round(w.vol / maxV * 100);
      return '<div class="bar"><i class="' + (w.vol ? '' : 'is-zero') + '" style="height:' + (w.vol ? Math.max(3, h) : 2) + '%"></i><span>' + w.label + '</span></div>';
    }).join('');
    var totalVol = weeks.reduce(function (a, w) { return a + w.vol; }, 0);
    var heat = heatmap();
    var recent = logs.slice(0, 8).map(function (l) {
      return '<div class="logrow">' +
        '<div><div class="logrow__title">' + esc(l.dayName) + '</div>' +
        '<div class="muted small">' + esc(l.date) + ' · ' + l.sets + ' 组 · ' + fmtClock(l.durationSec) + '</div></div>' +
        '<div class="logrow__val">' + (l.volume > 0 ? num(l.volume) + '<span class="unit">kg</span>' : '') + '</div>' +
        '</div>';
    }).join('') || '<p class="muted small">还没有训练记录。</p>';

    return '<div class="statrow">' +
        '<div class="statcell"><b>' + logs.length + '</b><span>训练次数</span></div>' +
        '<div class="statcell"><b>' + num(sets) + '</b><span>完成组数</span></div>' +
        '<div class="statcell"><b>' + round1(mins / 3600) + '</b><span>总小时</span></div>' +
      '</div>' +
      '<section class="card"><h3 class="card__title">近 8 周容量</h3>' +
      '<div class="bars">' + bars + '</div>' +
      '<p class="muted small">总容量 ' + num(totalVol) + ' kg（重量 × 次数，只统计填了重量的组）</p></section>' +
      '<section class="card"><h3 class="card__title">训练日历</h3>' + heat +
      '<p class="muted small">最近 12 周，颜色越深说明当天练得越多。</p></section>' +
      '<section class="card"><h3 class="card__title">最近训练</h3>' + recent + '</section>';
  }
  function statsDiet() {
    var t = targets();
    var days = [];
    for (var i = 6; i >= 0; i--) days.push(shiftDay(today(), -i));
    var data = days.map(function (d) {
      var tot = E.dayTotals(mealsOf(d));
      return { d: d, kcal: tot.kcal, p: tot.p };
    });
    var maxV = Math.max.apply(null, data.map(function (x) { return x.kcal; }).concat([t.kcal]));
    var bars = data.map(function (x) {
      var h = Math.round(x.kcal / maxV * 100);
      return '<div class="bar"><i class="' + (x.kcal ? (x.kcal > t.kcal ? 'is-over' : '') : 'is-zero') + '" style="height:' + (x.kcal ? Math.max(3, h) : 2) + '%"></i><span>' + x.d.slice(5) + '</span></div>';
    }).join('');
    var logged = data.filter(function (x) { return x.kcal > 0; });
    var avgKcal = logged.length ? Math.round(logged.reduce(function (a, x) { return a + x.kcal; }, 0) / logged.length) : 0;
    var avgP = logged.length ? Math.round(logged.reduce(function (a, x) { return a + x.p; }, 0) / logged.length) : 0;
    var okDays = data.filter(function (x) { return x.p >= t.p * 0.9; }).length;
    var lw = db.weights.slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var weightCard = '<section class="card"><div class="row row--between"><h3 class="card__title">体重</h3>' +
      '<span class="muted small">' + (lw.length ? lw[lw.length - 1].d : '') + '</span></div>' +
      (lw.length > 1 ? weightChart(lw) : '') +
      '<p class="muted small">' + (lw.length ? (lw.length > 1 ? (lw[0].kg + ' → ' + lw[lw.length - 1].kg + ' kg') : lw[0].kg + ' kg') : '还没有记录') + '</p>' +
      '<div class="row row--gap"><input class="inp" id="kgInput" type="number" inputmode="decimal" step="0.1" placeholder="今天的体重 kg">' +
      '<button class="btn btn--sm" data-action="save-weight">记录</button></div></section>';

    return '<section class="card"><h3 class="card__title">近 7 天摄入</h3>' +
      '<div class="bars bars--diet">' + bars + '</div>' +
      '<p class="muted small">目标 ' + num(t.kcal) + ' kcal / 蛋白 ' + t.p + 'g · 红色柱表示超过目标</p></section>' +
      '<div class="statrow">' +
        '<div class="statcell"><b>' + num(avgKcal) + '</b><span>日均热量</span></div>' +
        '<div class="statcell"><b>' + avgP + 'g</b><span>日均蛋白</span></div>' +
        '<div class="statcell"><b>' + okDays + '/7</b><span>蛋白达标天</span></div>' +
      '</div>' +
      weightCard +
      '<section class="card"><h3 class="card__title">目标怎么算的</h3>' +
      '<p class="muted small">基础代谢 ' + E.bmr(profile(), currentWeight()) + ' kcal（Mifflin-St Jeor）× 活动系数 ' +
      '≈ ' + t.tdee + ' kcal，再按目标「' + goalLabel(profile().goal) + '」调整到 ' + num(t.kcal) + ' kcal；' +
      '蛋白 ' + t.p + 'g，脂肪 ' + t.f + 'g，碳水 ' + t.c + 'g。</p></section>';
  }
  function goalLabel(id) {
    var g = E.GOALS.filter(function (x) { return x.id === id; })[0];
    return g ? g.label : id;
  }
  function heatmap() {
    var days = 84;
    var start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));
    var byDate = {};
    db.logs.forEach(function (l) {
      byDate[l.date] = (byDate[l.date] || 0) + (l.sets || 0);
    });
    var cols = [];
    for (var w = 11; w >= 0; w--) {
      var cells = [];
      for (var d = 0; d < 7; d++) {
        var dt = new Date(start);
        dt.setDate(start.getDate() + (11 - w) * 7 + d);
        var k = key(dt);
        var n = byDate[k] || 0;
        var lv = n === 0 ? 0 : n < 4 ? 1 : n < 8 ? 2 : n < 12 ? 3 : 4;
        cells.push('<div class="heat__cell' + (n ? ' is-lv' + lv : '') + (k === today() ? ' is-today' : '') + (dt > new Date() ? ' is-future' : '') + '"></div>');
      }
      cols.push('<div class="heat__col">' + cells.join('') + '</div>');
    }
    return '<div class="heat">' + cols.join('') + '</div>';
  }
  function weightChart(list) {
    var w = 320, h = 84, padX = 8, padY = 8;
    var vals = list.map(function (x) { return +x.kg; });
    var min = Math.min.apply(null, vals) - 0.5, max = Math.max.apply(null, vals) + 0.5;
    if (max - min < 1) max = min + 1;
    var pts = list.map(function (x, i) {
      var px = padX + (list.length === 1 ? (w - padX * 2) / 2 : i / (list.length - 1) * (w - padX * 2));
      var py = h - padY - (+x.kg - min) / (max - min) * (h - padY * 2);
      return [px, py];
    });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto" aria-hidden="true">' +
      '<path d="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      pts.map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" fill="var(--accent)"/>'; }).join('') +
      '</svg>';
  }

  /* ---------------- 热量目标设置 ---------------- */
  function calModeOf(p) {
    var c = p.calorie || {};
    return c.mode === 'delta' || c.mode === 'target' ? c.mode : 'auto';
  }
  function calSummary(p, t) {
    var mode = calModeOf(p);
    if (mode === 'target') return '手动指定 · 每天 ' + num(t.kcal) + ' kcal';
    if (mode === 'delta') {
      var d = Math.round(t.kcal - t.tdee);
      return '按缺口 · 每天 ' + num(t.kcal) + ' kcal（维持 ' + num(t.tdee) + ' ' + (d >= 0 ? '+' : '−') + Math.abs(d) + '）';
    }
    var g = E.GOALS.filter(function (x) { return x.id === p.goal; })[0] || E.GOALS[3];
    var pct = Math.round((g.kcal - 1) * 100);
    if (!pct) return '自动 · ' + goalLabel(p.goal) + ' · 按维持热量（约 ' + num(t.kcal) + ' kcal）';
    return '自动 · ' + goalLabel(p.goal) + (pct > 0 ? ' +' : ' −') + Math.abs(pct) + '%（约 ' + num(t.kcal) + ' kcal）';
  }
  function calPreviewHtml() {
    if (!calEdit) return '';
    var p = Object.assign({}, profile(), { calorie: calEdit });
    var t = E.nutritionTargets(p, currentWeight());
    var diff = Math.round(t.kcal - t.tdee);
    return '<div class="calcbox">' +
      '<div class="calcbox__kcal"><b>' + num(t.kcal) + '</b><span>kcal / 天</span>' +
      '<em>' + (diff >= 0 ? '维持 +' : '维持 −') + Math.abs(diff) + '</em></div>' +
      '<div class="calcbox__macros">蛋白 ' + t.p + 'g · 碳水 ' + t.c + 'g · 脂肪 ' + t.f + 'g</div>' +
      '</div>';
  }
  function calSheet() {
    var p = profile();
    var mode = calEdit.mode;
    var tdee = Math.round(E.bmr(p, currentWeight()) * E.activityFactor(p.level));
    var chips = [
      ['auto', '自动按目标'], ['delta', '按缺口 / 盈余'], ['target', '直接指定热量']
    ].map(function (x) {
      return '<button class="chip' + (mode === x[0] ? ' is-on' : '') + '" data-action="cal-mode" data-mode="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    var body = '';
    if (mode === 'auto') {
      body = '<p class="muted small">按目标自动算：增肌在维持热量上加 12%，减脂在维持热量上减 18%，力量和保持基本持平。</p>';
    } else if (mode === 'delta') {
      var d = Math.round(+calEdit.delta || 0);
      var presets = [-200, -300, -500, 200, 300, 500].map(function (v, k) {
        var sep = k === 3 ? '<span style="flex-basis:100%;height:0;margin:0"></span>' : '';
        return sep + '<button class="chip' + (+d === v ? ' is-on' : '') + '" data-action="cal-preset" data-mode="delta" data-v="' + v + '">' + (v > 0 ? '+' : '') + v + '</button>';
      }).join('');
      body = '<p class="muted small">维持热量约 ' + num(tdee) + ' kcal。负数少吃（缺口），正数多吃（盈余）。</p>' +
        '<div class="chips chips--wrap" style="margin-top:10px">' + presets + '</div>' +
        '<label class="field"><span>差额 kcal</span><input class="inp" id="calDelta" inputmode="numeric" value="' + d + '"></label>';
    } else {
      var presets2 = [1800, 2000, 2200, 2400, 2600].map(function (v) {
        return '<button class="chip' + (+calEdit.target === v ? ' is-on' : '') + '" data-action="cal-preset" data-mode="target" data-v="' + v + '">' + v + '</button>';
      }).join('');
      body = '<p class="muted small">维持热量约 ' + num(tdee) + ' kcal，可直接写你想要的目标。</p>' +
        '<div class="chips chips--wrap" style="margin-top:10px">' + presets2 + '</div>' +
        '<label class="field"><span>每日热量 kcal</span><input class="inp" id="calTarget" inputmode="numeric" value="' + (calEdit.target || '') + '"></label>';
    }
    return '<div class="sheet">' +
      '<div class="sheet__head"><div><h3>热量目标</h3>' +
      '<p class="muted small">' + calSummary(Object.assign({}, p, { calorie: calEdit }), E.nutritionTargets(Object.assign({}, p, { calorie: calEdit }), currentWeight())) + '</p></div>' +
      '<button class="linkbtn" data-action="cal-cancel">取消</button></div>' +
      '<div class="chips chips--wrap">' + chips + '</div>' +
      body +
      '<div id="calPreview">' + calPreviewHtml() + '</div>' +
      '<div class="modal__foot">' +
        '<button class="btn btn--primary" data-action="cal-save">保存</button>' +
      '</div>' +
      '</div>';
  }
  function renderCalSheet() {
    if (!calEdit) return;
    openModal(calSheet());
  }
  function openCalSheet() {
    var p = profile();
    var c = p.calorie || {};
    calEdit = {
      mode: calModeOf(p),
      delta: isFinite(+c.delta) ? +c.delta : -300,
      target: +c.target || 2200
    };
    openModal(calSheet());
  }

  /* ---------------- 我的 ---------------- */
  function viewMe() {
    var p = profile();
    var t = targets();
    var custom = db.foods.map(function (f) {
      return '<div class="logrow"><div><div class="logrow__title">' + esc(f.name) + '</div>' +
        '<div class="muted small">每 100g · ' + f.kcal + ' kcal · 蛋白 ' + f.p + 'g</div></div>' +
        '<button class="mini mini--danger" data-action="food-lib-del" data-id="' + f.id + '" aria-label="删除">×</button></div>';
    }).join('');
    return '<div class="page">' +
      '<header class="topbar"><div><div class="topbar__eyebrow">个人设置</div><h1 class="topbar__title">我的</h1></div></header>' +
      '<section class="card">' +
        '<div class="row row--between"><h3 class="card__title">身体数据</h3>' +
        '<button class="linkbtn" data-action="me-edit">修改</button></div>' +
        '<div class="kv"><span>性别</span><b>' + (p.sex === 'female' ? '女' : '男') + '</b></div>' +
        '<div class="kv"><span>年龄</span><b>' + p.age + ' 岁</b></div>' +
        '<div class="kv"><span>身高</span><b>' + p.height + ' cm</b></div>' +
        '<div class="kv"><span>体重</span><b>' + currentWeight() + ' kg</b></div>' +
        '<div class="kv"><span>目标</span><b>' + goalLabel(p.goal) + '</b></div>' +
        '<div class="kv"><span>训练水平</span><b>' + levelLabel(p.level) + '</b></div>' +
        '<div class="kv"><span>可用器材</span><b>' + p.equip.map(function (e) { return E.EQUIP_LABEL[e]; }).filter(Boolean).join(' / ') + '</b></div>' +
        '<div class="kv"><span>避开部位</span><b>' + (p.limits.length ? p.limits.map(limitLabel).join(' / ') : '无') + '</b></div>' +
      '</section>' +
      '<section class="card">' +
        '<div class="row row--between"><h3 class="card__title">每日目标</h3>' +
        '<button class="linkbtn" data-action="cal-edit">调整</button></div>' +
        '<div class="targetgrid">' +
          '<div class="targetcell"><b>' + num(t.kcal) + '</b><span>kcal</span></div>' +
          '<div class="targetcell"><b>' + t.p + '</b><span>蛋白 g</span></div>' +
          '<div class="targetcell"><b>' + t.c + '</b><span>碳水 g</span></div>' +
          '<div class="targetcell"><b>' + t.f + '</b><span>脂肪 g</span></div>' +
        '</div>' +
        '<div class="kv"><span>维持热量</span><b>' + num(t.tdee) + ' kcal</b></div>' +
        '<div class="kv"><span>热量设置</span><b>' + calSummary(p, t) + '</b></div>' +
        '<p class="muted small">热量可按目标自动算，也可以自己定缺口、盈余或直接指定；蛋白和脂肪会跟着热量重新分配。</p>' +
      '</section>' +
      '<section class="card">' +
        '<div class="row row--between"><h3 class="card__title">我的食物</h3>' +
        '<button class="linkbtn" data-action="food-lib-add">+ 添加</button></div>' +
        (custom || '<p class="muted small">自定义的食物会出现在饮食记录的选择列表里。</p>') +
      '</section>' +
      '<section class="card">' +
        '<h3 class="card__title">数据</h3>' +
        '<button class="btn btn--ghost btn--block" data-action="export">导出备份</button>' +
        '<button class="btn btn--ghost btn--block" data-action="import">导入备份</button>' +
        '<button class="btn btn--danger btn--block" data-action="clear">清空所有数据</button>' +
        '<p class="muted small">导出一个 JSON 文件，换浏览器或换手机时再导入即可。</p>' +
      '</section>' +
      '<p class="footnote">训练建议仅供参考，有伤请先咨询专业人士。数据只存在本机浏览器。</p>' +
      '</div>';
  }
  function levelLabel(n) {
    var l = E.LEVELS.filter(function (x) { return +x.id === +n; })[0];
    return l ? l.label : ('L' + n);
  }
  function limitLabel(id) {
    var l = E.LIMITS.filter(function (x) { return x.id === id; })[0];
    return l ? l.label : id;
  }

  /* ---------------- 引导 ---------------- */
  function openWizard(editing) {
    var base = editing
      ? JSON.parse(JSON.stringify(db.profile))
      : { goal: 'muscle', level: 2, equip: ['body', 'dumbbell', 'band'], limits: [], sex: 'male', age: 30, height: 172, weight: 70 };
    base.days = base.days || planDays().length || 3;
    base.minutes = base.minutes || 45;
    wizard = { step: 0, editing: !!editing, d: base };
    render();
    window.scrollTo(0, 0);
  }
  function renderWizard() {
    var d = wizard.d, step = wizard.step;
    var steps = 5;
    var titles = ['这次主要想解决什么？', '你的训练基础？', '每周练几次？', '身体数据', '确认一下'];
    var subs = ['决定组次、休息和目标热量', '动作难度会跟着调', '用于安排训练日与活动系数', '热量和蛋白目标按这个算', '之后随时可以在「我的」里改'];
    var body = '';
    if (step === 0) {
      body = '<div class="optlist">' + E.GOALS.map(function (g) {
        return optRow('ob-goal', g.id, g.label, g.desc, d.goal === g.id);
      }).join('') + '</div>';
    } else if (step === 1) {
      body = '<div class="optlist">' + E.LEVELS.map(function (l) {
        return optRow('ob-level', l.id, l.label, l.desc, +d.level === +l.id);
      }).join('') + '</div>' +
        '<h2 class="wiz-h2">手边有什么器材？</h2><p class="muted small">徒手永远可用，多选</p>' +
        '<div class="chips chips--wrap">' + E.EQUIP.map(function (e) {
          var on = e.id === 'body' || d.equip.indexOf(e.id) >= 0;
          return '<button class="chip' + (on ? ' is-on' : '') + '" data-action="ob-equip" data-v="' + e.id + '">' + e.label + '</button>';
        }).join('') + '</div>';
    } else if (step === 2) {
      body = '<h2 class="wiz-h2">每周练几次？</h2>' +
        '<div class="chips chips--wrap">' + [2, 3, 4, 5].map(function (n) {
          return '<button class="chip chip--lg' + (+d.days === n ? ' is-on' : '') + '" data-action="ob-days" data-v="' + n + '">每周 ' + n + ' 练</button>';
        }).join('') + '</div>' +
        '<h2 class="wiz-h2">每次大概多久？</h2>' +
        '<div class="chips chips--wrap">' + [30, 45, 60, 75].map(function (n) {
          return '<button class="chip chip--lg' + (+d.minutes === n ? ' is-on' : '') + '" data-action="ob-minutes" data-v="' + n + '">' + n + ' 分钟</button>';
        }).join('') + '</div>';
    } else if (step === 3) {
      body = '<div class="grid2">' +
        '<label class="field"><span class="field__label">性别</span><select class="inp" id="obSex">' +
          '<option value="male"' + (d.sex === 'male' ? ' selected' : '') + '>男</option>' +
          '<option value="female"' + (d.sex === 'female' ? ' selected' : '') + '>女</option></select></label>' +
        '<label class="field"><span class="field__label">年龄</span><input class="inp" id="obAge" type="number" inputmode="numeric" value="' + d.age + '"></label>' +
        '<label class="field"><span class="field__label">身高 cm</span><input class="inp" id="obHeight" type="number" inputmode="numeric" value="' + d.height + '"></label>' +
        '<label class="field"><span class="field__label">体重 kg</span><input class="inp" id="obWeight" type="number" inputmode="decimal" step="0.1" value="' + d.weight + '"></label>' +
        '</div>' +
        '<h2 class="wiz-h2">有需要避开的部位吗？</h2><p class="muted small">这些部位会跳过深蹲、硬拉、跳跃等动作</p>' +
        '<div class="chips chips--wrap"><button class="chip' + (d.limits.length ? '' : ' is-on') + '" data-action="ob-limit" data-v="none">没有不适</button>' +
        E.LIMITS.map(function (l) {
          return '<button class="chip' + (d.limits.indexOf(l.id) >= 0 ? ' is-on' : '') + '" data-action="ob-limit" data-v="' + l.id + '">' + l.label + '</button>';
        }).join('') + '</div>';
    } else {
      var t = E.nutritionTargets(d, d.weight);
      body = '<div class="summary">' +
        rowKV('目标', goalLabel(d.goal)) + rowKV('水平', levelLabel(d.level)) +
        rowKV('频率', '每周 ' + (d.days || 3) + ' 练 · ' + (d.minutes || 45) + ' 分钟') +
        rowKV('器材', d.equip.map(function (e) { return E.EQUIP_LABEL[e]; }).filter(Boolean).join(' / ')) +
        rowKV('避开', d.limits.length ? d.limits.map(limitLabel).join(' / ') : '无') +
        rowKV('身体', (d.sex === 'female' ? '女' : '男') + ' · ' + d.age + ' 岁 · ' + d.height + 'cm · ' + d.weight + 'kg') +
        '</div>' +
        '<div class="targetgrid">' +
          '<div class="targetcell"><b>' + num(t.kcal) + '</b><span>kcal</span></div>' +
          '<div class="targetcell"><b>' + t.p + '</b><span>蛋白 g</span></div>' +
        '</div>' +
        '<p class="muted small">确认后会按「每周 ' + (d.days || 3) + ' 练」生成一份计划作为起点，你可以在计划页随意改。</p>';
    }
    return '<div class="page page--ob">' +
      '<div class="ob__brand">练一个<span> · 个人训练本</span></div>' +
      '<div class="wiz-progress">' + Array.apply(null, { length: steps }).map(function (_, i) {
        return '<i class="' + (i <= step ? 'is-on' : '') + '"></i>';
      }).join('') + '</div>' +
      '<h1 class="wiz-title">' + titles[step] + '</h1>' +
      '<p class="wiz-sub">' + subs[step] + '</p>' +
      body +
      '<div class="ob__foot">' +
        (step > 0 ? '<button class="btn btn--ghost" data-action="ob-back">上一步</button>' : (wizard.editing ? '<button class="btn btn--ghost" data-action="ob-cancel">取消</button>' : '<span></span>')) +
        (step < steps - 1
          ? '<button class="btn btn--primary" data-action="ob-next">下一步</button>'
          : '<button class="btn btn--primary" data-action="ob-done">' + (wizard.editing ? '保存修改' : '生成我的计划') + '</button>') +
      '</div>' +
      '</div>';
  }
  function optRow(action, val, title, desc, on) {
    return '<button class="opt' + (on ? ' is-on' : '') + '" data-action="' + action + '" data-v="' + val + '">' +
      '<span class="opt__title">' + title + '</span><span class="opt__desc">' + desc + '</span></button>';
  }
  function rowKV(k, v) { return '<div class="kv"><span>' + k + '</span><b>' + esc(v) + '</b></div>'; }
  function readWizardInputs() {
    var d = wizard.d;
    var set = function (id, field, num) {
      var el = document.getElementById(id);
      if (!el) return;
      var v = el.value;
      d[field] = num ? (+v || 0) : v;
    };
    set('obSex', 'sex'); set('obAge', 'age', true); set('obHeight', 'height', true); set('obWeight', 'weight', true);
  }
  function syncWiz() { if (wizard && wizard.step === 3) readWizardInputs(); }
  function finishWizard() {
    var d = wizard.d;
    d.weight = +d.weight || 70;
    d.equip = (d.equip || []).concat(['body']).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var isNew = !wizard.editing;
    db.profile = Object.assign({}, db.profile, d);
    if (isNew || !db.weights.length || +db.profile.weight !== +currentWeight()) {
      recordWeight(+db.profile.weight);
    }
    if (isNew || !planDays().length) {
      db.plan = E.generatePlan(db.profile, Date.now());
      homeDay = 0;
    } else {
      /* 改条件后按新器材/限制过滤掉不能做的动作 */
      var allowed = {};
      E.allowedExercises(db.profile).forEach(function (e) { allowed[e.id] = true; });
      db.plan.days.forEach(function (day) {
        day.items = day.items.filter(function (it) { return allowed[it.exId]; });
      });
    }
    save();
    wizard = null;
    route = isNew ? 'home' : 'me';
    render();
    toast(isNew ? '计划已生成，可以开始练了' : '已更新');
  }

  /* ---------------- 休息计时 ---------------- */
  var rest = { left: 0, total: 0, label: '组间休息', timer: null };
  function beep() {
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.value = 0.06;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      setTimeout(function () { o.stop(); ctx.close(); }, 160);
    } catch (err) { /* 无声音也不影响 */ }
  }
  function startRest(seconds, label) {
    rest.left = seconds; rest.total = seconds; rest.label = label || '组间休息';
    restbar.hidden = false;
    restlabel.textContent = rest.label;
    tickRest();
    clearInterval(rest.timer);
    rest.timer = setInterval(tickRest, 1000);
  }
  function tickRest() {
    if (rest.left <= 0) { stopRest(); return; }
    resttime.textContent = fmtClock(rest.left);
    restfill.style.width = Math.round(rest.left / rest.total * 100) + '%';
    rest.left--;
    if (rest.left === 0) { beep(); }
  }
  function stopRest() {
    clearInterval(rest.timer);
    rest.timer = null;
    restbar.hidden = true;
  }
  function adjustRest(delta) {
    rest.left = Math.max(0, rest.left + delta);
    rest.total = Math.max(rest.total, rest.left);
    if (rest.left === 0) { stopRest(); return; }
    resttime.textContent = fmtClock(rest.left);
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(html) {
    clearTimeout(modalTimer);
    modalOpen = true;
    modal.innerHTML = '<div class="modal__box">' + html + '</div>';
    modal.hidden = false;
    requestAnimationFrame(function () { if (modalOpen) modal.classList.add('is-open'); });
  }
  function closeModal() {
    modalOpen = false;
    modal.classList.remove('is-open');
    clearTimeout(modalTimer);
    modalTimer = setTimeout(function () {
      if (!modalOpen) { modal.hidden = true; modal.innerHTML = ''; }
    }, 140);
  }

  /* ---------------- 事件 ---------------- */
  function confirmModal(title, body, act, danger) {
    openModal('<h3 class="modal__title">' + title + '</h3><p class="muted small">' + body + '</p>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="modal-close">取消</button>' +
      '<button class="btn ' + (danger ? 'btn--danger' : 'btn--primary') + '" data-action="' + act + '">确定</button></div>');
  }

  function rerender(keepScroll) {
    var y = window.scrollY;
    render();
    window.scrollTo(0, keepScroll ? y : 0);
  }
  function repaint(keepScroll) { rerender(keepScroll); }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    var i = +el.getAttribute('data-i');
    var idx = +el.getAttribute('data-idx');
    var si = +el.getAttribute('data-s');
    var v = el.getAttribute('data-v');
    var day = el.getAttribute('data-day');

    if (a === 'nav') {
      route = el.getAttribute('data-view');
      if (route !== 'plan') planEditDay = null;
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (a === 'modal-close') { closeModal(); return; }
    if (a === 'day') { homeDay = +day; save(); rerender(true); return; }
    if (a === 'start') { startWorkout(homeDay); return; }
    if (a === 'start-day') { startWorkout(+day); return; }
    if (a === 'abort') {
      var any = session.items.some(function (it) { return it.sets.some(function (s) { return s.done; }); });
      if (any) { finishWorkout(); return; }
      confirmModal('放弃这次训练？', '还没有记录任何一组，退出后这次训练不会保存。', 'abort-do', true);
      return;
    }
    if (a === 'abort-do') {
      session = null; saveDraft(); stopRest(); closeModal();
      route = 'home'; render();
      return;
    }
    if (a === 'resume') {
      var d = loadDraft();
      if (!d) { toast('没有可恢复的训练'); return; }
      session = d;
      var idx0 = d.dayIndex;
      if (idx0 == null || !planDays()[idx0]) idx0 = 0;
      session.dayIndex = idx0;
      route = 'train';
      render();
      return;
    }
    if (a === 'finish') { finishWorkout(); return; }
    if (a === 'cancel-log') { closeModal(); return; }
    if (a === 'save-log') { saveLog(); return; }

    if (a === 'set-toggle') {
      var it = session.items[i], s = it.sets[si];
      s.done = !s.done;
      if (s.done) {
        var restSec = (it.target && it.target.rest) || 75;
        startRest(restSec, '组间休息 · ' + (E.BY_ID[it.exId] || {}).name);
      }
      saveDraft();
      repaint(true);
      return;
    }
    if (a === 'set-weight' || a === 'set-reps') return; /* input 事件处理 */

    if (a === 'rest-add') { adjustRest(30); return; }
    if (a === 'rest-skip') { stopRest(); return; }

    if (a === 'plan-edit-on') { planEditDay = planDays()[i].id; render(); return; }
    if (a === 'plan-edit-off') { planEditDay = null; render(); return; }
    if (a === 'plan-add-day') {
      openModal('<h3 class="modal__title">新建训练日</h3>' +
        '<label class="field"><span class="field__label">名字</span><input class="inp" id="dayName" placeholder="例如：上肢 / 胸 · 三头 / 腿臀"></label>' +
        '<div class="modal__foot"><button class="btn btn--ghost" data-action="modal-close">取消</button>' +
        '<button class="btn btn--primary" data-action="plan-add-day-do">创建</button></div>');
      return;
    }
    if (a === 'plan-add-day-do') {
      var nameEl = document.getElementById('dayName');
      var nm = nameEl ? nameEl.value.trim() : '';
      if (!nm) { toast('起个名字'); return; }
      db.plan.days.push({ id: 'd' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100), name: nm, focus: '', items: [] });
      planEditDay = db.plan.days[db.plan.days.length - 1].id;
      save(); closeModal(); render();
      toast('训练日已创建，去添加动作');
      return;
    }
    if (a === 'plan-del-day') {
      var delIdx = i;
      confirmModal('删除这一天？', '「' + esc(planDays()[delIdx].name) + '」会被移除，历史记录不受影响。', 'plan-del-day-do');
      window.__delDay = delIdx;
      return;
    }
    if (a === 'plan-del-day-do') {
      db.plan.days.splice(window.__delDay, 1);
      planEditDay = null; homeDay = 0;
      save(); closeModal(); render();
      return;
    }
    if (a === 'plan-gen') {
      confirmModal('重新生成计划？', '当前计划会被覆盖（历史记录保留）。', 'plan-gen-do');
      return;
    }
    if (a === 'plan-gen-do') {
      db.plan = E.generatePlan(db.profile, Date.now());
      homeDay = 0; planEditDay = null;
      save(); closeModal(); render();
      toast('已生成，可以继续手改');
      return;
    }
    if (a === 'picker-open') {
      picker = { dayIndex: i, filter: '全部', query: '', onlyOwn: false };
      renderPicker();
      return;
    }
    if (a === 'picker-done') { picker = null; closeModal(); render(); return; }
    if (a === 'cal-edit') { openCalSheet(); return; }
    if (a === 'cal-cancel') { calEdit = null; closeModal(); render(); return; }
    if (a === 'cal-mode') {
      if (!calEdit) return;
      calEdit.mode = el.getAttribute('data-mode');
      renderCalSheet();
      return;
    }
    if (a === 'cal-preset') {
      if (!calEdit) return;
      var pv = +el.getAttribute('data-v');
      if (el.getAttribute('data-mode') === 'delta') calEdit.delta = pv;
      else calEdit.target = pv;
      renderCalSheet();
      return;
    }
    if (a === 'cal-save') {
      if (!calEdit) return;
      var pp = profile();
      var next = { mode: calEdit.mode };
      if (calEdit.mode === 'delta') {
        var dv = Math.round(+calEdit.delta || 0);
        next.delta = Math.max(-1500, Math.min(1500, dv));
      } else if (calEdit.mode === 'target') {
        var tv = Math.round(+calEdit.target || 0);
        next.target = Math.max(1000, Math.min(6000, tv));
      }
      pp.calorie = next;
      save();
      calEdit = null;
      closeModal();
      render();
      toast('热量目标已更新');
      return;
    }
    if (a === 'picker-filter') { picker.filter = el.getAttribute('data-g'); renderPicker(); return; }
    if (a === 'picker-all') {
      picker.onlyOwn = !picker.onlyOwn;
      renderPicker();
      return;
    }
    if (a === 'picker-add') {
      var exId = el.getAttribute('data-ex');
      var target = planDays()[picker.dayIndex];
      if (target.items.some(function (x) { return x.exId === exId; })) { toast('已经在里面了'); return; }
      target.items.push(E.prescription(E.BY_ID[exId], profile().goal, profile().level));
      save();
      el.classList.add('is-added');
      el.textContent = '✓ 已加';
      var cnt = document.getElementById('pickCount');
      if (cnt) cnt.textContent = target.items.length + ' 个动作 · 约 ' + dayEstimate(target) + ' 分钟';
      toast('已添加');
      return;
    }
    if (a === 'item-edit') {
      openItemSheet(i, idx);
      return;
    }
    if (a === 'item-up' || a === 'item-down') {
      var arr = planDays()[i].items;
      var to = a === 'item-up' ? idx - 1 : idx + 1;
      if (to < 0 || to >= arr.length) return;
      var tmp = arr[idx]; arr[idx] = arr[to]; arr[to] = tmp;
      save(); repaint(true);
      return;
    }
    if (a === 'item-del') {
      planDays()[i].items.splice(idx, 1);
      save(); repaint(true);
      return;
    }
    if (a === 'item-save') {
      var itm = planDays()[i].items[idx];
      if (!itm) { closeModal(); return; }
      var ex = E.BY_ID[itm.exId];
      var setsEl = document.getElementById('itSets');
      var lowEl = document.getElementById('itLow');
      var highEl = document.getElementById('itHigh');
      var secEl = document.getElementById('itSec');
      var restEl = document.getElementById('itRest');
      itm.sets = Math.max(1, Math.min(10, +setsEl.value || 3));
      itm.rest = Math.max(0, Math.min(600, +restEl.value || 75));
      if (ex.mode === 'time') {
        itm.seconds = Math.max(5, Math.min(600, +secEl.value || 35));
        itm.low = itm.seconds; itm.high = itm.seconds;
      } else {
        itm.low = Math.max(1, +lowEl.value || 8);
        itm.high = Math.max(itm.low, +highEl.value || 12);
      }
      save(); closeModal(); render();
      toast('已更新');
      return;
    }
    if (a === 'item-del-do') {
      planDays()[i].items.splice(idx, 1);
      save(); closeModal(); render();
      return;
    }

    if (a === 'food-prev') { foodDate = shiftDay(foodDate, -1); render(); return; }
    if (a === 'food-next') { foodDate = shiftDay(foodDate, 1); render(); return; }
    if (a === 'food-today') { foodDate = today(); render(); return; }
    if (a === 'food-add') { openFoodPicker(el.getAttribute('data-slot')); return; }
    if (a === 'food-pick') {
      var id = el.getAttribute('data-food');
      var food = foodById(id);
      if (!food) return;
      foodSheet = { slot: foodSheet.slot, step: 'amount', food: food, grams: 100 };
      renderFoodSheet();
      return;
    }
    if (a === 'food-back') {
      var slot = foodSheet.slot;
      foodSheet = { slot: slot, step: 'pick', query: '', custom: false };
      renderFoodSheet();
      return;
    }
    if (a === 'food-custom') { foodSheet.step = 'custom'; renderFoodSheet(); return; }
    if (a === 'food-custom-save') {
      var nm2 = document.getElementById('cfName').value.trim();
      var g = Math.max(1, +document.getElementById('cfGrams').value || 100);
      var kcal = +document.getElementById('cfKcal').value || 0;
      var p = +document.getElementById('cfP').value || 0;
      var c = +document.getElementById('cfC').value || 0;
      var f = +document.getElementById('cfF').value || 0;
      if (!nm2) { toast('写个名字'); return; }
      var customFood = { id: 'u' + Date.now(), name: nm2, kcal: kcal, p: p, c: c, f: f, custom: true };
      db.foods.push(customFood);
      addMealEntry({
        id: 'm' + Date.now(), slot: foodSheet.slot, foodId: customFood.id, name: nm2, grams: g,
        kcal: kcal * g / 100, p: p * g / 100, c: c * g / 100, f: f * g / 100
      });
      return;
    }
    if (a === 'food-submit') {
      var f2 = foodSheet.food;
      var g2 = Math.max(1, +document.getElementById('foodGrams').value || 100);
      addMealEntry({
        id: 'm' + Date.now(), slot: foodSheet.slot, foodId: f2.id, name: f2.name, grams: g2,
        kcal: f2.kcal * g2 / 100, p: f2.p * g2 / 100, c: f2.c * g2 / 100, f: f2.f * g2 / 100
      });
      return;
    }
    if (a === 'food-quick') {
      var fq = foodById(el.getAttribute('data-food'));
      if (!fq) return;
      var gq = +el.getAttribute('data-grams') || 100;
      addMealEntry({
        id: 'm' + Date.now(), slot: '加餐', foodId: fq.id, name: fq.name, grams: gq,
        kcal: fq.kcal * gq / 100, p: fq.p * gq / 100, c: fq.c * gq / 100, f: fq.f * gq / 100
      });
      return;
    }
    if (a === 'meal-del') {
      var mid = el.getAttribute('data-id');
      saveMeals(foodDate, mealsOf(foodDate).filter(function (m) { return m.id !== mid; }));
      render(); toast('已删除');
      return;
    }
    if (a === 'save-weight') {
      var kgEl = document.getElementById('kgInput');
      var kg = +kgEl.value;
      if (!kg || kg < 30 || kg > 250) { toast('填个合理的体重'); return; }
      recordWeight(kg);
      save(); render(); toast('体重已记录');
      return;
    }
    if (a === 'stats-seg') { statsSeg = el.getAttribute('data-seg'); render(); return; }

    if (a === 'me-edit') { openWizard(true); return; }
    if (a === 'food-lib-add') { openModal(foodLibForm()); return; }
    if (a === 'food-lib-save') {
      var n3 = document.getElementById('flName').value.trim();
      if (!n3) { toast('写个名字'); return; }
      db.foods.push({
        id: 'u' + Date.now(), name: n3,
        kcal: +document.getElementById('flKcal').value || 0,
        p: +document.getElementById('flP').value || 0,
        c: +document.getElementById('flC').value || 0,
        f: +document.getElementById('flF').value || 0,
        custom: true
      });
      save(); closeModal(); render(); toast('已加入我的食物');
      return;
    }
    if (a === 'food-lib-del') {
      var fid = el.getAttribute('data-id');
      db.foods = db.foods.filter(function (f3) { return f3.id !== fid; });
      save(); render();
      return;
    }
    if (a === 'export') {
      var payload = { app: '练一个', kind: 'backup', exportedAt: new Date().toISOString(), data: db };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = '练一个-备份-' + today() + '.json';
      document.body.appendChild(link);
      link.click();
      setTimeout(function () { URL.revokeObjectURL(url); link.remove(); }, 500);
      toast('已导出备份文件');
      return;
    }
    if (a === 'import') {
      openModal('<h3 class="modal__title">导入备份</h3>' +
        '<p class="muted small">粘贴导出的 JSON 内容，会覆盖当前所有数据。</p>' +
        '<textarea class="inp" id="importText" rows="6" placeholder="把备份文件内容粘贴到这里"></textarea>' +
        '<div class="modal__foot"><button class="btn btn--ghost" data-action="modal-close">取消</button>' +
        '<button class="btn btn--primary" data-action="import-do">导入</button></div>');
      return;
    }
    if (a === 'import-do') {
      var raw = document.getElementById('importText').value.trim();
      try {
        var obj = JSON.parse(raw);
        var data = obj && obj.data ? obj.data : obj;
        if (!data || !data.profile) throw new Error('缺少 profile');
        db = patch(data);
        if (!db.plan.days.length && db.profile.goal) db.plan = E.generatePlan(db.profile, Date.now());
        save(); closeModal(); route = 'home'; homeDay = 0; render(); toast('导入成功');
      } catch (err) { toast('格式不对，没导入'); }
      return;
    }
    if (a === 'clear') {
      confirmModal('清空所有数据？', '计划、训练记录、饮食都不可恢复，建议先导出备份。', 'clear-do', true);
      return;
    }
    if (a === 'clear-do') {
      localStorage.removeItem(KEY);
      localStorage.removeItem(OLD_KEY);
      localStorage.removeItem(DRAFT);
      db = blank();
      session = null;
      wizard = null;
      route = 'home';
      closeModal();
      render();
      return;
    }

    if (a === 'ob-goal' || a === 'ob-level' || a === 'ob-equip' || a === 'ob-days' || a === 'ob-minutes' || a === 'ob-limit') {
      syncWiz();
    }
    if (a === 'ob-goal') { wizard.d.goal = v; render(); return; }
    if (a === 'ob-level') { wizard.d.level = +v; render(); return; }
    if (a === 'ob-equip') {
      if (v === 'body') { toast('徒手动作始终可用，不用选'); return; }
      var eq = wizard.d.equip, k = eq.indexOf(v);
      if (k >= 0) eq.splice(k, 1); else eq.push(v);
      render();
      return;
    }
    if (a === 'ob-days') { wizard.d.days = +v; render(); return; }
    if (a === 'ob-minutes') { wizard.d.minutes = +v; render(); return; }
    if (a === 'ob-limit') {
      if (v === 'none') { wizard.d.limits = []; render(); return; }
      var ix = wizard.d.limits.indexOf(v);
      if (ix >= 0) wizard.d.limits.splice(ix, 1); else wizard.d.limits.push(v);
      render();
      return;
    }
    if (a === 'ob-next') {
      if (wizard.step === 3) readWizardInputs();
      wizard.step++;
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (a === 'ob-back') {
      if (wizard.step === 4) readWizardInputs();
      wizard.step--;
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (a === 'ob-cancel') { wizard = null; route = 'me'; render(); return; }
    if (a === 'ob-done') { readWizardInputs(); finishWizard(); return; }
  });

  /* 组数/重量/次数输入 */
  document.addEventListener('input', function (ev) {
    var el = ev.target;
    if (!el || !el.getAttribute) return;
    var id = el.id || '';
    if (id === 'pickSearch' && picker) {
      picker.query = el.value.trim();
      renderPicker(true);
      return;
    }
    if (id === 'foodSearch' && foodSheet && foodSheet.step === 'pick') {
      foodSheet.query = el.value.trim();
      renderFoodSheet(true);
      return;
    }
    if (id === 'foodGrams' && foodSheet && foodSheet.step === 'amount') {
      var g = Math.max(1, +el.value || 0);
      foodSheet.grams = g;
      var k = g / 100, f4 = foodSheet.food;
      var cells = modal.querySelectorAll('.preview__cell b');
      if (cells.length === 4) {
        cells[0].textContent = num(Math.round(f4.kcal * k));
        cells[1].textContent = round1(f4.p * k);
        cells[2].textContent = round1(f4.c * k);
        cells[3].textContent = round1(f4.f * k);
      }
      return;
    }
    if (id === 'calDelta' && calEdit) {
      calEdit.delta = Math.round(+el.value || 0);
      var pvEl = document.getElementById('calPreview');
      if (pvEl) pvEl.innerHTML = calPreviewHtml();
      return;
    }
    if (id === 'calTarget' && calEdit) {
      calEdit.target = Math.round(+el.value || 0);
      var pvEl2 = document.getElementById('calPreview');
      if (pvEl2) pvEl2.innerHTML = calPreviewHtml();
      return;
    }
    var a = el.getAttribute('data-action');
    if (a === 'set-weight' || a === 'set-reps') {
      if (!session) return;
      var i = +el.getAttribute('data-i'), si = +el.getAttribute('data-s');
      var s = session.items[i].sets[si];
      if (a === 'set-weight') s.weight = Math.max(0, +el.value || 0);
      else s.reps = Math.max(0, Math.round(+el.value || 0));
      saveDraft();
    }
  });

  /* 选择器与食物搜索：输入时重建但保留焦点 */
  function renderPicker(keepFocus) {
    var focus = keepFocus ? document.activeElement : null;
    var caret = focus && focus.selectionStart;
    openModal(pickerBody());
    if (keepFocus) {
      var inp = document.getElementById('pickSearch');
      if (inp) {
        inp.focus();
        if (caret != null) { try { inp.setSelectionRange(caret, caret); } catch (e) { } }
      }
    }
  }

  /* 弹窗相关按钮：打开动作行编辑 */
  function openItemSheet(dayIndex, idx) {
    var it = planDays()[dayIndex].items[idx];
    if (!it) return;
    var ex = E.BY_ID[it.exId];
    openModal('<div class="sheet">' +
      '<div class="sheet__head"><div><h3>' + esc(ex.name) + '</h3><p class="muted small">' + ex.group + ' · ' + E.EQUIP_LABEL[ex.equip] + '</p></div></div>' +
      '<div class="grid2">' +
        '<label class="field"><span class="field__label">组数</span><input class="inp" id="itSets" type="number" inputmode="numeric" min="1" max="10" value="' + it.sets + '"></label>' +
        (ex.mode === 'time'
          ? '<label class="field"><span class="field__label">每组秒数</span><input class="inp" id="itSec" type="number" inputmode="numeric" min="5" value="' + (it.seconds || 35) + '"></label>'
          : '<label class="field"><span class="field__label">次数下限</span><input class="inp" id="itLow" type="number" inputmode="numeric" min="1" value="' + it.low + '"></label>' +
            '<label class="field"><span class="field__label">次数上限</span><input class="inp" id="itHigh" type="number" inputmode="numeric" min="1" value="' + it.high + '"></label>') +
        '<label class="field"><span class="field__label">组间休息（秒）</span><input class="inp" id="itRest" type="number" inputmode="numeric" min="0" value="' + it.rest + '"></label>' +
      '</div>' +
      '<div class="modal__foot modal__foot--split">' +
        '<button class="btn btn--danger" data-action="item-del-do" data-i="' + dayIndex + '" data-idx="' + idx + '">删除动作</button>' +
        '<button class="btn btn--primary" data-action="item-save" data-i="' + dayIndex + '" data-idx="' + idx + '">保存</button>' +
      '</div></div>');
  }

  function foodLibForm() {
    return '<h3 class="modal__title">添加食物</h3>' +
      '<label class="field"><span class="field__label">名称</span><input class="inp" id="flName" placeholder="例如 自制鸡胸肉沙拉"></label>' +
      '<p class="muted small">下面是每 100g 的营养</p>' +
      '<div class="grid2">' +
        '<label class="field"><span class="field__label">热量 kcal</span><input class="inp" id="flKcal" type="number" inputmode="numeric" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">蛋白 g</span><input class="inp" id="flP" type="number" inputmode="decimal" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">碳水 g</span><input class="inp" id="flC" type="number" inputmode="decimal" placeholder="0"></label>' +
        '<label class="field"><span class="field__label">脂肪 g</span><input class="inp" id="flF" type="number" inputmode="decimal" placeholder="0"></label>' +
      '</div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="modal-close">取消</button>' +
      '<button class="btn btn--primary" data-action="food-lib-save">保存</button></div>';
  }

  modal.addEventListener('click', function (ev) {
    if (ev.target !== modal) return;
    var wasPicker = !!picker;
    closeModal();
    if (wasPicker) { picker = null; render(); }
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeModal(); });

  /* 底部休息条 */
  restbar.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-rest]');
    if (!btn) return;
    if (btn.getAttribute('data-rest') === 'add') adjustRest(30);
    else stopRest();
  });

  /* 训练计时 & 定时刷新 */
  var lastLogMinute = -1;
  function tick() {
    if (route === 'train' && session) {
      var el = document.getElementById('clock');
      if (el) el.textContent = fmtClock(Math.round((Date.now() - session.startedAt) / 1000));
    }
    if (route === 'home') {
      /* 日期跨天时刷新 */
      if (today() !== lastLogMinute && db.plan) {
        lastLogMinute = today();
      }
    }
  }
  setInterval(tick, 1000);

  /* ---------------- 启动 ---------------- */
  var freshUser = !localStorage.getItem(KEY) && !localStorage.getItem(OLD_KEY);
  homeDay = suggestedDay();
  route = db.ui && db.ui.view && db.ui.view !== 'train' ? db.ui.view : 'home';
  if (freshUser) {
    route = 'home';
    wizard = { step: 0, editing: false, d: { goal: 'muscle', level: 2, equip: ['body', 'dumbbell', 'band'], limits: [], sex: 'male', age: 30, height: 172, weight: 70, days: 3, minutes: 45 } };
  }
  render();
})();
