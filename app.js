(function () {
  'use strict';

  var WebApp = window.WebApp || null;
  var storage = null;
  var userInfo = null;
  var appState = null;

  function utf8FromBase64(str) {
    try {
      var norm = String(str).replace(/-/g, '+').replace(/_/g, '/');
      while (norm.length % 4) norm += '=';
      var bin = atob(norm);
      if (typeof TextDecoder !== 'undefined') {
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder('utf-8').decode(bytes);
      }
      return decodeURIComponent(escape(bin));
    } catch (e) {
      return null;
    }
  }

  function parseState(sp) {
    if (!sp || typeof sp !== 'string') return null;
    try {
      var s = utf8FromBase64(sp);
      if (!s) return null;
      var o = JSON.parse(s);
      if (o && typeof o === 'object' && typeof o.q === 'number') return o;
    } catch (e) { /* не наш payload */ }
    return null;
  }

  function initUser() {
    var user = null;
    var chat = null;
    var startParam = '';
    try {
      if (WebApp && WebApp.initDataUnsafe) {
        user = WebApp.initDataUnsafe.user || null;
        chat = WebApp.initDataUnsafe.chat || null;
        startParam = WebApp.initDataUnsafe.start_param || '';
      }
    } catch (e) { /* bridge может быть недоступен */ }

    appState = parseState(startParam);

    if (user && user.first_name) {
      document.getElementById('userName').textContent = user.first_name +
        (user.last_name ? ' ' + user.last_name : '');
    }
    if (startParam && startParam.indexOf('sub') === 0) {
      showSub();
    }
    userInfo = { user: user, chat: chat, startParam: startParam };
    return userInfo;
  }

  function lsGet(key, def) {
    try {
      var v = localStorage.getItem('ucheba_' + key);
      return v === null ? def : JSON.parse(v);
    } catch (e) {
      return def;
    }
  }

  function lsSet(key, value) {
    try {
      localStorage.setItem('ucheba_' + key, JSON.stringify(value));
    } catch (e) { /* ignore */ }
  }

  function storageGet(key, def) {
    if (storage && typeof storage.getItem === 'function') {
      return storage.getItem(key).then(function (r) {
        return (r && r.value !== undefined && r.value !== null) ? r.value : def;
      }).catch(function () { return def; });
    }
    return Promise.resolve(lsGet(key, def));
  }

  function storageSet(key, value) {
    if (storage && typeof storage.setItem === 'function') {
      return storage.setItem(key, value).catch(function () {});
    }
    lsSet(key, value);
    return Promise.resolve();
  }

  function renderStats() {
    var q;
    var t;
    var f;
    var label = document.getElementById('statFreeLabel');
    if (appState) {
      q = appState.q || 0;
      t = appState.t || 0;
      if (appState.u && appState.u > Date.now()) {
        var days = Math.max(0, Math.ceil((appState.u - Date.now()) / 86400000));
        f = days + ' дн.';
        if (label) label.innerHTML = 'Подписка<br>активна';
      } else {
        f = (appState.f === null || appState.f === undefined) ? 0 : appState.f;
        if (label) label.innerHTML = 'Бесплатных<br>осталось';
      }
    } else {
      q = lsGet('totalAsked', 0);
      t = lsGet('testsTaken', 0);
      f = lsGet('freeLeft', 15);
      if (label) label.innerHTML = 'Бесплатных<br>осталось';
    }
    document.getElementById('statQuestions').textContent = String(q);
    document.getElementById('statTests').textContent = String(t);
    document.getElementById('statFree').textContent = String(f);
  }

  function botStartLink(payload) {
    var link = 'https://max.ru/se14454230_1_bot';
    if (payload) link += '?start=' + encodeURIComponent(payload);
    return link;
  }

  function openBotStart(payload) {
    var link = botStartLink(payload);
    if (WebApp && typeof WebApp.openMaxLink === 'function') {
      try {
        WebApp.openMaxLink(link);
        return;
      } catch (e) { /* fallthrough */ }
    }
    window.open(link, '_blank');
  }

  var inviteLink = '';

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () { return true; })
        .catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function showInvite() {
    var card = document.getElementById('inviteCard');
    card.hidden = false;
    var uid = userInfo && userInfo.user && userInfo.user.id;
    var linkEl = document.getElementById('inviteLink');
    var copyBtn = document.getElementById('btnCopyInvite');
    var shareBtn = document.getElementById('btnShareInvite');
    if (!uid) {
      linkEl.textContent = 'Не получилось узнать твой ID. Открой мини-приложение из чата с ботом в MAX — тогда ссылка появится.';
      copyBtn.hidden = true;
      shareBtn.hidden = true;
      return;
    }
    inviteLink = botStartLink('parent_' + uid);
    linkEl.textContent = inviteLink;
    copyBtn.hidden = false;
    shareBtn.hidden = !(WebApp && typeof WebApp.shareMaxContent === 'function');
  }

  function copyInvite() {
    var btn = document.getElementById('btnCopyInvite');
    if (!inviteLink) return;
    copyText(inviteLink).then(function (ok) {
      btn.textContent = ok ? 'Скопировано' : 'Не удалось скопировать — скопируй вручную';
      setTimeout(function () { btn.textContent = 'Скопировать ссылку'; }, 2000);
    });
  }

  function shareInvite() {
    if (!inviteLink) return;
    try {
      WebApp.shareMaxContent({
        text: 'Приглашаю в УчёбаПро — помощник по учёбе для школьников. Открой ссылку в MAX и нажми «Начать»:',
        link: inviteLink
      }).catch(function () { copyInvite(); });
    } catch (e) {
      copyInvite();
    }
  }

  function showSub() {
    var card = document.getElementById('subCard');
    card.hidden = false;
    var info;
    if (appState) {
      var untilTs = Number(appState.u) || 0;
      if (untilTs > Date.now()) {
        var d1 = new Date(untilTs);
        var daysLeft = Math.max(1, Math.ceil((untilTs - Date.now()) / 86400000));
        info = 'Подписка активна до ' + d1.toLocaleDateString('ru-RU') + ' (осталось ' + daysLeft + ' дн.).' +
          '\nСегодня вопросов: ' + (appState.d || 0) + ' из ' + (appState.dl || 20) + '.' +
          '\nЗа неделю вопросов: ' + (appState.w || 0) + '.';
      } else {
        var f0 = (appState.f === null || appState.f === undefined) ? 0 : appState.f;
        info = 'Подписки нет. Бесплатных вопросов осталось: ' + f0 + '.' +
          '\nЗа неделю вопросов: ' + (appState.w || 0) + '.';
      }
    } else {
      var plan = lsGet('subPlan', '');
      var until = lsGet('paidUntil', 0);
      if (until > Date.now()) {
        var d = new Date(until);
        info = 'Подписка активна до ' + d.toLocaleDateString('ru-RU');
      } else if (plan === '3m') {
        info = 'Подписка (3 месяца) оформлена и ожидает подтверждения оплаты владельцем.';
      } else if (plan === 'month') {
        info = 'Подписка (1 месяц) оформлена и ожидает подтверждения оплаты владельцем.';
      } else {
        info = 'Подписки нет. Есть бесплатные вопросы — задай их боту в чате.';
      }
    }
    document.getElementById('subInfo').textContent = info;
  }

  document.getElementById('btnQuestion').addEventListener('click', function () {
    openBotStart('');
  });
  document.getElementById('btnStart').addEventListener('click', function () {
    openBotStart('quiz');
  });
  document.getElementById('btnSub').addEventListener('click', function () {
    showSub();
    var card = document.getElementById('subCard');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  document.getElementById('btnInvite').addEventListener('click', function () {
    showInvite();
    document.getElementById('inviteCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  document.getElementById('btnCopyInvite').addEventListener('click', copyInvite);
  document.getElementById('btnShareInvite').addEventListener('click', shareInvite);

  function init() {
    if (WebApp && WebApp.DeviceStorage) storage = WebApp.DeviceStorage;
    initUser();
    var note = document.getElementById('syncNote');
    if (note) note.hidden = !appState;
    if (appState) {
      lsSet('totalAsked', appState.q || 0);
      lsSet('testsTaken', appState.t || 0);
      if (appState.f !== null && appState.f !== undefined) lsSet('freeLeft', appState.f);
      lsSet('paidUntil', appState.u || 0);
      renderStats();
      return;
    }
    renderStats();
    storageGet('subPlan', '').then(function (v) { lsSet('subPlan', v || ''); });
    storageGet('paidUntil', 0).then(function (v) { lsSet('paidUntil', Number(v) || 0); });
    storageGet('totalAsked', 0).then(function (v) {
      lsSet('totalAsked', Number(v) || 0);
      document.getElementById('statQuestions').textContent = String(Number(v) || 0);
    });
    storageGet('testsTaken', 0).then(function (v) {
      lsSet('testsTaken', Number(v) || 0);
      document.getElementById('statTests').textContent = String(Number(v) || 0);
    });
    storageGet('freeLeft', 15).then(function (v) {
      lsSet('freeLeft', Number(v) || 15);
      document.getElementById('statFree').textContent = String(Number(v) || 15);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();