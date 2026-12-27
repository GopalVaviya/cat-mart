// All tuning lives here: map positions (world units), prices, timings.
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const SIZE = 0.4;   // size of plants, fruit and plots together
  /** A farm's plots close together in one horizontal line (they share one bed), centred on x. */
  const row = (x, y, prices) => prices.map((price, i) => ({ x: x + (i - (prices.length - 1) / 2) * 187 * SIZE, y, price }));
  /*
   * The map, top to bottom:
   *   back wall:    trash can, milk stand   register   ice cream stand
   *   (aisle)       customers come in and queue here
   *   middle row:   apple stand   cashier's hiring place   potato stand
   *   (front lane)  customers leave here
   *   farms:        apple trees    hiring places   potato plants     each bed right below its own stand
   *   bottom:       cow      cow                   ice cream machine
   */
  /** A stand with its solid part, the spot to buy it, and the places where customers wait. */
  const stand = (x, y, price) => ({
    x, y, price, rect: { x: x - 110, y: y - 80, w: 220, h: 75 }, pad: { x, y: y + 55 },
    spots: [{ x: x - 102, y: y + 60 }, { x: x - 34, y: y + 72 }, { x: x + 34, y: y + 72 }, { x: x + 102, y: y + 60 }],
  });

  CM.CFG = {
    world: { w: 1420, h: 1490 },
    // area the owner can walk in
    walk: { x0: 60, y0: 312, x1: 1360, y1: 1450 },

    startCash: 100,

    // The owner and each helper have their own level, bought with money in the upgrade panel.
    // One line per level: price = what it costs to reach it, carry = how many things fit in her stack,
    // speed = how fast she walks (pace = its name in the panel), stamina = seconds a helper works before she falls asleep.
    player: {
      x: 385, y: 1010, r: 20,   // near the apple bed, so a phone shows the whole first plot with its price
      levels: [
        { price: 0, carry: 3, speed: 260, pace: 'Slow' },
        { price: 100, carry: 5, speed: 330, pace: 'Medium' },
        { price: 250, carry: 7, speed: 400, pace: 'Fast' },
      ],
    },

    // The products, in the order they open: a farm opens when the one before it has `after` plants. Then both can grow side by side.
    // slots = how many grow on one plant, grow = seconds until they are ripe.
    // In a farm only the next plot is for sale, and each costs more than the one before.
    farms: [
      { id: 'apple', plant: 'apple tree', crop: 'apples', sell: 5, slots: 3, grow: 5, stand: stand(285, 850, 50),
        plots: row(285, 1120, [50, 100, 200, 350]) },
      { id: 'potato', after: 2, plant: 'potato plant', crop: 'potatoes', sell: 10, slots: 2, grow: 7, stand: stand(1135, 850, 100),
        plots: row(1135, 1120, [400, 450, 600, 850]) },
      // The milk section: no plants but a cow. She eats apples from the trough and gives milk: 1 apple = 1 milk.
      { id: 'milk', after: 1, plant: 'cow', crop: 'milk', sell: 20, stand: stand(285, 482, 100), plots: [{ x: 285, y: 1370, price: 400 }, { x: 640, y: 1370, price: 500 }],   // side by side
        animal: {
          // trough, pail, rect: for the first cow; the second has the same around her. Both cows share one level.
          eats: 0, make: 6,   // farm number of her food, seconds for one milk
          trough: { x: 185, y: 1389 }, pail: { x: 387, y: 1389 }, reach: 62, wakeReach: 130, rect: { x: 233, y: 1335, w: 104, h: 36 },
          // bucket = how many apples fit in the trough and how much milk in the bucket, stamina = seconds of work before she falls asleep
          levels: [
            { price: 0, bucket: 3, stamina: 45 },
            { price: 150, bucket: 4, stamina: 90 },
            { price: 300, bucket: 5, stamina: 180 },
          ],
        } },
      // Ice cream: a machine that mixes 1 apple + 2 milk into 1 ice cream. It opens when the cow is bought and the potato farm has 3 plants.
      { id: 'icecream', name: 'ice cream', after: 1, also: { farm: 1, plants: 3 }, plant: 'ice cream machine', crop: 'ice cream', sell: 70, stand: stand(1135, 482, 200), plots: [{ x: 1080, y: 1370, price: 1300 }],
        machine: {
          make: 15, repair: 2,   // seconds for one ice cream; seconds the owner needs beside it to repair it
          needs: [{ farm: 0, key: 'apples', use: 1 }, { farm: 2, key: 'milk', use: 2 }],
          // she can fill it from every side, `side` = how near; input = where the arrow points
          side: 50, input: { x: 1018, y: 1380 }, output: { x: 1162, y: 1380 }, reach: 64, rect: { x: 990, y: 1330, w: 180, h: 38 },
          // apples, milk = how much fits in (as many ice creams as apples fit on its tray), run = seconds of work before it breaks
          levels: [
            { price: 0, apples: 3, milk: 6, run: 90 },
            { price: 300, apples: 4, milk: 8, run: 120 },
            { price: 600, apples: 5, milk: 10, run: 150 },
          ],
        } },
    ],
    plot: { size: SIZE, reach: 54, pickEvery: 0.22 },
    stand: { cap: 15, reach: 72, dropEvery: 0.12 },

    // The later helpers (potato, cow, ice cream) cost twice as much to upgrade: the shop earns much more by then.
    // Cats she can hire. A helper picks at one farm and fills that farm's stand, all by herself.
    // after = for sale once farm number `farm` has this many plants; wait = where she stands before she is hired
    workers: [
      { id: 'helper', name: 'Apple helper', farm: 0, after: { farm: 1, plants: 1 }, price: 300, pad: { x: 600, y: 1075 }, wait: { x: 495, y: 1068 }, side: -1, pickEvery: 0.45, dropEvery: 0.25,
        wakeReach: 80,   // the owner wakes her by coming this close
        levels: [
          { price: 0, carry: 2, speed: 130, pace: 'Slow', stamina: 45 },
          { price: 150, carry: 3, speed: 165, pace: 'Little slow', stamina: 90 },
          { price: 300, carry: 4, speed: 210, pace: 'Medium', stamina: 180 },
        ] },
      // The cashier sells at the register, all by herself; the owner only collects the cash. perItem = seconds to scan one item.
      { id: 'cashier', name: 'Cashier', job: 'cashier', farm: 0, after: { farm: 0, plants: 1 }, price: 150, pad: { x: 660, y: 800 }, wait: { x: 765, y: 793 }, post: { x: 756, y: 370 }, wakeReach: 80,
        levels: [
          { price: 0, speed: 200, perItem: 0.9, pace: 'Slow', stamina: 45 },
          { price: 150, speed: 200, perItem: 0.65, pace: 'Little slow', stamina: 90 },
          { price: 300, speed: 200, perItem: 0.4, pace: 'Medium', stamina: 180 },
        ] },
      // The farmer does the helper's job at the potato farm. side = -1: she fills the stand from its left side, away from the gap the customers use.
      { id: 'farmer', name: 'Potato helper', farm: 1, after: { farm: 1, plants: 3 }, price: 400, pad: { x: 815, y: 1075 }, wait: { x: 920, y: 1068 }, side: -1, pickEvery: 0.45, dropEvery: 0.25, wakeReach: 80,
        levels: [
          { price: 0, carry: 2, speed: 130, pace: 'Slow', stamina: 45 },
          { price: 300, carry: 3, speed: 165, pace: 'Little slow', stamina: 90 },
          { price: 600, carry: 4, speed: 210, pace: 'Medium', stamina: 180 },
        ] },
      // The milker picks apples, feeds the cow, and brings the milk to the milk stand.
      // feedAt, milkAt = where she stands at the trough and at the bucket of the first cow. Once there is an ice cream machine she
      // fills the stand only up to `leave` and always keeps `reserve` milk in the last cow's bucket, for the owner's ice cream.
      { id: 'milker', name: 'Cow helper', job: 'milker', farm: 2, after: { farm: 2, plants: 1 }, price: 350, pad: { x: 600, y: 1210 }, wait: { x: 495, y: 1203 }, pickEvery: 0.45, dropEvery: 0.25, wakeReach: 80,
        feedAt: { x: 145, y: 1385 }, milkAt: { x: 425, y: 1397 }, leave: 8, reserve: 2,
        levels: [
          { price: 0, carry: 2, speed: 130, pace: 'Slow', stamina: 45 },
          { price: 300, carry: 3, speed: 165, pace: 'Little slow', stamina: 90 },
          { price: 600, carry: 4, speed: 210, pace: 'Medium', stamina: 180 },
        ] },
      // The ice cream helper brings apples and milk to the machine and puts the ice cream on its stand. Only the owner can repair the machine.
      { id: 'icer', name: 'Ice cream helper', job: 'icer', farm: 3, after: { farm: 3, plants: 1 }, price: 500, pad: { x: 815, y: 1210 }, wait: { x: 920, y: 1203 }, side: -1, pickEvery: 0.45, dropEvery: 0.25, wakeReach: 80,
        loadAt: { x: 980, y: 1382 }, takeAt: { x: 1180, y: 1382 }, milkAt: { x: 425, y: 1397 },
        levels: [
          { price: 0, carry: 2, speed: 130, pace: 'Slow', stamina: 45 },
          { price: 300, carry: 3, speed: 165, pace: 'Little slow', stamina: 90 },
          { price: 600, carry: 4, speed: 210, pace: 'Medium', stamina: 180 },
        ] },
    ],

    register: {
      x: 710, y: 482,
      rect: { x: 615, y: 407, w: 190, h: 70 },
      serve: { x: 710, y: 368, r: 58 },   // the owner stands here (behind the counter) to sell
      reach: 48,                          // near the counter: collect the cash
      line: { x: 710, y: 547, dx: -64 },
      lineMax: 5,
      perItem: 0.3,                       // seconds to scan one item
    },

    // The trash can: the owner stands still beside it (for `delay` seconds) and throws away what she carries, one by one.
    // Walking past throws nothing away. hint = seconds with full arms and no place to put the things before the goal bar shows the can.
    trash: { x: 95, y: 350, rect: { x: 69, y: 322, w: 52, h: 28 }, reach: 48, delay: 0.5, every: 0.2, hint: 4 },

    customer: {
      speed: 170, takeEvery: 0.35,
      patience: 25,                       // with several products: seconds at an empty stand before giving up on that product
      door: { x: 1480, y: 618 }, out: { x: 1480, y: 970 },
      // they walk along the aisle behind the middle row (in), along the lane in front of it (out), and change between both in the gaps
      // mid = the middle row: whoever is above it uses laneIn, below it laneOut
      mid: 775, laneIn: 618, laneOut: 970, gaps: [505, 915, 1290],
      // index = number of plants owned
      max: [0, 3, 4, 6, 7, 8, 9, 10, 10, 11, 12, 13],
      every: [0, 4, 3.2, 2.6, 2.1, 1.7, 1.7, 1.6, 1.5, 1.4, 1.3, 1.2],
      kinds: ['bunny', 'bear', 'fox', 'panda', 'puppy'],
    },

    // The naughty cat: sneaks in, jumps on the fullest stand and throws things off until the owner comes close.
    // every = minutes until the next visit, one of these at random; throwEvery = seconds; reach = how near the owner must come
    // sneakReach = the same before anyone noticed it; avoid = it prefers a stand this far away from the owner
    // reward = money for catching it before the alarm
    naughty: { on: true, every: [2, 3, 5], speed: 190, run: 380, throwEvery: 1.6, reach: 72, catchReach: 80, sneakReach: 42, avoid: 260, reward: 20 },

    pad: { r: 50, delay: 0.25, payTime: 0.9 },   // stand on a pad: after `delay` the price is paid over `payTime`
  };
})(globalThis.CM);
