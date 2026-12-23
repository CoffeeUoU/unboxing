export const RARITIES = {
  common: {
    id: 'common',
    label: '普通',
    en: 'COMMON',
    weight: 46,
    color: '#8ecae6',
    hex: 0x8ecae6,
    glow: 0x67b8e3,
    stars: 1,
    hitsRequired: 4,
  },
  rare: {
    id: 'rare',
    label: '稀有',
    en: 'RARE',
    weight: 30,
    color: '#38bdf8',
    hex: 0x38bdf8,
    glow: 0x0ea5e9,
    stars: 2,
    hitsRequired: 4,
  },
  epic: {
    id: 'epic',
    label: '史诗',
    en: 'EPIC',
    weight: 15,
    color: '#c084fc',
    hex: 0xc084fc,
    glow: 0xa855f7,
    stars: 3,
    hitsRequired: 5,
  },
  legendary: {
    id: 'legendary',
    label: '传说',
    en: 'LEGENDARY',
    weight: 7,
    color: '#fbbf24',
    hex: 0xfbbf24,
    glow: 0xf59e0b,
    stars: 4,
    hitsRequired: 5,
  },
  mythic: {
    id: 'mythic',
    label: '隐藏款',
    en: 'SECRET',
    weight: 2,
    color: '#ff2e93',
    hex: 0xff2e93,
    glow: 0xff007f,
    stars: 5,
    hitsRequired: 6,
  },
};

export const VARIANTS = {
  standard: {
    id: 'standard',
    label: '原色款',
    short: '原色',
    icon: '',
    weight: 70,
    color: '#cbd5e1',
    badgeBg: 'rgba(255,255,255,0.14)',
    textColor: '#f8fafc',
    rank: 0,
  },
  jelly: {
    id: 'jelly',
    label: '透明果冻',
    short: '果冻',
    icon: '💎',
    weight: 15,
    color: '#67e8f9',
    badgeBg: 'linear-gradient(135deg, #22d3ee, #a78bfa)',
    textColor: '#0b0b12',
    rank: 1,
  },
  glow: {
    id: 'glow',
    label: '暗夜夜光',
    short: '夜光',
    icon: '🌙',
    weight: 10,
    color: '#34d399',
    badgeBg: 'linear-gradient(135deg, #10b981, #06b6d4)',
    textColor: '#04120e',
    rank: 2,
  },
  chrome_gold: {
    id: 'chrome_gold',
    label: '电镀鎏金',
    short: '鎏金',
    icon: '👑',
    weight: 5,
    color: '#fde047',
    badgeBg: 'linear-gradient(135deg, #f59e0b, #fef08a, #f59e0b)',
    textColor: '#1a1100',
    rank: 3,
  },
};

export function rollVariant() {
  const list = Object.values(VARIANTS);
  const total = list.reduce((s, v) => s + v.weight, 0);
  let r = Math.random() * total;
  for (const v of list) {
    r -= v.weight;
    if (r <= 0) return v.id;
  }
  return 'standard';
}

export function formatSerial(num) {
  return `NO.${String(num || 1).padStart(4, '0')}`;
}

export const SERIES = [
  {
    id: 'retro',
    name: '复古电子',
    en: 'RETRO TECH',
    icon: '🕹️',
    desc: '80-90年代千禧掌机与磁带机甲潮玩',
    boxColor: 0xf4efe1,
    boxAccent: 0xff4d6d,
    ribbonColor: 0x2b2d42,
    bgTint: '#1b1626',
  },
  {
    id: 'sea',
    name: '深海奇珍',
    en: 'DEEP SEA',
    icon: '🫧',
    desc: '深渊荧光生物与蒸汽朋克潜水秘宝',
    boxColor: 0x0f3b57,
    boxAccent: 0x00f5d4,
    ribbonColor: 0xffb703,
    bgTint: '#0b1c2c',
  },
  {
    id: 'space',
    name: '太空纪念',
    en: 'COSMIC RELICS',
    icon: '🪐',
    desc: '星际奇点、复古火箭与外星飞碟手办',
    boxColor: 0x1e1b38,
    boxAccent: 0x8b5cf6,
    ribbonColor: 0x38bdf8,
    bgTint: '#120f24',
  },
  {
    id: 'sweet',
    name: '甜品盲盒',
    en: 'SWEET DELIGHTS',
    icon: '🍰',
    desc: '高颜值釉面甜点与鎏金梦幻甜品屋',
    boxColor: 0xffe5ec,
    boxAccent: 0xff758f,
    ribbonColor: 0xffb703,
    bgTint: '#251520',
  },
];

