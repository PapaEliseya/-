(function () {
  'use strict';

  var WebApp = window.WebApp || null;
  var storage = null;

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

    if (user && user.first_name) {
      document.getElementById('userName').textContent = user.first_name +
        (user.last_name ? ' ' + user.last_name : '');
    }
    if (startParam && startParam.indexOf('sub') === 0) {
      showSub();
    }
    return { user: user, chat: chat, startParam: startParam };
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
    var q = lsGet('totalAsked', 0);
    var t = lsGet('testsTaken', 0);
    var f = lsGet('freeLeft', 15);
    document.getElementById('statQuestions').textContent = String(q);
    document.getElementById('statTests').textContent = String(t);
    document.getElementById('statFree').textContent = String(f);
  }

  function openBotLink(payload) {
    var link = 'https://max.ru/se14454230_1_bot';
    if (payload) link += '?startapp=' + encodeURIComponent(payload);
    if (WebApp && typeof WebApp.openMaxLink === 'function') {
      WebApp.openMaxLink(link);
    } else {
      window.open(link, '_blank');
    }
  }

  function showSub() {
    var card = document.getElementById('subCard');
    card.hidden = false;
    var plan = lsGet('subPlan', '');
    var until = lsGet('paidUntil', 0);
    var info;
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
    document.getElementById('subInfo').textContent = info;
  }

  document.getElementById('btnQuestion').addEventListener('click', function () {
    openBotLink('');
  });
  document.getElementById('btnStart').addEventListener('click', function () {
    openBotLink('quiz');
  });
  document.getElementById('btnSub').addEventListener('click', function () {
    showSub();
    var card = document.getElementById('subCard');
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  document.getElementById('btnInvite').addEventListener('click', function () {
    openBotLink('parent');
  });

  function init() {
    if (WebApp && WebApp.DeviceStorage) storage = WebApp.DeviceStorage;
    initUser();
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