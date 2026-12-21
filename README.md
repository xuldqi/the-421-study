# 四点二十一分 · The 4:21 Study

[![make.fun](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/xuldqi/the-421-study/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/xuldqi/the-421-study/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

**《四点二十一分》** 是一款原创的单房间密室逃脱游戏，为 make.fun 的
["Make the best escape room game"](https://make.fun/bounty/best-escape-room-game-20261221-1600)
赏金（$100、无参赛费）而作。静态文件、桌面浏览器、离线运行，无任何网络请求，
无图片/字体/音频文件——整个房间由 CSS 绘制，音效由 WebAudio 合成。

An original one-room escape-room game. You wake up locked in a study where
the clock has stopped at 4:21. Three locks stand between you and the door,
every clue is in plain sight on the walls, and each lock feeds the next.

![The study: bookshelf, painting, stopped clock, calendar, desk, safe and door](screenshots/1-room.jpg)

## 三把锁 / The three locks

1. **锁一 · 书桌抽屉**：挂钟停在 4:21，日历圈住了 4 月 21 日——同一组数字。
   在抽屉的四位键盘上输入，得到黄铜钥匙。
2. **锁二 · 保险箱**：先用黄铜钥匙转动锁芯，再转三位拨盘。挂画《夜与昼》
   题着「先月，后星，再日」，月、星、日各配一个数字。打开后得到大门钥匙
   和一张纸条。
3. **锁三 · 大门**：纸条说「按红、黄、蓝、绿数书」——数书架上每种颜色的书，
   排成电子锁的四位密码；绿灯亮起后，再用大门钥匙开门。

The chain in English: the stopped clock (4:21) and the circled calendar date
open the desk drawer; the brass key plus the moon/star/sun painting open the
safe's three dials; the note inside sends you to count red, yellow, blue and
green books for the door keypad, and the door key finishes the escape.

## 玩法 / How it plays

- 点房间里的任何东西（书架、挂画、挂钟、日历、书桌、盆栽、保险箱、大门）
  都能凑近查看；右侧面板有逃脱路线、当前锁具和观察记录。
- 找到的物品进**背包**，点选物品再点要开的锁，或直接点锁按提示操作。
- 三级提示（越点越直白）、计时、试错计数、星级结算：零试错零提示三星。
- **键盘**：数字键输密码、回车确认、退格清除；← → 选拨盘、↑ ↓ 转拨盘；
  逃出后按 **R** 再玩一次。

## 运行 / Run it

```sh
node serve.ts          # 然后打开 http://localhost:8323/
```

或用任意静态文件服务器托管 `game/` 并打开 `index.html`。
无构建步骤、无依赖——整个游戏就是 `game/index.html` 一个文件。

## 验证 / Verify it

打开 `game/index.html?selftest=1` 会用真实谜题逻辑自动走完整个链条
（数书计数、错误密码被拒、0421 开抽屉、黄铜钥匙解锁拨盘、739 开保险箱、
3142 解电子锁、大门钥匙逃脱），在页面上打印 PASS/FAIL（当前 12/12 通过）。

`node shot-capture.mjs <chrome-binary>` 用无头 Chrome 真实点击 UI
（点书桌、按键盘、转拨盘、开门）截取 `screenshots/` 里的四张真实渲染图：
初始房间、抽屉打开背包有钥匙、保险箱拨盘 7-3-9、逃脱胜利画面。

## 结构 / Layout

- `game/index.html` — 整个游戏：房间绘制、谜题链、键盘/拨盘、背包、提示、
  音效、自测。
- `main.ts` — make.fun 入口程序（Node 22）：把 `game/` 与 `screenshots/`
  暂存到输出目录，并用 `vendor/makefun-game.ts`（按赏金要求从比赛 kit
  原样复制）生成 `dossier.json`。
- `screenshots/` — 四张真实渲染截图：房间、抽屉、拨盘、逃脱。
- `serve.ts`、`shot-capture.mjs` — 本地游玩与截图捕获。

## License

MIT — see [LICENSE](LICENSE). The vendored `vendor/makefun-game.ts` is
make.fun's kit file, included unchanged as the bounty requires.
