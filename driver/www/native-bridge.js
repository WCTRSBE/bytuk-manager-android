/* ============================================================
   BY TUK — ponte nativa (só corre dentro do app das lojas)
   No browser este ficheiro não faz nada: o site continua igual.
   ============================================================ */
(function () {
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform());
  window.__NATIVE__ = native;
  if (!native) return;

  var P = (C.Plugins || {});
  var isIOS = C.getPlatform && C.getPlatform() === 'ios';
  document.documentElement.classList.add('native', isIOS ? 'ios' : 'android');

  function ready(fn) {
    if (document.readyState === 'complete') fn();
    else addEventListener('load', fn);
  }

  ready(function () {
    /* barra de estado a condizer com o app */
    try {
      var dark = window.__BT_THEME__ === 'dark';
      P.StatusBar && P.StatusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' });
      if (!isIOS && P.StatusBar) P.StatusBar.setBackgroundColor({ color: dark ? '#2C4D43' : '#F6F7F4' });
    } catch (e) {}

    /* o ecrã de arranque sai quando o app já desenhou */
    setTimeout(function () { try { P.SplashScreen && P.SplashScreen.hide(); } catch (e) {} }, 1600);

    /* voltar ao app: pedir dados frescos */
    try {
      P.App && P.App.addListener('appStateChange', function (s) {
        if (!s.isActive) return;
        if (typeof refreshAll === 'function') refreshAll();
        else if (typeof loadPending === 'function') { loadPending(); if (typeof loadJobs === 'function') loadJobs(); }
      });
    } catch (e) {}

    /* botão "voltar" do Android: fecha o que estiver aberto antes de sair */
    try {
      P.App && P.App.addListener('backButton', function (e) {
        if (typeof closeSheet === 'function' && document.querySelector('.sheet.open')) return closeSheet();
        if (e && e.canGoBack) history.back(); else P.App.exitApp();
      });
    } catch (e) {}
  });

  /* vibração nativa (melhor do que a do browser) */
  var _buzz = window.buzz;
  window.buzz = function () {
    try { P.Haptics && P.Haptics.vibrate({ duration: 400 }); } catch (e) { if (_buzz) _buzz.apply(null, arguments); }
  };

  /* ---------- notificações ---------- */
  window.btNativePush = async function () {
    try {
      if (!P.PushNotifications) return null;
      var perm = await P.PushNotifications.checkPermissions();
      if (perm.receive !== 'granted') perm = await P.PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') return null;
      await P.PushNotifications.register();
      return new Promise(function (res) {
        P.PushNotifications.addListener('registration', function (t) { res(t && t.value); });
        setTimeout(function () { res(null); }, 8000);
      });
    } catch (e) { return null; }
  };
})();
