// Bộ sprite 2D pixel-art vẽ thủ công bằng ma trận ký tự -> offscreen canvas
(function (global) {
  const PALETTE = {
    ".": null,
    K: "#181425", // Viền tối
    W: "#ffffff", // Trắng sáng
    S: "#d8e2ef", // Thép sáng
    M: "#8b9bb4", // Thép trung
    D: "#5a6988", // Thép tối
    B: "#3b5dc9", // Áo xanh lam
    N: "#253a5e", // Xanh lam đậm
    F: "#f6d6bd", // Da
    L: "#733e39", // Nâu da / giày
    Y: "#f4b41b", // Vàng kim
    C: "#ffcd75", // Vàng nhạt
    O: "#b87b0b", // Vàng đậm
    G: "#38b764", // Xanh lá slime
    H: "#a7f070", // Xanh lá sáng
    T: "#257179", // Xanh đậm slime
    A: "#73eff7", // Xanh lơ sáng
    R: "#e43b44", // Đỏ
    P: "#ff77a8", // Hồng sáng
    Z: "#9e2835", // Đỏ đậm
    V: "#7a367b", // Tím vương giả
    U: "#b13e53", // Đỏ tím boss
  };

  function makeSprite(rows, flipX = false) {
    const h = rows.length;
    const w = rows[0].length;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[flipX ? w - 1 - x : x];
        const color = PALETTE[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return canvas;
  }

  function makeDual(rows) {
    return {
      right: makeSprite(rows, false),
      left: makeSprite(rows, true),
    };
  }

  // Hiệp sĩ 12x14 (idle & walk)
  const KNIGHT_IDLE = [
    "...KKKKKK...",
    "..KSSSSSSK..",
    ".KSSWWWWSSK.",
    ".KSMKKKKMSK.",
    ".KMKFKKFKMK.",
    "..KKKKKKKK..",
    "..KBBYYBBK..",
    ".KSBBBBBBKK.",
    ".KMKBBBBKFK.",
    "..KKNNNNKK..",
    "...KBBBBK...",
    "...KLLKLLK..",
    "...KLLKLLK..",
    "...KK..KK...",
  ];

  const KNIGHT_WALK = [
    "...KKKKKK...",
    "..KSSSSSSK..",
    ".KSSWWWWSSK.",
    ".KSMKKKKMSK.",
    ".KMKFKKFKMK.",
    "..KKKKKKKK..",
    "..KBBYYBBK..",
    ".KSBBBBBBKK.",
    ".KMKBBBBKFK.",
    "..KKNNNNKK..",
    "..KBBK.KBBK.",
    ".KLLK...KLLK",
    ".KKK.....KKK",
    "............",
  ];

  // Slime thường 12x10
  const SLIME_GREEN_1 = [
    "....KKKK....",
    "..KKHHHHKK..",
    ".KHHGGGGGGK.",
    ".KHGGGGGGGK.",
    "KHGGKGGKGGGK",
    "KGGGKGGKGGGK",
    "KGGGGGGGGGGK",
    "KTTTTTTTTTTK",
    ".KKKKKKKKKK.",
    "............",
  ];

  const SLIME_GREEN_2 = [
    "............",
    "...KKKKKK...",
    ".KKHHHHHHKK.",
    "KHHGGGGGGGGK",
    "KHGGKGGKGGGK",
    "KGGGKGGKGGGK",
    "KGGGGGGGGGGK",
    "KTTTTTTTTTTK",
    ".KKKKKKKKKK.",
    "............",
  ];

  // Slime xanh lơ (Lao nhanh)
  const SLIME_BLUE_1 = [
    "....KKKK....",
    "..KKAAAAKK..",
    ".KAABBBBBBK.",
    ".KABBBBBBBBK",
    "KABBKBBKBBBK",
    "KBBBKBBKBBBK",
    "KBBBBBBBBBBK",
    "KNNNNNNNNNNK",
    ".KKKKKKKKKK.",
    "............",
  ];

  const SLIME_BLUE_2 = [
    "............",
    "...KKKKKK...",
    ".KKAAAAAAKK.",
    "KAABBBBBBBBK",
    "KABBKBBKBBBK",
    "KBBBKBBKBBBK",
    "KBBBBBBBBBBK",
    "KNNNNNNNNNNK",
    ".KKKKKKKKKK.",
    "............",
  ];

  // Slime đỏ (Giáp trâu)
  const SLIME_RED_1 = [
    "....KKKK....",
    "..KKCCCCKK..",
    ".KCCRRRRRRK.",
    ".KCRRRRRRRRK",
    "KCRRKRRKRRRK",
    "KRRRKRRKRRRK",
    "KRRRRRRRRRRK",
    "KZZZZZZZZZZK",
    ".KKKKKKKKKK.",
    "............",
  ];

  const SLIME_RED_2 = [
    "............",
    "...KKKKKK...",
    ".KKCCCCCCKK.",
    "KCCRRRRRRRRK",
    "KCRRKRRKRRRK",
    "KRRRKRRKRRRK",
    "KRRRRRRRRRRK",
    "KZZZZZZZZZZK",
    ".KKKKKKKKKK.",
    "............",
  ];

  // Vua Slime Boss 16x16 (đội vương miện)
  const SLIME_BOSS_1 = [
    "....K..KK..K....",
    "....KYKYYKYK....",
    "....KYYYYYYK....",
    "...KKKKKKKKKK...",
    "..KKPPPPPPPPKK..",
    ".KPPUUUUUUUUUPK.",
    ".KPUUUUUUUUUUUK.",
    "KPUUUKUUUUKUUUPK",
    "KUUUUKUUUUKUUUUK",
    "KUUUUUKKKKUUUUUK",
    "KUUUUUUUUUUUUUUK",
    "KVVVVVVVVVVVVVVK",
    "KVVVVVVVVVVVVVVK",
    ".KKKKKKKKKKKKKK.",
    "................",
    "................",
  ];

  const SLIME_BOSS_2 = [
    "................",
    "....K..KK..K....",
    "....KYKYYKYK....",
    "....KYYYYYYK....",
    "..KKKKKKKKKKKK..",
    ".KKPPPPPPPPPPKK.",
    "KPPUUUUUUUUUUUPK",
    "KPUUUKUUUUKUUUPK",
    "KUUUUKUUUUKUUUUK",
    "KUUUUUKKKKUUUUUK",
    "KUUUUUUUUUUUUUUK",
    "KVVVVVVVVVVVVVVK",
    "KVVVVVVVVVVVVVVK",
    ".KKKKKKKKKKKKKK.",
    "................",
    "................",
  ];

  // Đồng xu 8x8
  const COIN_1 = [
    "..KKKK..",
    ".KCCCCK.",
    "KCYYYYCK",
    "KCYWWYCK",
    "KCYWWYCK",
    "KCYYYYCK",
    ".KOOOOK.",
    "..KKKK..",
  ];

  const COIN_2 = [
    "...KK...",
    "..KCCK..",
    "..KYYK..",
    "..KWYK..",
    "..KWYK..",
    "..KYYK..",
    "..KOOK..",
    "...KK...",
  ];

  // Bình máu 8x8
  const HEART_ITEM = [
    ".KK..KK.",
    "KPPKKRRK",
    "KPWRRRRK",
    "KRRRRRRK",
    ".KRRRRK.",
    "..KZZK..",
    "...KK...",
    "........",
  ];

  // Kiếm 10x4 (hướng phải)
  const SWORD = [
    "....KK....",
    "KKYYSSSSSK",
    "KOOYMMMMWK",
    "....KK....",
  ];

  // Tạo tile sàn ngục 16x16
  function makeFloorTile(variant) {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#242033";
    ctx.fillRect(0, 0, 16, 16);

    // Viền gạch mờ
    ctx.fillStyle = "#2d2840";
    ctx.fillRect(0, 0, 15, 1);
    ctx.fillRect(0, 0, 1, 15);
    ctx.fillStyle = "#1b1826";
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(15, 0, 1, 16);

    if (variant === 1) {
      ctx.fillStyle = "#2f2a42";
      ctx.fillRect(4, 5, 2, 1);
      ctx.fillRect(10, 11, 3, 1);
    } else if (variant === 2) {
      // Đốm rêu nhỏ
      ctx.fillStyle = "#2a473a";
      ctx.fillRect(3, 10, 2, 2);
      ctx.fillStyle = "#355c47";
      ctx.fillRect(4, 10, 1, 1);
    } else if (variant === 3) {
      // Vết nứt
      ctx.fillStyle = "#191524";
      ctx.fillRect(6, 4, 1, 3);
      ctx.fillRect(7, 6, 2, 1);
    }
    return canvas;
  }

  // Tạo tile tường bao 16x16
  function makeWallTile() {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#3a3352";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#4d446b";
    ctx.fillRect(1, 1, 6, 6);
    ctx.fillRect(9, 1, 6, 6);
    ctx.fillRect(5, 9, 6, 6);
    ctx.fillStyle = "#231e33";
    ctx.fillRect(0, 7, 16, 2);
    ctx.fillRect(7, 0, 2, 8);
    ctx.fillRect(0, 15, 16, 1);
    return canvas;
  }

  global.SPRITES = {
    knightIdle: makeDual(KNIGHT_IDLE),
    knightWalk: makeDual(KNIGHT_WALK),
    slimeGreen: [makeDual(SLIME_GREEN_1), makeDual(SLIME_GREEN_2)],
    slimeBlue: [makeDual(SLIME_BLUE_1), makeDual(SLIME_BLUE_2)],
    slimeRed: [makeDual(SLIME_RED_1), makeDual(SLIME_RED_2)],
    slimeBoss: [makeDual(SLIME_BOSS_1), makeDual(SLIME_BOSS_2)],
    coin: [makeSprite(COIN_1), makeSprite(COIN_2)],
    heart: makeSprite(HEART_ITEM),
    sword: makeSprite(SWORD),
    floorTiles: [
      makeFloorTile(0),
      makeFloorTile(1),
      makeFloorTile(2),
      makeFloorTile(3),
    ],
    wallTile: makeWallTile(),
  };
})(window);
