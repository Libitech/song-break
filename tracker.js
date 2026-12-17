"use strict";

// 「何秒聴いたか」「曲が終わったか」だけを判定する。DOMにもchrome APIにも触らない。
//   onCounted  … その曲の再生が minSeconds に達した（1曲として数える）
//   onFinished … 数えた曲が終わった、または次の曲に移った
// 同じページに読み込み直されることがあるので、再宣言できる形にしておく
globalThis.SongTracker = class SongTracker {
  constructor({ minSeconds = 30, onCounted, onFinished }) {
    this.minSeconds = minSeconds;
    this.onCounted = onCounted;
    this.onFinished = onFinished;
    this.key = null;
    this.last = null;
    this.played = 0;
    this.counted = false;
  }

  // 曲が変わっていたら前の曲を締める
  setKey(key) {
    if (!key || key === this.key) return;
    this.finish();
    this.key = key;
  }

  // 再生位置が進むたびに呼ぶ。time は秒、now はミリ秒
  tick({ key, time, now, rate = 1 }) {
    this.setKey(key);
    const last = this.last;
    this.last = { time, now };
    if (!last) return;

    // 経過した実時間より大きく進んでいたら早送りなので、再生時間に含めない
    const delta = time - last.time;
    const elapsed = ((now - last.now) / 1000) * rate;
    if (delta <= 0 || delta > elapsed + 0.5) return;

    this.played += delta;
    if (!this.counted && this.played >= this.minSeconds) {
      this.counted = true;
      this.onCounted();
    }
  }

  // 一時停止やシークの前後をつなげて数えないようにする
  interrupt() {
    this.last = null;
  }

  // 曲の終わり。続けて2回呼ばれても onFinished は1回だけ
  finish() {
    const wasCounted = this.counted;
    this.reset();
    if (wasCounted) this.onFinished();
  }

  // 何も知らせずに、いまの曲を0秒から数え直す
  reset() {
    this.last = null;
    this.played = 0;
    this.counted = false;
  }
};