export const ITEMS = [
  // === 复古电子 ===
  {
    id: 'retro_cassette',
    series: 'retro',
    name: '磁带 B面',
    rarity: 'common',
    flavor: '用铅笔转过三圈，依然能放出夏天的合成器浪潮。',
  },
  {
    id: 'retro_floppy',
    series: 'retro',
    name: '3.5寸软盘',
    rarity: 'common',
    flavor: '1.44MB 装不下世界，却装下了最初的存档按钮。',
  },
  {
    id: 'retro_gameboy',
    series: 'retro',
    name: '像素掌机',
    rarity: 'rare',
    flavor: '微绿液晶屏在被窝里微微发亮，电池电量永远还剩一格。',
  },
  {
    id: 'retro_arcade',
    series: 'retro',
    name: '街机摇杆台',
    rarity: 'epic',
    flavor: '清脆微动开关，一币通关的午后回忆。',
  },
  {
    id: 'retro_crt',
    series: 'retro',
    name: '彩虹显像管',
    rarity: 'legendary',
    flavor: '拍两下机顶就会恢复清晰的复古彩色小电视。',
  },
  {
    id: 'retro_golden_bot',
    series: 'retro',
    name: '全息黄金机甲狗',
    rarity: 'mythic',
    flavor: '【隐藏款】限量编号 001 的电镀潮玩电子犬，内置霓虹心跳核心。',
  },

  // === 深海奇珍 ===
  {
    id: 'sea_pearl',
    series: 'sea',
    name: '月光珍珠贝',
    rarity: 'common',
    flavor: '微微张开的贝壳里，藏着一颗自带柔光的乳白珍珠。',
  },
  {
    id: 'sea_coral',
    series: 'sea',
    name: '荧光珊瑚礁',
    rarity: 'common',
    flavor: '在深蓝海水里轻轻摇曳的霓虹糖果色珊瑚。',
  },
  {
    id: 'sea_sub',
    series: 'sea',
    name: '黄色潜水艇',
    rarity: 'rare',
    flavor: '圆滚滚的黄铜潜艇，螺旋桨正哒哒哒地向前巡航。',
  },
  {
    id: 'sea_jelly',
    series: 'sea',
    name: '电光水母灯',
    rarity: 'epic',
    flavor: '半透明果冻伞盖下，流淌着温柔的赛博生物电。',
  },
  {
    id: 'sea_nautilus',
    series: 'sea',
    name: '机械鹦鹉螺',
    rarity: 'legendary',
    flavor: '黄金比例螺壳与发条齿轮的深海炼金杰作。',
  },
  {
    id: 'sea_leviathan',
    series: 'sea',
    name: '深渊皇冠灯笼鱼',
    rarity: 'mythic',
    flavor: '【隐藏款】头顶悬浮星光诱饵与迷你王冠的深海霸主手办。',
  },

  // === 太空纪念 ===
  {
    id: 'space_meteor',
    series: 'space',
    name: '星尘陨石簇',
    rarity: 'common',
    flavor: '来自小行星带的紫晶矿石，摸上去还带着宇宙余温。',
  },
  {
    id: 'space_satellite',
    series: 'space',
    name: '迷你探测器',
    rarity: 'common',
    flavor: '展开太阳能翼板，正在向地球发送“滴——滴——”问候。',
  },
  {
    id: 'space_rocket',
    series: 'space',
    name: '复古银箭',
    rarity: 'rare',
    flavor: '经典流线型尾翼，点火三秒就能飞向漫画里的月球。',
  },
  {
    id: 'space_helmet',
    series: 'space',
    name: '镀金宇航头盔',
    rarity: 'epic',
    flavor: '金色反光面罩里，倒映着一整片璀璨星云。',
  },
  {
    id: 'space_ufo',
    series: 'space',
    name: '霓虹飞碟',
    rarity: 'legendary',
    flavor: '底部牵引光束已开启，专门吸走坏心情。',
  },
  {
    id: 'space_blackhole',
    series: 'space',
    name: '奇点星环仪',
    rarity: 'mythic',
    flavor: '【隐藏款】被透明力场封印在桌面上的迷你黑洞与吸积盘。',
  },

  // === 甜品盲盒 ===
  {
    id: 'sweet_donut',
    series: 'sweet',
    name: '草莓糖霜圈',
    rarity: 'common',
    flavor: '淋满亮面草莓釉与彩色糖针的零卡路里手办。',
  },
  {
    id: 'sweet_boba',
    series: 'sweet',
    name: '黑糖波霸杯',
    rarity: 'common',
    flavor: '晶莹冰块与Q弹珍珠清晰可见，三分糖去冰刚刚好。',
  },
  {
    id: 'sweet_macaron',
    series: 'sweet',
    name: '马卡龙小塔',
    rarity: 'rare',
    flavor: '三层法式少女酥饼，夹心还带着淡淡香草光泽。',
  },
  {
    id: 'sweet_cake',
    series: 'sweet',
    name: '草莓奶油蛋糕',
    rarity: 'epic',
    flavor: '顶着一颗红宝石大草莓，切开也舍不得吃掉。',
  },
  {
    id: 'sweet_parfait',
    series: 'sweet',
    name: '圣代水晶杯',
    rarity: 'legendary',
    flavor: '冰淇淋旋涡、威化脆笛与霓虹樱桃的终极叠叠乐。',
  },
  {
    id: 'sweet_crown_tart',
    series: 'sweet',
    name: '鎏金皇冠舒芙蕾',
    rarity: 'mythic',
    flavor: '【隐藏款】悬浮金箔皇冠与流动焦糖星河的殿堂级甜品盲盒。',
  },
];

export function getItemsBySeries(seriesId) {
  return ITEMS.filter((it) => it.series === seriesId);
}

export function getItemById(id) {
  return ITEMS.find((it) => it.id === id);
}

export function getSeriesById(id) {
  return SERIES.find((s) => s.id === id);
}

// Roll an item from a series with pity support
export function rollItem(seriesId, pityCounter = 0) {
  const pool = getItemsBySeries(seriesId);
  let rarityId = 'common';

  if (pityCounter >= 19) {
    // 20-pull guaranteed Legendary or Mythic
    rarityId = Math.random() < 0.35 ? 'mythic' : 'legendary';
  } else if (pityCounter > 0 && (pityCounter + 1) % 8 === 0) {
    // Every 8 pulls guaranteed Epic+
    const r = Math.random();
    rarityId = r < 0.12 ? 'mythic' : r < 0.38 ? 'legendary' : 'epic';
  } else {
    const total = Object.values(RARITIES).reduce((s, r) => s + r.weight, 0);
    let roll = Math.random() * total;
    for (const r of Object.values(RARITIES)) {
      roll -= r.weight;
      if (roll <= 0) {
        rarityId = r.id;
        break;
      }
    }
  }

  const candidates = pool.filter((it) => it.rarity === rarityId);
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
