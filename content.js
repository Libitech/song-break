"use strict";

(() => {
  // 拡張を入れ直すと同じページに2つ目が入るので、前のものを止める
  globalThis.stopSongBreak?.();
  const controller = new AbortController();

  const MIN_SECONDS = 30; // これ以上再生したら1曲と数える
  const DEFAULT_DUCK_PERCENT = 20; // 到達したとき、音量を元の何%まで下げるか
  const FADE_DOWN_MS = 10000; // 次の曲の開始から、この時間をかけて下げる
  const FADE_UP_MS = 5000; // 復帰するとき、この時間をかけて戻す

  const send = (type) => {
    // 拡張を更新した直後の古いページでは runtime が使えなくなる
    if (!chrome.runtime?.id) return Promise.resolve();
    return chrome.runtime.sendMessage({ type }).catch(() => {});
  };

  // ---- 曲の判定 ----

  const tracker = new SongTracker({
    minSeconds: MIN_SECONDS,
    onCounted: () => send("counted"),
    onFinished: () => send("finished"),
  });

  // 画面下のプレイヤーは構造がよく変わるので、プレイヤー本体のリンクから動画IDを取る
  function songKey(player) {
    const href = player.querySelector("a.ytp-title-link")?.href;
    return videoId(href) || videoId(location.href) || document.title;
  }

  function videoId(url) {
    try {
      return new URL(url).searchParams.get("v");
    } catch {
      return null;
    }
  }

  // ---- 音量 ----

  const ducker = new VolumeDucker({
    ratio: DEFAULT_DUCK_PERCENT / 100,
    fadeDownMs: FADE_DOWN_MS,
    fadeUpMs: FADE_UP_MS,
    onTakenOver: () => send("resume"),
  });

  // 音量を変えている間だけタイマーを動かす
  let timer = null;
  function syncTimer() {
    const needed = !!ducker.fade && ducker.playing;
    if (needed && timer === null) {
      timer = setInterval(() => {
        ducker.tick(performance.now());
        syncTimer();
      }, 50);
    } else if (!needed && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setDucked(on) {
    if (on) ducker.duck();
    else ducker.release();
    syncTimer();
  }

  // ---- プレイヤーのイベント ----

  const findPlayer = (el) =>
    el.closest?.("#movie_player, .html5-video-player, ytmusic-player");
  const isAd = (player) => !!player?.classList.contains("ad-showing");

  let video = null;
  let enabled = true;

  function setEnabled(on) {
    enabled = on;
    tracker.reset();
  }

  function onMedia(e) {
    const player = findPlayer(e.target);
    if (!player) return;
    video = e.target;
    const ad = isAd(player);
    ducker.handle({ video, type: e.type, now: performance.now(), ad });
    syncTimer();

    // 停止中も、音量を戻し終えるまで上の処理は続ける
    if (!enabled) return;

    // 広告は曲として数えない
    if (ad) return tracker.interrupt();

    switch (e.type) {
      case "timeupdate":
        tracker.tick({
          key: songKey(player),
          time: video.currentTime,
          now: performance.now(),
          rate: video.playbackRate,
        });
        break;
      case "loadstart":
        tracker.setKey(songKey(player));
        break;
      case "pause":
      case "seeking":
        tracker.interrupt();
        break;
      case "ended":
        tracker.finish(); // 1曲リピートは曲が変わらないので、ここで区切る
        break;
    }
  }

  // video要素が作り直されても拾えるよう、documentで受け取る
  for (const type of [
    "timeupdate", "loadstart", "emptied", "playing", "pause", "seeking", "ended", "volumechange",
  ]) {
    document.addEventListener(type, onMedia, { capture: true, signal: controller.signal });
  }

  // ---- 状態の同期 ----

  const onStorage = (changes, area) => {
    if (area === "session" && changes.ducked) setDucked(!!changes.ducked.newValue);
    if (area === "local" && changes.enabled) setEnabled(changes.enabled.newValue ?? true);
    if (area === "local" && changes.duckPercent) {
      ducker.setRatio((changes.duckPercent.newValue ?? DEFAULT_DUCK_PERCENT) / 100);
    }
  };
  chrome.storage.onChanged.addListener(onStorage);

  // 設定画面に「いま何秒まで数えたか」を返す
  const onMessage = (msg, _sender, sendResponse) => {
    if (msg?.type !== "status") return;
    sendResponse({
      detected: !!video,
      playing: !!video && !video.paused,
      ad: !!video && isAd(findPlayer(video)),
      played: Math.floor(tracker.played),
      minSeconds: MIN_SECONDS,
      counted: tracker.counted,
    });
  };
  chrome.runtime.onMessage.addListener(onMessage);

  globalThis.stopSongBreak = () => {
    controller.abort();
    ducker.stop();
    syncTimer();
    // 拡張が入れ直された後は、古い側の chrome API が使えないことがある
    try {
      chrome.storage.onChanged.removeListener(onStorage);
      chrome.runtime.onMessage.removeListener(onMessage);
    } catch {}
  };

  chrome.storage.local
    .get({ duckPercent: DEFAULT_DUCK_PERCENT, enabled: true })
    .then((settings) => {
      ducker.setRatio(settings.duckPercent / 100);
      setEnabled(settings.enabled);
    });

  // ページを再読み込みしても、下げている途中なら引き継ぐ
  send("hello").then((state) => {
    if (state?.ducked) ducker.duckNow();
  });
})();
