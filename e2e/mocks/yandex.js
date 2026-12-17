// A stand-in for the Yandex Games SDK: records the calls in window.__sdkCalls.
(function () {
  const calls = (window.__sdkCalls = []);
  const log = (name) => calls.push(name);
  const config = window.__sdkConfig ?? {};
  const data = {};
  const listeners = new Map();
  window.__sdkEvent = (event) => listeners.get(event)?.();

  const sdk = {
    environment: { i18n: { lang: config.lang ?? 'ru' } },
    deviceInfo: {
      type: window.matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop',
      isDesktop() {
        return this.type === 'desktop';
      },
    },
    isAvailableMethod: () => Promise.resolve(true),
    features: {
      LoadingAPI: {
        ready: () => {
          if (document.getElementById('startup')) log('ready-before-loader-removed');
          log('LoadingAPI.ready');
        },
      },
      GameplayAPI: {
        start: () => log('GameplayAPI.start'),
        stop: () => log('GameplayAPI.stop'),
      },
    },
    adv: {
      showFullscreenAdv({ callbacks }) {
        log('showFullscreenAdv');
        setTimeout(() => {
          callbacks.onOpen?.();
          callbacks.onClose(true);
        }, 300);
      },
      showRewardedVideo({ callbacks }) {
        log('showRewardedVideo');
        setTimeout(() => {
          callbacks.onOpen?.();
          callbacks.onRewarded();
          callbacks.onClose();
        }, 300);
      },
    },
    on(event, handler) {
      listeners.set(event, handler);
      log(`on:${event}`);
      return () => listeners.delete(event);
    },
    off(event) {
      listeners.delete(event);
      log('off:' + event);
    },
    getPlayer() {
      log('getPlayer');
      return Promise.resolve({
        getUniqueID: () => 'test-player',
        isAuthorized: () => true,
        getData(keys) {
          log('getData');
          if (config.read === 'blocked') return new Promise(() => {});
          if (config.read === 'failed') return Promise.reject(new Error('Read failed'));
          if (config.record) data[keys[0]] = config.record;
          return Promise.resolve(Object.fromEntries(keys.map((key) => [key, data[key]])));
        },
        setData(values) {
          log('setData');
          window.__cloudWrite = values;
          Object.assign(data, values);
          return Promise.resolve();
        },
      });
    },
    getStorage: () => Promise.resolve(localStorage),
  };

  window.YaGames = {
    init() {
      log('YaGames.init');
      if (config.initDelay)
        return new Promise((resolve) => setTimeout(() => resolve(sdk), config.initDelay));
      return Promise.resolve(sdk);
    },
  };
})();
