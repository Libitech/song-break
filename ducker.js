"use strict";

// 音量を少しずつ下げる・戻す。DOMのイベントやchrome APIには触らず、渡された video の volume だけを動かす。
//
// YouTube Music は曲の切り替えやシークのたびに音量を元へ戻すので、そのつど下げ直す。
// それ以外の値に変わったら本人がスライダーを動かしたとみなし、操作をやめる（onTakenOver）。
globalThis.VolumeDucker = class VolumeDucker {
  constructor({ ratio, fadeDownMs, fadeUpMs, onTakenOver, loadGraceMs = 3000 }) {
    this.ratio = ratio; // 元の音量の何倍まで下げるか
    this.fadeDownMs = fadeDownMs;
    this.fadeUpMs = fadeUpMs;
    this.onTakenOver = onTakenOver;
    this.loadGraceMs = loadGraceMs; // 読み込み後、プレイヤー側の音量調整とみなす時間
    this.video = null;
    this.loadedAt = -Infinity;
    this.ducked = false;
    this.pending = null; // "next-song": 次の曲が始まるのを待つ / "now": すぐ下げた状態にする
    this.reset();
  }

  reset() {
    this.level = 1; // 元の音量に掛ける倍率
    this.baseline = null; // 元の音量。null なら音量に触っていない
    this.applied = null; // 最後に設定した音量
    this.fade = null;
    this.clock = null;
  }

  get playing() {
    return !!this.video && !this.video.paused && !this.video.ended;
  }

  // 次の曲の再生が始まったら下げ始める
  duck() {
    if (this.ducked) return;
    this.ducked = true;
    this.pending = "next-song";
  }

  // ページを再読み込みしたときなど、すでに下がっている状態を引き継ぐ
  duckNow() {
    if (this.ducked) return;
    this.ducked = true;
    this.pending = "now";
  }

  release() {
    if (!this.ducked) return;
    this.ducked = false;
    if (this.pending) this.pending = null;
    else this.startFade(1, this.fadeUpMs);
  }

  setRatio(ratio) {
    this.ratio = ratio;
    if (!this.ducked || this.pending) return;
    if (this.fade) {
      this.fade.to = ratio;
    } else {
      this.level = ratio;
      this.write();
    }
  }

  // 拡張が入れ直されたとき用。すぐに元の音量へ戻す
  stop() {
    if (this.baseline !== null) this.video.volume = this.baseline;
    this.ducked = false;
    this.pending = null;
    this.reset();
  }

  // プレイヤーのイベントが届くたびに呼ぶ
  handle({ video, type, now, ad }) {
    this.video = video;
    if (type === "emptied") this.loadedAt = now;

    if (this.pending === "now") {
      this.pending = null;
      this.baseline = video.volume;
      this.level = this.ratio;
      this.write();
    } else if (this.pending === "next-song" && !ad && this.playing) {
      if (type === "playing" || type === "timeupdate") {
        this.pending = null;
        this.startFade(this.ratio, this.fadeDownMs);
      }
    }
    this.tick(now);
  }

  // 変化の途中は短い間隔で呼ぶ。停止中は進めない
  tick(now) {
    this.reconcile(now);
    if (!this.fade) return;
    if (!this.playing) {
      this.clock = null;
      return;
    }
    const fade = this.fade;
    if (this.clock !== null) fade.elapsed += now - this.clock;
    this.clock = now;

    const done = fade.elapsed >= fade.ms;
    this.level = done ? fade.to : fade.from + (fade.to - fade.from) * (fade.elapsed / fade.ms);
    this.write();
    if (!done) return;
    if (this.ducked) this.fade = null;
    else this.reset(); // 元の音量に戻ったので手を離す
  }

  startFade(to, ms) {
    if (this.baseline === null) {
      this.baseline = this.video.volume;
      this.applied = this.baseline;
    }
    this.fade = { from: this.level, to, ms, elapsed: 0 };
    this.clock = null;
  }

  write() {
    this.applied = this.baseline * this.level;
    this.video.volume = this.applied;
  }

  reconcile(now) {
    if (this.baseline === null) return;
    const { volume } = this.video;
    const near = (a, b) => Math.abs(a - b) < 0.005;
    if (near(volume, this.applied)) return;

    if (now - this.loadedAt < this.loadGraceMs || near(volume, this.baseline)) {
      this.baseline = volume;
      this.write();
      return;
    }
    const wasDucked = this.ducked;
    this.ducked = false;
    this.pending = null;
    this.reset();
    if (wasDucked) this.onTakenOver();
  }
};
