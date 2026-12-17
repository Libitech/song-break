"use strict";

const DEFAULTS = { target: 10, duckPercent: 20, enabled: true };
const $ = (id) => document.getElementById(id);

// 開いているYouTube Musicのタブに、いまの曲を何秒まで数えたか聞く
async function askTabs() {
  const tabs = await chrome.tabs.query({ url: "https://music.youtube.com/*" });
  const replies = await Promise.all(
    tabs.map((tab) => chrome.tabs.sendMessage(tab.id, { type: "status" }).catch(() => null)),
  );
  const alive = replies.filter(Boolean);
  return { open: tabs.length > 0, song: alive.find((r) => r.playing) ?? alive[0] };
}

function songStatus({ open, song }) {
  if (!open) return "YouTube Musicが開かれていません";
  if (!song) return "YouTube Musicのタブを再読み込みしてください";
  if (!song.detected) return "曲を再生すると数え始めます";
  if (song.ad) return "広告の再生中です（曲数には入りません）";
  if (song.counted) return "この曲は数えました";
  return `この曲：${song.played}秒 / ${song.minSeconds}秒${song.playing ? "" : "（停止中）"}`;
}

async function render() {
  const [{ count, ducked }, { target, duckPercent, enabled }, tabs] = await Promise.all([
    chrome.storage.session.get({ count: 0, ducked: false }),
    chrome.storage.local.get(DEFAULTS),
    askTabs(),
  ]);

  $("count").textContent = count;
  $("goal").textContent = target;
  if (document.activeElement !== $("target")) $("target").value = target;
  // つまみの操作中は、保存待ちの古い値で上書きしない
  if (document.activeElement !== $("duck")) $("duck").value = duckPercent;
  showDuckPercent();

  let status = songStatus(tabs);
  if (count >= target) status = "この曲が終わったら音量を下げます";
  if (ducked) status = "音量を下げています";
  if (!enabled) status = "停止中です（曲数を数えません）";
  $("status").textContent = status;

  document.body.classList.toggle("stopped", !enabled);
  $("toggle").textContent = enabled ? "停止" : "開始";
  $("toggle").dataset.action = enabled ? "stop" : "start";
  $("toggle").classList.toggle("primary", !enabled);
  $("resume").hidden = !enabled;
  $("resume").textContent = ducked ? "音量を戻して続ける" : "0曲から数え直す";
  $("resume").classList.toggle("primary", ducked);
}

function showDuckPercent() {
  const percent = $("duck").valueAsNumber;
  const text = percent === 0 ? "無音" : `元の${percent}%`;
  $("duck-value").textContent = text;
  $("duck").setAttribute("aria-valuetext", text);
}

$("duck").addEventListener("input", (e) => {
  showDuckPercent();
  chrome.storage.local.set({ duckPercent: e.target.valueAsNumber });
});

$("target").addEventListener("input", (e) => {
  const value = e.target.valueAsNumber;
  if (Number.isInteger(value) && value >= 1 && value <= 99) {
    chrome.storage.local.set({ target: value });
  }
});
// 範囲外の値のまま離れたら、保存済みの値に戻す
$("target").addEventListener("blur", render);

$("resume").addEventListener("click", () => chrome.runtime.sendMessage({ type: "resume" }));

$("toggle").addEventListener("click", (e) =>
  chrome.runtime.sendMessage({ type: e.currentTarget.dataset.action }),
);

chrome.storage.onChanged.addListener(render);
setInterval(render, 1000);
render();
