<!-- markdownlint-disable MD033 MD045 MD013 -->
<p align="center">
  <img src="assets/back.png" width="100%" alt="Song Break">
</p>

<h1 align="center">Song Break</h1>

<p align="center">
  <strong>決めた曲数が流れたら、音量を下げて休憩どきを知らせる YouTube Music 用の Chrome 拡張機能</strong>
</p>

<p align="center">
  <a href="https://github.com/Libitech/song-break/releases/latest">
    <img src="https://img.shields.io/github/v/release/Libitech/song-break?color=blue&label=release" alt="Release" />
  </a>
  <img src="https://img.shields.io/badge/platform-Chrome-lightgrey" alt="Platform" />
  <img src="https://img.shields.io/badge/Manifest-V3-success" alt="Manifest V3" />
</p>

---

## どんな拡張機能？

**Song Break** は、YouTube Music で流れた曲を数え、決めた曲数に達したら音量をゆっくり下げる拡張機能です。

- タイマーの代わりに、「10曲聴いたら休憩」のように曲数で作業を区切れます。
- アラームは鳴りません。BGM が小さくなることで、区切りに気づけます。

<p align="center">
  <img src="assets/screenshot.png" width="100%" alt="Song Break の設定画面">
</p>

## 特徴

- **曲の途中では切らない**: 最後の曲が終わってから、次の曲の開始に合わせて 10 秒かけて音量を下げます。
- **戻すときもゆっくり**: 通知をクリックすると、5 秒かけて元の音量に戻ります。
- **飛ばした曲は数えない**: 30 秒以上再生した曲だけを 1 曲と数えます。早送りした分と広告は入りません。
- **曲数と音量を選べる**: 曲数は 1〜99 曲、下げたときの音量は元の 0〜90% から選べます。
- **データは外に出ません**: 再生の情報は、お使いのパソコンの中だけで扱います。外部のサーバーには送りません。

## インストール

1. [ダウンロードページ](https://github.com/Libitech/song-break/releases/latest) を開き、`song-break.zip` をダウンロードします。
2. ダウンロードしたファイルをダブルクリックして展開します。展開してできた `song-break` フォルダは、移動や削除をしない場所（書類フォルダなど）に置いてください。
3. Chrome のアドレスバーに `chrome://extensions` と入力して開きます。
4. 右上の **デベロッパーモード** をオンにします。
5. **パッケージ化されていない拡張機能を読み込む** を押し、手順 2 の `song-break` フォルダを選びます。
6. ツールバーのパズルのアイコンから **Song Break** の横のピンを押して、ツールバーに表示させます。

> **Note**: この方法で入れた場合、自動ではアップデートされません。新しい版が出たら、[アップデート](#アップデートと削除) の手順で入れ替えてください。

## 使い方

[YouTube Music](https://music.youtube.com/) で曲を流すだけで、数え始めます。設定は、ツールバーの Song Break のアイコンから変えられます。

| やりたいこと | 方法 |
| --- | --- |
| 音量を下げるまでの曲数を変える | 「音量を下げるまでの曲数」に入力（初期値は 10 曲） |
| どこまで下げるかを変える | 「下げたときの音量」のつまみを動かす（初期値は元の 20%、0% で無音）。下がっている最中に動かすと、その場で変わります |
| 音量を戻して、また数え始める | 通知をクリック、または「音量を戻して続ける」 |
| 数え直す | 「0曲から数え直す」 |
| 機能を止める・また使う | 「停止」「開始」 |

### アイコンの表示

| 表示 | 意味 |
| --- | --- |
| 数字 | 数えた曲数 |
| 休 | 決めた曲数に達して、音量を下げている |
| OFF | 停止中 |

数えた曲数は、Chrome を終了すると 0 に戻ります。

## プライバシーと権限

Song Break は、聴いた曲などの情報を **外部に送信しません**。すべてお使いのパソコンの中で処理します。

| 権限 | 使い道 |
| --- | --- |
| music.youtube.com での動作 | 曲の再生時間を数え、音量を変えるため。ほかのサイトでは動きません |
| スクリプトの実行 | インストール前から開いていた YouTube Music のタブでも、再読み込みせずに使えるようにするため |
| 通知 | 決めた曲数に達したことを知らせる |
| ストレージ | 設定と曲数を覚えておく |

## FAQ

- **曲数が増えない**
  ツールバーのアイコンを押し、「この曲：12秒 / 30秒」の秒数が増えているか確認してください。増えていないときは、YouTube Music のタブを再読み込みしてください。
- **通知が出ない**
  Mac では「システム設定 → 通知」、Windows では「設定 → システム → 通知」で、Google Chrome の通知を許可してください。
- **音量を下げている最中に、自分で音量を変えたい**
  YouTube Music の音量スライダーを動かすと、その音量がそのまま使われ、また 0 曲から数え始めます。元の音量に戻すときは、通知か「音量を戻して続ける」を使ってください。
- **スマートフォンのアプリでも使える？**
  使えません。パソコンの Chrome で再生しているときだけ動きます。

## アップデートと削除

- **アップデート**: 新しい `song-break.zip` をダウンロードして展開し、今の `song-break` フォルダの中身と入れ替えます。そのあと `chrome://extensions` で Song Break の更新ボタン（くるっとした矢印）を押します。
- **削除**: `chrome://extensions` で Song Break の **削除** を押します。

## ライセンス

© 2026 Libitech. All rights reserved.

YouTube および YouTube Music は Google LLC の商標です。Song Break は Google とは関係のない、独立した拡張機能です。
