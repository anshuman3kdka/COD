/**
 * Unified Web Game Portal SDK Adapter
 * Supports: 'none' (local / itch.io / Newgrounds), 'crazygames' (SDK v3),
 * 'poki' (SDK v2), 'gd' (GameDistribution), 'gamepix', 'gamemonetize'.
 *
 * Select via Vite mode / env: VITE_PLATFORM=crazygames|poki|gd|gamepix|gamemonetize|none
 */

const PLATFORM = (import.meta.env?.VITE_PLATFORM || import.meta.env?.MODE || 'none').toLowerCase();
const AD_TIMEOUT_MS = 12000;

function withTimeout(promise, ms = AD_TIMEOUT_MS, fallback = false) {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    Promise.resolve(promise)
      .then((val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

class PlatformAdapter {
  constructor() {
    this.id = this._detectPlatform();
    this.ready = false;
    this.gameplayActive = false;
    this.adActive = false;
    this._onMuteChange = null;
    this._onPauseRequest = null;
  }

  _detectPlatform() {
    if (['crazygames', 'poki', 'gd', 'gamepix', 'gamemonetize'].includes(PLATFORM)) {
      return PLATFORM;
    }
    if (typeof window !== 'undefined') {
      if (window.CrazyGames?.SDK) return 'crazygames';
      if (window.PokiSDK) return 'poki';
      if (window.gdsdk) return 'gd';
      if (window.GamePix) return 'gamepix';
    }
    return 'none';
  }

  get supportsAds() {
    return this.id !== 'none';
  }

  get label() {
    switch (this.id) {
      case 'crazygames': return 'CrazyGames';
      case 'poki': return 'Poki';
      case 'gd': return 'GameDistribution';
      case 'gamepix': return 'GamePix';
      case 'gamemonetize': return 'GameMonetize';
      default: return 'Local / Direct';
    }
  }

  setHooks({ onMuteChange, onPauseRequest } = {}) {
    this._onMuteChange = typeof onMuteChange === 'function' ? onMuteChange : null;
    this._onPauseRequest = typeof onPauseRequest === 'function' ? onPauseRequest : null;
  }

  async init() {
    try {
      if (this.id === 'crazygames' && window.CrazyGames?.SDK?.init) {
        await withTimeout(window.CrazyGames.SDK.init(), 5000);
        // Listen for platform mute setting if exposed
        const settings = window.CrazyGames.SDK.game?.settings;
        if (settings?.muteAudio && this._onMuteChange) {
          this._onMuteChange(true);
        }
      } else if (this.id === 'poki' && window.PokiSDK?.init) {
        await withTimeout(window.PokiSDK.init(), 5000);
      } else if (this.id === 'gd') {
        // GD SDK uses window.GD_OPTIONS event callback if present
        this._hookGDEvents();
      } else if (this.id === 'gamemonetize') {
        this._hookGMEvents();
      }
    } catch {
      // Never block game boot on SDK failures / adblockers
    }
    this.ready = true;
    return this.id;
  }

  _hookGDEvents() {
    if (typeof window === 'undefined') return;
    window.__GD_EVENT_HOOK__ = (eventName) => {
      if (eventName === 'SDK_GAME_PAUSE') {
        this._onPauseRequest?.(true);
        this._onMuteChange?.(true);
      } else if (eventName === 'SDK_GAME_START') {
        this._onMuteChange?.(false);
        this._onPauseRequest?.(false);
      }
    };
  }

  _hookGMEvents() {
    if (typeof window === 'undefined') return;
    window.__GM_EVENT_HOOK__ = (eventName) => {
      if (eventName === 'SDK_GAME_PAUSE') {
        this._onPauseRequest?.(true);
        this._onMuteChange?.(true);
      } else if (eventName === 'SDK_GAME_START') {
        this._onMuteChange?.(false);
        this._onPauseRequest?.(false);
      }
    };
  }

  loadingStart() {
    try {
      if (this.id === 'crazygames') {
        window.CrazyGames?.SDK?.game?.loadingStart?.();
      }
    } catch {}
  }

  loadingStop() {
    try {
      if (this.id === 'crazygames') {
        window.CrazyGames?.SDK?.game?.loadingStop?.();
      } else if (this.id === 'poki') {
        window.PokiSDK?.gameLoadingFinished?.();
      }
    } catch {}
  }

  gameplayStart() {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      if (this.id === 'crazygames') {
        window.CrazyGames?.SDK?.game?.gameplayStart?.();
      } else if (this.id === 'poki') {
        window.PokiSDK?.gameplayStart?.();
      }
    } catch {}
  }

  gameplayStop() {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      if (this.id === 'crazygames') {
        window.CrazyGames?.SDK?.game?.gameplayStop?.();
      } else if (this.id === 'poki') {
        window.PokiSDK?.gameplayStop?.();
      }
    } catch {}
  }

  happytime() {
    try {
      if (this.id === 'crazygames') {
        window.CrazyGames?.SDK?.game?.happytime?.();
      }
    } catch {}
  }

  /**
   * Requests a midgame/interstitial ad at a natural break (e.g. redeploy after death).
   * Always resolves (never rejects or soft-locks).
   */
  async requestMidgameAd({ onStart, onEnd } = {}) {
    if (this.adActive) return false;
    this.adActive = true;
    this.gameplayStop();

    const finish = (ok) => {
      this.adActive = false;
      onEnd?.(ok);
      return ok;
    };

    try {
      if (this.id === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
        return await withTimeout(
          new Promise((resolve) => {
            window.CrazyGames.SDK.ad.requestAd('midgame', {
              adStarted: () => {
                this._onMuteChange?.(true);
                onStart?.();
              },
              adFinished: () => {
                this._onMuteChange?.(false);
                resolve(true);
              },
              adError: () => {
                this._onMuteChange?.(false);
                resolve(false);
              },
            });
          })
        ).then(finish);
      }

      if (this.id === 'poki' && window.PokiSDK?.commercialBreak) {
        onStart?.();
        this._onMuteChange?.(true);
        await withTimeout(window.PokiSDK.commercialBreak(() => {
          this._onMuteChange?.(true);
        }));
        this._onMuteChange?.(false);
        return finish(true);
      }

      if (this.id === 'gd' && window.gdsdk?.showAd) {
        onStart?.();
        this._onMuteChange?.(true);
        await withTimeout(window.gdsdk.showAd());
        this._onMuteChange?.(false);
        return finish(true);
      }

      if (this.id === 'gamepix' && window.GamePix?.interstitialAd) {
        onStart?.();
        this._onMuteChange?.(true);
        await withTimeout(window.GamePix.interstitialAd());
        this._onMuteChange?.(false);
        return finish(true);
      }

      if (this.id === 'gamemonetize' && window.sdk?.showBanner) {
        onStart?.();
        this._onMuteChange?.(true);
        window.sdk.showBanner();
        this._onMuteChange?.(false);
        return finish(true);
      }
    } catch {}

    this._onMuteChange?.(false);
    return finish(false);
  }

  /**
   * Requests an opt-in rewarded ad. Resolves true ONLY when reward is earned.
   * In local/dev ('none') mode, grants the reward cleanly so flows can be tested.
   */
  async requestRewardedAd({ onStart, onEnd } = {}) {
    if (this.adActive) return false;
    this.adActive = true;
    const wasPlaying = this.gameplayActive;
    if (wasPlaying) this.gameplayStop();

    const finish = (rewarded) => {
      this.adActive = false;
      this._onMuteChange?.(false);
      onEnd?.(rewarded);
      return Boolean(rewarded);
    };

    try {
      if (this.id === 'none') {
        // Local dev / itch.io / direct test mode — instant preview grant
        onStart?.();
        return finish(true);
      }

      if (this.id === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
        return await withTimeout(
          new Promise((resolve) => {
            window.CrazyGames.SDK.ad.requestAd('rewarded', {
              adStarted: () => {
                this._onMuteChange?.(true);
                onStart?.();
              },
              adFinished: () => resolve(true),
              adError: () => resolve(false),
            });
          })
        ).then(finish);
      }

      if (this.id === 'poki' && window.PokiSDK?.rewardedBreak) {
        onStart?.();
        this._onMuteChange?.(true);
        const success = await withTimeout(window.PokiSDK.rewardedBreak(() => {
          this._onMuteChange?.(true);
        }), AD_TIMEOUT_MS, false);
        return finish(Boolean(success));
      }

      if (this.id === 'gd' && window.gdsdk?.showAd) {
        onStart?.();
        this._onMuteChange?.(true);
        await withTimeout(window.gdsdk.showAd('rewarded'));
        return finish(true);
      }

      if (this.id === 'gamepix' && window.GamePix?.rewardAd) {
        onStart?.();
        this._onMuteChange?.(true);
        const res = await withTimeout(window.GamePix.rewardAd());
        return finish(res?.success !== false);
      }
    } catch {}

    return finish(false);
  }

  storageGet(key) {
    try {
      if (this.id === 'crazygames' && window.CrazyGames?.SDK?.data?.getItem) {
        return window.CrazyGames.SDK.data.getItem(key);
      }
    } catch {}
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  storageSet(key, value) {
    try {
      if (this.id === 'crazygames' && window.CrazyGames?.SDK?.data?.setItem) {
        window.CrazyGames.SDK.data.setItem(key, value);
      }
    } catch {}
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore QuotaExceeded / Incognito blocks
    }
  }
}

export const platform = new PlatformAdapter();
