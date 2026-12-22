# Day 22: Jingle Bell Wrap

A cozy time-management game in code-drawn pixel art. It's December 22 at the Christmas market on the old town square, and you're the elf at the gift-wrapping stall. Four busy hours run from 16:00 to 20:00, about five minutes in all.
- Customers step up to the counter with an order in a speech bubble: the toy they want and how to wrap it (the paper and the ribbon). Their hearts show how long they'll wait.
- Tap the toy, then the paper. The elf carries them to the table.
- Fold the paper with three taps in time while a marker sweeps across a bar: tap when it's in the green. Mash, and the paper crumples into a lumpy gift for the bin.
- Tap the ribbon, then the customer, and the gift is handed over. Coins come for the gift, a tip for each heart left, a coin for a neat fold, and more for a whole order.
- You can tap ahead. The elf remembers three things after the one it's doing (numbered badges show the order), and ↶ takes the last one back.
- Each hour adds something: new toys, papers and ribbons, two-gift orders, impatient children who tip double, and in the last hour a rush and orders of three. Earn each hour's coins to go on (one star); more coins earn two and three. A failed hour can be played again.
- Then the boss: at 19:27 the square goes quiet and Santa's sleigh flies in. At 19:35 everyone makes way and Santa steps up alone, wanting three gifts before 20:00 for a 10-coin tip. Serve him and his sleigh takes off at closing time; if not, you can replay 19:00 to send him off happy.

It's one self-contained HTML file in raw WebGL, on the Day 21 engine with a fixed stall view, lit per pixel by lamps, the tree and the market's lights. Every pixel and sound is made in code, and it works offline. The music box plays *Joy to the World*. It grew out of the `prototypes/11-time-management` prototype ("Wrapper's Delight").

**Controls:** one tap per action, made for phones.
- Phone: tap a toy, a paper, a ribbon, a customer or the bin (the tap zones are generous). While folding, tap anywhere: a tap counts if the marker was in the green when your finger landed or when the game got it, so touch lag doesn't hurt, and Android phones buzz on hits and misses. The buttons at the bottom are ↶ (take back the last tap), pause and music. A finished gift makes the bubble of the customer it's for glow gold, and the very first gift is guided by an arrow.
- Mouse: click the same things. Right-click takes back the last one.
- Keyboard: `Q W E` toys, `A S D` papers, `Z X C` ribbons, `Space` (or `Enter`) to fold, `1 2 3` the customers, `B` the bin, `Backspace` take back, `M` music, `Esc`/`P` pause, `R` replay the hour (from pause or its card), `Enter` go on.

- **Play:** open `index.html` (double-click works offline).
- **Build:** run `npm ci` once, then `npm run build`.
- **Test:** `npm test` runs these checks in Node:
  - the data: four hours from 16:00, about five minutes, goals that climb, racks that only fill up, a gentle first hour, and the rush, Santa and three-gift orders in the last one
  - Santa: the square goes quiet first, everyone makes way (not counted as walking off), he takes the middle alone with patience until closing; a thinking player serves him nearly always, a person-like one usually
  - the rules case by case:
    - the to-do list and its limit, locked items, undo
    - a whole gift from toy to hand-over, and its pay
    - the wrong gift (refused, patience lost, put back)
    - a busy table; paper on paper and a ribbon on a bare toy (lumpy); the bin
    - the fold: three hits, a miss (not neat), mashing and dawdling (crumpled), the green moving, late taps counted if the marker was in the green when they happened (no further back than allowed, and never worse than an undated tap)
    - patience and walking off; children and Santa
    - the line, the rush, last call, the end of the hour
  - the same hour from the same seed
  - the players over 24 evenings:
    - a thinking player wins every evening and passes every hour first try
    - a person-like player nearly always wins
    - a sloppy player wins sometimes
    - idle, mashing, not reading the orders (lazy) and only glancing at the game every few seconds (as if doing the dishes) never pass an hour
- **Smoke:** `npm run smoke` runs the game in Chrome:
  - the release build ignoring dev links; sound and music
  - a whole gift made with real clicks and three timed fold clicks, guided by the arrow, with a tap in an empty row still fetching the ribbon, and paid for
  - keys and the undo button; a mashed fold into the bin; pause and resume
  - a passed hour going on, a failed hour retried, and the evening's card
  - touch on a phone (tap to start, tap a toy, tap to fold, the pause button)
  - layout fit at 1280x720, 390x844, 844x390 and 375x667
  - the evening's card when Santa wasn't served (Play 19:00 again)
  - a whole evening played by the thinking bot at 12x to Santa's happy ending, and progress across a reload

  Screenshots go to `shots/`; `--quick` skips the whole evening.
- **Cover:** `npm run cover` redraws `cover.webp` from the game.
- **Balance:** `node tools/sim.mjs [bots] [seeds]` plays whole evenings with each bot and prints the outcomes hour by hour.
- **Dev links** (`dev.html` only): `?skip`, `?fresh`, `?hour=N`, `?bot=think|human|sloppy|glance|lazy|masher|idle`, `?fast=N`, `?t=S`, `?at=order|fold|ready|botch|quiet|santa|result|lost|won|wonsad|cover`, `?hud`. `node tools/peek.mjs` takes timed screenshots of any of them.
- Docs: [DESIGN.md](DESIGN.md).
