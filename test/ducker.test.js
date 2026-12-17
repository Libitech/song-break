"use strict";
// 実行: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
require("../ducker.js");

function setup({ volume = 1, ratio = 0.2 } = {}) {
  const video = { volume, paused: false, ended: false };
  let taken = 0;
  const ducker = new VolumeDucker({
    ratio, fadeDownMs: 10000, fadeUpMs: 5000, onTakenOver: () => taken++,
  });
  let now = 100000;
  const event = (type, ad = false) => ducker.handle({ video, type, now, ad });
  const run = (ms) => {
    for (let t = 0; t < ms; t += 50) {
      now += 50;
      ducker.tick(now);
    }
  };
  // 曲の読み込み。プレイヤーが音量を元に戻す動きも再現する
  const load = (v = volume) => {
    event("emptied");
    video.ended = false;
    video.volume = v;
    event("loadstart");
    event("playing");
  };
  const near = (expected) =>
    assert.ok(Math.abs(video.volume - expected) < 0.011, `${video.volume} ≠ ${expected}`);
  event("playing");
  run(5000);
  return { video, ducker, event, run, load, near, taken: () => taken };
}

test("次の曲が始まるまでは下げず、始まってから10秒かけて下げる", () => {
  const { video, ducker, event, run, load, near } = setup();
  video.ended = true;
  ducker.duck();
  event("ended");
  run(2000);
  near(1);
  load();
  near(1);
  run(5000);
  near(0.6);
  run(5000);
  near(0.2);
  run(60000);
  near(0.2);
});

test("曲の前に広告が入ったら、広告が終わって曲が始まってから下げる", () => {
  const { ducker, event, run, near } = setup();
  ducker.duck();
  event("playing", true);
  run(6000);
  near(1);
  event("playing");
  run(10000);
  near(0.2);
});

test("復帰は5秒かけて元の音量に戻り、その後は音量に触らない", () => {
  const { video, ducker, event, run, near } = setup({ volume: 0.5 });
  ducker.duck();
  event("playing");
  run(10100);
  near(0.1);
  ducker.release();
  near(0.1);
  run(2500);
  near(0.3);
  run(2600);
  assert.equal(video.volume, 0.5);
  video.volume = 0.9;
  event("volumechange");
  assert.equal(video.volume, 0.9);
});

test("下げている途中で復帰したら、その音量から戻る", () => {
  const { ducker, event, run, near } = setup();
  ducker.duck();
  event("playing");
  run(5000);
  ducker.release();
  run(100);
  near(0.61);
  run(5000);
  near(1);
});

test("停止中は音量の変化を進めない", () => {
  const { video, ducker, event, run, near } = setup();
  ducker.duck();
  event("playing");
  run(10100);
  video.paused = true;
  ducker.release();
  run(60000);
  near(0.2);
  video.paused = false;
  event("playing");
  near(0.2);
  run(5100);
  near(1);
});

test("変化の途中で曲が変わったりシークしたりしても、続きから変化する", () => {
  const { video, ducker, event, run, load, near } = setup();
  ducker.duck();
  event("playing");
  run(5000);
  load(0.8); // 曲ごとに元の音量が違う場合
  near(0.8 * 0.6);
  run(4000);
  video.volume = 0.8; // シーク
  event("volumechange");
  near(0.8 * 0.28);
  run(1100);
  near(0.16);
});

test("本人が音量を動かしたら、その音量のままにして復帰を知らせる", () => {
  for (const wait of [5000, 20000]) {
    const { video, ducker, event, run, taken } = setup();
    ducker.duck();
    event("playing");
    run(wait);
    video.volume = 0.45;
    event("volumechange");
    run(10000);
    assert.equal(video.volume, 0.45);
    assert.equal(taken(), 1);
  }
});

test("次の曲が始まる前に復帰したら、音量は変わらない", () => {
  const { ducker, event, run, near } = setup();
  ducker.duck();
  ducker.release();
  event("playing");
  run(20000);
  near(1);
});

test("下がっている最中に設定を変えたら、その場で反映する", () => {
  const { ducker, event, run, near } = setup();
  ducker.duck();
  event("playing");
  run(10100);
  ducker.setRatio(0.5);
  near(0.5);
});

test("再読み込みで引き継いだときは、すぐ下げた状態にする", () => {
  const { ducker, event, near } = setup();
  ducker.duckNow();
  event("loadstart");
  near(0.2);
});
