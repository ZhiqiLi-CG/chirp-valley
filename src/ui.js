// 啾啾谷 — DOM UI module: game.ui
// title screen, HUD (status, quest tracker, primary buttons + categorised menu drawer), toasts, dialogs with
// portraits, confirm, stackable panels, backpack, world map, settings, reward pop-ups, level-up banner, scene cards.
// Original design ("storybook paper"): cream paper sheets, stitched borders, coral ribbons, wooden name plates.

const CATS = [
  ['seed', '🌱', '种子'], ['crop', '🥕', '作物'], ['fish', '🐟', '鱼类'], ['food', '🍲', '料理'],
  ['forage', '🍄', '采集'], ['bug', '🦋', '昆虫'], ['ore', '💎', '矿石'], ['furniture', '🪑', '家具'],
  ['cloth', '👒', '服饰'], ['tool', '🛠️', '工具'], ['pet', '🐾', '宠物'], ['misc', '📦', '杂物'],
];
const CAT_HINT = {
  seed: '去农场的田地里种下它，记得浇水哦。',
  crop: '新鲜的收成，可以卖掉，也能拿去餐厅做菜。',
  fish: '刚钓上来的鱼，可以卖掉或者下厨。',
  food: '热乎乎的料理，闻起来真香。',
  forage: '在野外找到的小宝贝。',
  bug: '小心收好的虫虫，图鉴里会有记录。',
  ore: '亮晶晶的矿石，杂货店会收购。',
  furniture: '回到小屋就能把它摆出来。',
  cloth: '可以在服饰店里换上它。',
  tool: '随身带着的小工具。',
  pet: '和伙伴有关的物品。',
  misc: '',
};
const RARITY = [null, ['普通', '#b49a74'], ['优良', '#5ea84a'], ['稀有', '#3d8ccc'], ['珍贵', '#d4931a']];
const NAME_POOL = ['豆豆', '栗栗', '小麦', '青团', '布丁', '米粒', '柚子', '芝麻', '汤圆', '麻薯',
  '果冻', '松松', '啾米', '云朵', '橙橙', '可可', '团子', '露露', '桃桃', '咕咕', '糯糯', '叶叶'];
const SAVE_KEY = 'chirp_valley_save';

// menu drawer groups; modules' HUD buttons are sorted into these by id/label (or def.group)
const GROUPS = [
  { id: 'life', name: '生活', hint: '日子慢慢过', c1: '#b5e08f', c2: '#79bd5a', cr: '#4f9440' },
  { id: 'social', name: '社交', hint: '邻里与朋友', c1: '#ffc2b0', c2: '#ef8a72', cr: '#c9604a' },
  { id: 'collect', name: '收藏', hint: '记录与图鉴', c1: '#ffe19a', c2: '#f2ae45', cr: '#c98326' },
  { id: 'system', name: '系统', hint: '地图与设置', c1: '#b9e3f2', c2: '#69b6d6', cr: '#3f8bac' },
];
const GROUP_ALIAS = { life: 'life', 生活: 'life', social: 'social', 社交: 'social', collect: 'collect', collection: 'collect', 收藏: 'collect', system: 'system', 系统: 'system' };
const PRIMARY = { 'home-edit': 10, hall_quests: 20, map: 30, backpack: 40, menu: 50 };
const PRIMARY_LOOK = {
  backpack: ['#ffdc95', '#f2a54a', '#c47828'], hall_quests: ['#ffc6b4', '#ee8569', '#c25a42'],
  map: ['#bfe8ea', '#5fb8c2', '#35858f'], menu: ['#c6eba5', '#79bf57', '#4c8f37'], 'home-edit': ['#f1d2a8', '#c99561', '#94653a'],
};
const SCENE_ICON = { town: '🏘️', farm: '🌾', home: '🏡', forest: '🌲', beach: '🏖️', shop: '🏪', restaurant: '🍲', arcade: '🕹️', boutique: '👗', hall: '🏛️', lane: '🏠' };
const SCENE_SUB = {
  town: '山谷的心脏，大家都在这里碰头', farm: '种下今天，收获明天', home: '属于你的温暖小窝', forest: '雾气里藏着蘑菇和小虫',
  beach: '浪花、贝壳和咬钩的鱼', shop: '日用杂货，应有尽有', restaurant: '热腾腾的饭菜香', arcade: '叮叮当当的快乐时光',
  boutique: '今天想换什么样子？', hall: '委托、书香和镇长的花草茶', lane: '邻居们就住在这条小巷里',
};

// ---------------------------------------------------------------- original inline SVG icons
function gearPath(cx, cy, ro, ri, n) {
  const st = (Math.PI * 2) / n;
  const pt = (r, a) => `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < n; i++) {
    const b = i * st;
    d += (i ? 'L' : 'M') + pt(ro, b - st * 0.22) + 'L' + pt(ro, b + st * 0.22) + 'L' + pt(ri, b + st * 0.34) + 'L' + pt(ri, b + st * 0.66);
  }
  return d + 'Z';
}
const ICON = {
  acorn: '<svg viewBox="0 0 24 24"><path d="M12 5.2V2.6" stroke="#7a4a22" stroke-width="2.2" stroke-linecap="round"/><path d="M6.4 12.2h11.2c0 5-2.7 8.4-5.6 9.4-2.9-1-5.6-4.4-5.6-9.4z" fill="#e3a35b" stroke="#a8692f" stroke-width="1.3"/><path d="M4.6 11c0-3.6 3.3-6 7.4-6s7.4 2.4 7.4 6c0 .9-.6 1.5-1.5 1.5H6.1c-.9 0-1.5-.6-1.5-1.5z" fill="#8f5a2c" stroke="#6e4220" stroke-width="1.2"/><path d="M7.5 8.6h9M8.6 10.4h6.8" stroke="#b07a45" stroke-width="1" stroke-linecap="round"/><path d="M8.8 14c.3 2.3 1.2 4 2.4 5" stroke="#fff3d6" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><g stroke="#f0a42c" stroke-width="2" stroke-linecap="round"><path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8"/></g><circle cx="12" cy="12" r="5.2" fill="#ffd24a" stroke="#e8962a" stroke-width="1.4"/><circle cx="10.4" cy="10.4" r="1.5" fill="#fff6c9"/></svg>',
  dawn: '<svg viewBox="0 0 24 24"><g stroke="#f19a3e" stroke-width="2" stroke-linecap="round"><path d="M12 3.5v2.4M4.6 7.4l1.6 1.6M19.4 7.4l-1.6 1.6M2.5 14.5h2.4M19.1 14.5h2.4"/></g><path d="M6 15.5a6 6 0 0 1 12 0z" fill="#ffc24f" stroke="#e8862a" stroke-width="1.4"/><path d="M3 18.5h18M6.5 21.2h11" stroke="#d98a4a" stroke-width="1.8" stroke-linecap="round"/></svg>',
  dusk: '<svg viewBox="0 0 24 24"><path d="M6 15.5a6 6 0 0 1 12 0z" fill="#ff9a5a" stroke="#d8643a" stroke-width="1.4"/><path d="M3 18.5h18M6.5 21.2h11" stroke="#b9607a" stroke-width="1.8" stroke-linecap="round"/><circle cx="18.5" cy="5.5" r="1.1" fill="#ffd27a"/><circle cx="5.5" cy="7" r=".9" fill="#ffd27a"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M15.6 3.2a8.6 8.6 0 1 0 5.2 13.4 7 7 0 0 1-5.2-13.4z" fill="#ffe08a" stroke="#d6a33c" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="14" r="1.3" fill="#f0c45e"/><circle cx="12.5" cy="9" r=".9" fill="#f0c45e"/><path d="M19 4.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="#fff4c2"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M7 18.5h10.5a4 4 0 0 0 .6-8 5.6 5.6 0 0 0-10.7 1.6A3.3 3.3 0 0 0 7 18.5z" fill="#fbfdff" stroke="#8aa6bd" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  rain: '<svg viewBox="0 0 24 24"><path d="M7 15h10.5a4 4 0 0 0 .6-8A5.6 5.6 0 0 0 7.4 8.6 3.3 3.3 0 0 0 7 15z" fill="#eef4fa" stroke="#7b97b0" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3" stroke="#4fa3d9" stroke-width="1.8" stroke-linecap="round"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><g stroke="#6aa9d6" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/></g><circle cx="12" cy="12" r="2.2" fill="#fff" stroke="#6aa9d6" stroke-width="1.2"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 22s7-7.1 7-12.2A7 7 0 0 0 5 9.8C5 14.9 12 22 12 22z" fill="#ef7a5e" stroke="#b9503a" stroke-width="1.5"/><circle cx="12" cy="9.8" r="2.8" fill="#fff4e6"/></svg>',
  gear: `<svg viewBox="0 0 24 24"><path d="${gearPath(12, 12, 10, 7.6, 8)}" fill="#a47b52" stroke="#7a5534" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4" fill="#fff6e4" stroke="#7a5534" stroke-width="1.2"/></svg>`,
  bag: '<svg viewBox="0 0 32 32"><path d="M11.5 9.5V7.6a4.5 4.5 0 0 1 9 0v1.9" fill="none" stroke="#8a5528" stroke-width="2.4" stroke-linecap="round"/><rect x="5.5" y="9" width="21" height="19.5" rx="6.5" fill="#f2a24c" stroke="#9c5a22" stroke-width="2"/><path d="M5.6 16c4 2.6 16.8 2.6 20.8 0v-.8a6 6 0 0 0-6-6.2h-8.8a6 6 0 0 0-6 6.2z" fill="#d8802e" stroke="#9c5a22" stroke-width="1.6"/><rect x="13" y="15.2" width="6" height="5" rx="1.6" fill="#ffe2a0" stroke="#9c5a22" stroke-width="1.4"/><path d="M9.5 23.5h13" stroke="#c46e28" stroke-width="2.4" stroke-linecap="round"/><path d="M8.6 12.2c.6-1 1.4-1.6 2.6-1.8" stroke="#ffd59a" stroke-width="1.6" stroke-linecap="round"/></svg>',
  scroll: '<svg viewBox="0 0 32 32"><path d="M9 6.5h15.5a2.5 2.5 0 0 1 2.5 2.5v0a2.5 2.5 0 0 1-2.5 2.5H23v14.2a2.8 2.8 0 0 1-2.8 2.8H8.5" fill="#fff3d2" stroke="#a8733c" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 6.5a2.5 2.5 0 0 0-2.5 2.5v14.5H23" fill="none" stroke="#a8733c" stroke-width="1.9" stroke-linejoin="round"/><path d="M5 23.5h15.5v1.7A2.8 2.8 0 0 1 23 28H8a3 3 0 0 1-3-3z" fill="#f1d395" stroke="#a8733c" stroke-width="1.9" stroke-linejoin="round"/><path d="M10.5 12h8.5M10.5 15.6h8.5M10.5 19.2h5.5" stroke="#c99258" stroke-width="1.9" stroke-linecap="round"/><circle cx="19.5" cy="19.8" r="3.4" fill="#e85d4a" stroke="#a83c2c" stroke-width="1.3"/><path d="M18.3 19.8l1 1 1.7-1.9" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>',
  map: '<svg viewBox="0 0 32 32"><path d="M4 8.5l7.3-3 9.4 3 7.3-3v19.2l-7.3 3-9.4-3-7.3 3z" fill="#cdebd6" stroke="#357f69" stroke-width="2" stroke-linejoin="round"/><path d="M11.3 5.5v19.2M20.7 8.5v19.2" stroke="#357f69" stroke-width="1.5" opacity=".5"/><path d="M4.4 15.5c2.5 1.2 4.6-1.6 6.9-.3" stroke="#7cbfd9" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M7.5 22c2.8-.6 4-4.4 7.4-4.4s3.8 2.4 7.1 1.2" fill="none" stroke="#e8604c" stroke-width="1.8" stroke-dasharray="2.2 2.4" stroke-linecap="round"/><path d="M23.5 15.6s3.3-3.2 3.3-5.6a3.3 3.3 0 0 0-6.6 0c0 2.4 3.3 5.6 3.3 5.6z" fill="#e8604c" stroke="#a83c2c" stroke-width="1.2"/><circle cx="23.5" cy="10" r="1.2" fill="#fff"/></svg>',
  menu: '<svg viewBox="0 0 32 32"><rect x="5" y="5" width="9.6" height="9.6" rx="3.2" fill="#ffd36e" stroke="#c48d2a" stroke-width="1.5"/><rect x="17.4" y="5" width="9.6" height="9.6" rx="3.2" fill="#f4927a" stroke="#c2604a" stroke-width="1.5"/><rect x="5" y="17.4" width="9.6" height="9.6" rx="3.2" fill="#86cbe4" stroke="#3f8bac" stroke-width="1.5"/><rect x="17.4" y="17.4" width="9.6" height="9.6" rx="3.2" fill="#9fd67e" stroke="#4f9440" stroke-width="1.5"/><circle cx="8" cy="8" r="1.3" fill="#fff" opacity=".8"/><circle cx="20.4" cy="8" r="1.3" fill="#fff" opacity=".8"/><circle cx="8" cy="20.4" r="1.3" fill="#fff" opacity=".8"/><circle cx="20.4" cy="20.4" r="1.3" fill="#fff" opacity=".8"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  house: '<svg viewBox="0 0 32 32"><path d="M4.5 15.5L16 5.5l11.5 10" fill="none" stroke="#a5452f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 14v12.5h17V14L16 7z" fill="#fff1d6" stroke="#94653a" stroke-width="1.9" stroke-linejoin="round"/><path d="M6 14.6L16 6l10 8.6" fill="#e8735a" stroke="#a5452f" stroke-width="1.6" stroke-linejoin="round"/><rect x="13.3" y="18.5" width="5.4" height="8" rx="1.2" fill="#b77a45" stroke="#7a4e2a" stroke-width="1.3"/><rect x="9.5" y="16.5" width="3.2" height="3.2" rx=".6" fill="#9fd3ef" stroke="#94653a" stroke-width="1"/><rect x="19.3" y="16.5" width="3.2" height="3.2" rx=".6" fill="#9fd3ef" stroke="#94653a" stroke-width="1"/></svg>',
  book: '<svg viewBox="0 0 32 32"><path d="M16 9c-3-2.4-7-2.8-11-1.6v17c4-1.2 8-.8 11 1.6 3-2.4 7-2.8 11-1.6v-17C23 6.2 19 6.6 16 9z" fill="#fff3d6" stroke="#3f8bac" stroke-width="2" stroke-linejoin="round"/><path d="M16 9v17" stroke="#3f8bac" stroke-width="1.8"/><path d="M8 12.5c2-.4 3.9-.2 5.5.6M8 16.5c2-.4 3.9-.2 5.5.6M18.5 13.1c1.6-.8 3.5-1 5.5-.6" stroke="#8cc3dc" stroke-width="1.6" stroke-linecap="round"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20l1.4-6.4L2.7 9.2l6.5-.7z" fill="#ffd54a" stroke="#d8901f" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  sprig: '<svg viewBox="0 0 60 40"><path d="M4 36C18 30 30 20 40 6" fill="none" stroke="#9c7a4c" stroke-width="2" stroke-linecap="round"/><g fill="#9fcf7f" stroke="#6a9e52" stroke-width="1.2"><path d="M14 30c-6-1-9-6-8-10 5 0 9 4 8 10z"/><path d="M22 25c-2-6 0-11 4-13 2 4 1 10-4 13z"/><path d="M28 19c-6-2-8-7-6-11 5 1 8 6 6 11z"/><path d="M34 13c0-6 4-9 8-9 0 4-3 9-8 9z"/><path d="M24 27c5-4 10-4 13-1-3 3-8 4-13 1z"/></g><circle cx="41" cy="5" r="3" fill="#f4a3a0" stroke="#d2716c" stroke-width="1"/></svg>',
};
const PRIMARY_SVG = { backpack: 'bag', hall_quests: 'scroll', map: 'map', menu: 'menu', 'home-edit': 'house', settings: 'gear', menu_map: 'map', menu_settings: 'gear', menu_help: 'book' };
const PHASE_SVG = { morning: 'dawn', day: 'sun', evening: 'dusk', night: 'moon' };
const WEATHER_SVG = { rain: 'rain', storm: 'rain', cloudy: 'cloud', fog: 'cloud', snow: 'snow' };

const CSS = `
:root{--cv-cream:#fff7e6;--cv-paper:#fffcf4;--cv-line:#efd9ae;--cv-line2:#dcb57a;--cv-edge:#c99a5e;--cv-ink:#5b3f2a;--cv-ink2:#9a7b60;
--cv-accent:#f2a548;--cv-accent2:#d27d2c;--cv-coral:#ec7f5e;--cv-coral2:#c95c3f;--cv-green:#86c66a;--cv-green2:#4f9440;--cv-red:#e8604c;--cv-sky:#69b6d6;
--cv-shadow:0 5px 0 #caa06a,0 16px 34px rgba(70,40,15,.3);
--cv-font:system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC","Source Han Sans SC","LXGW Neo XiHei","WenQuanYi Micro Hei",sans-serif;
--cv-display:"LXGW WenKai","LXGW WenKai GB Lite","Kaiti SC","STKaiti","KaiTi","BiauKai","LXGW ZhenKai GB",var(--cv-font);
--cv-paper-bg:radial-gradient(120% 70% at 15% 0%,rgba(255,255,255,.85),rgba(255,255,255,0) 60%),radial-gradient(90% 60% at 100% 100%,rgba(238,203,150,.35),rgba(238,203,150,0) 60%),linear-gradient(#fffaf0,#fbefd6)}
.cv-root{position:fixed;inset:0;z-index:100;pointer-events:none;font-family:var(--cv-font);color:var(--cv-ink);
line-height:1.45;font-size:15px;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
.cv-root *,.cv-root *::before,.cv-root *::after,.cv-title *,.cv-title *::before,.cv-title *::after{box-sizing:border-box}
.cv-root button,.cv-root input,.cv-root select,.cv-root textarea{font-family:inherit}
.cv-ico{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:1}
.cv-ico svg{width:100%;height:100%}

/* ---------- shared classes ---------- */
.cv-btn{--b1:#fffdf7;--b2:#f8e6c2;--bd:#d9b27a;--sh:#cfa363;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:7px 16px;border-radius:999px;
border:2px solid var(--bd);background:linear-gradient(var(--b1),var(--b2));color:var(--cv-ink);font:700 14px/1.2 var(--cv-font);
box-shadow:0 3px 0 var(--sh),0 5px 10px rgba(110,70,30,.1),inset 0 1px 0 rgba(255,255,255,.8);cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;white-space:nowrap;
transition:transform .1s,box-shadow .1s,filter .15s}
@media (hover:hover){.cv-btn:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.04);box-shadow:0 4px 0 var(--sh),0 7px 14px rgba(110,70,30,.15),inset 0 1px 0 rgba(255,255,255,.8)}}
.cv-btn:active:not(:disabled){transform:translateY(2px);box-shadow:0 1px 0 var(--sh),inset 0 1px 0 rgba(255,255,255,.5);filter:brightness(.98)}
.cv-btn:disabled{filter:grayscale(.75);opacity:.55;cursor:not-allowed;box-shadow:0 2px 0 var(--sh)}
.cv-btn:focus-visible{outline:3px solid rgba(242,165,72,.55);outline-offset:2px}
.cv-btn.primary{--b1:#ffcd85;--b2:#f39c48;--bd:#d47a2c;--sh:#b8651f;color:#fff;text-shadow:0 1px 0 rgba(140,60,10,.45)}
.cv-btn.green{--b1:#bde69f;--b2:#7fc062;--bd:#4f9440;--sh:#457f38;color:#fff;text-shadow:0 1px 0 rgba(40,90,25,.45)}
.cv-btn.danger{--b1:#ffb8a8;--b2:#ea7563;--bd:#c4503f;--sh:#a84536;color:#fff;text-shadow:0 1px 0 rgba(130,40,30,.4)}
.cv-btn.small{min-height:30px;padding:4px 12px;font-size:13px}
.cv-btn.block{display:flex;width:100%}
.cv-card{background:linear-gradient(#fffefa,#fff8ea);border:2px solid var(--cv-line);border-radius:16px;padding:10px 12px;
box-shadow:0 2px 0 rgba(210,170,110,.3),inset 0 1px 0 #fff}
.cv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:9px}
.cv-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cv-row.between{justify-content:space-between}
.cv-tabs{display:flex;gap:4px;overflow-x:auto;padding:4px;margin:2px 0 10px;border-radius:20px;background:#f3e2bf;
box-shadow:inset 0 2px 4px rgba(150,105,50,.22),inset 0 -1px 0 rgba(255,255,255,.6);scrollbar-width:none;-webkit-overflow-scrolling:touch}
.cv-tabs::-webkit-scrollbar{display:none}
.cv-tab{flex:none;padding:6px 13px;border-radius:999px;border:0;background:transparent;color:#8a6a4c;
font:700 13px/1.2 var(--cv-font);white-space:nowrap;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:background .15s,color .15s,box-shadow .15s}
@media (hover:hover){.cv-tab:hover:not(.active){background:rgba(255,255,255,.55);color:var(--cv-ink)}}
.cv-tab.active{background:linear-gradient(#fffefa,#fff4dc);color:var(--cv-coral2);box-shadow:0 2px 0 #d9b27a,0 3px 6px rgba(120,80,30,.15)}
.cv-tab .cv-tab-n{display:inline-block;min-width:18px;margin-left:5px;padding:0 5px;border-radius:99px;background:rgba(160,120,70,.16);font-size:11px;text-align:center}
.cv-tab.active .cv-tab-n{background:#fde0d4;color:var(--cv-coral2)}
.cv-item{--rc:#ecd6aa;--rb1:#fffdf8;--rb2:#fcf1db;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:86px;padding:8px 4px 7px;
background:linear-gradient(var(--rb1),var(--rb2));border:2px solid var(--rc);border-radius:16px;color:var(--cv-ink);font:700 12px/1.2 var(--cv-font);text-align:center;
box-shadow:0 2px 0 rgba(200,160,100,.35),inset 0 -3px 0 rgba(0,0,0,.03);cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:transform .1s,border-color .12s,box-shadow .12s}
@media (hover:hover){.cv-item:hover{transform:translateY(-2px);box-shadow:0 4px 0 rgba(200,160,100,.35),0 6px 12px rgba(120,80,30,.12)}}
.cv-item:active{transform:scale(.96)}
.cv-item.r2{--rc:#a7d891;--rb1:#fbfff6;--rb2:#e8f6dc}
.cv-item.r3{--rc:#93c6ec;--rb1:#f7fbff;--rb2:#e0eefa}
.cv-item.r4{--rc:#ecc15a;--rb1:#fffbec;--rb2:#fde6ad}
.cv-item.r4::before{content:"";position:absolute;right:7px;bottom:7px;width:9px;height:9px;background:#fff;transform:rotate(45deg);border-radius:2px;
box-shadow:0 0 0 2px #ecc15a;animation:cv-twinkle 2.4s ease-in-out infinite}
.cv-item.active,.cv-item.selected{border-color:var(--cv-coral);box-shadow:0 0 0 3px rgba(236,127,94,.25),0 2px 0 rgba(200,120,90,.35)}
.cv-item .cv-item-icon{display:flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:50%;font-size:28px;line-height:1;
background:radial-gradient(circle at 40% 32%,rgba(255,255,255,.95),rgba(255,255,255,.35) 70%);box-shadow:inset 0 -3px 0 rgba(160,120,70,.12)}
.cv-item .cv-item-name{max-width:100%;padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-item .cv-item-count{position:absolute;right:5px;top:4px;padding:0 6px;border-radius:99px;background:rgba(255,255,255,.9);font-size:11px;font-weight:800;color:var(--cv-accent2);box-shadow:0 1px 0 rgba(200,150,80,.4)}
.cv-item .cv-item-new{position:absolute;left:6px;top:6px;width:10px;height:10px;border-radius:50%;background:var(--cv-red);box-shadow:0 0 0 2px #fff;animation:cv-bump 1.2s ease-in-out infinite}
.cv-muted{color:var(--cv-ink2);font-size:12.5px}
.cv-bar{position:relative;height:8px;background:#efdcb8;border-radius:99px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(110,70,30,.22)}
.cv-bar>i{display:block;height:100%;width:0;background:linear-gradient(#b5e396,#6fbd57);border-radius:inherit;transition:width .45s ease;box-shadow:inset 0 1px 0 rgba(255,255,255,.5)}
.cv-input{min-height:38px;padding:7px 12px;border-radius:12px;border:2px solid var(--cv-line2);background:#fffefa;color:var(--cv-ink);
font:500 15px/1.2 var(--cv-font);outline:none;min-width:0;box-shadow:inset 0 2px 3px rgba(150,105,50,.12)}
.cv-input:focus{border-color:var(--cv-accent);box-shadow:0 0 0 3px rgba(242,165,72,.22)}
.cv-chip{display:inline-flex;align-items:center;gap:3px;padding:1px 9px;border-radius:999px;background:#fbe6c2;color:#8a5a2b;font-size:11.5px;font-weight:800}
.cv-sep{height:0;border-top:2px dashed var(--cv-line);margin:12px 2px}
.cv-empty{text-align:center;padding:28px 10px;color:var(--cv-ink2)}
.cv-empty b{display:block;font-size:40px;line-height:1.2;margin-bottom:6px}

/* ---------- HUD: top ---------- */
.cv-hud-top{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;
padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) 0 max(10px,env(safe-area-inset-left));pointer-events:none;
user-select:none;-webkit-user-select:none;transition:opacity .25s}
.cv-hud-col{flex:none;display:flex;flex-direction:column;align-items:flex-start;gap:7px;min-width:0}
.cv-hud-col.right{flex:0 1 auto;align-items:flex-end}
.cv-hud-rowr{display:flex;align-items:center;gap:7px;min-width:0;max-width:100%}
.cv-pill{pointer-events:auto;display:inline-flex;align-items:center;gap:6px;max-width:100%;background:linear-gradient(#fffdf6,#fbf0d8);border:2px solid var(--cv-line2);
border-radius:999px;padding:4px 13px 4px 6px;box-shadow:0 3px 0 rgba(185,135,70,.45),0 6px 14px rgba(70,45,20,.16),inset 0 1px 0 #fff;font-weight:800;font-size:14px;white-space:nowrap}
.cv-pill .cv-ico{width:20px;height:20px}
.cv-hud-player{position:relative;padding:4px 14px 4px 4px;gap:9px;border-radius:30px}
.cv-hud-ava{position:relative;flex:none;width:48px;height:48px;border-radius:50%;background:radial-gradient(circle at 50% 35%,#e8f7ff,#bfe3f1 60%,#a6d68a 61%,#86c46a);
border:3px solid #fff;box-shadow:0 0 0 2px var(--cv-accent2),inset 0 -3px 6px rgba(40,80,40,.18);overflow:visible}
.cv-hud-ava canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:50%}
.cv-hud-lv{position:absolute;right:-9px;bottom:-6px;min-width:30px;height:19px;padding:0 6px;border-radius:99px;background:linear-gradient(#ffcd85,#f08f3e);border:2px solid #fff;
color:#fff;display:flex;align-items:center;justify-content:center;gap:1px;line-height:1;text-shadow:0 1px 0 rgba(140,60,10,.5);box-shadow:0 2px 0 #b8651f}
.cv-hud-lv small{font-size:8.5px;font-weight:900;opacity:.95}
.cv-hud-lv b{font-size:12px;font-weight:900}
.cv-hud-pinfo{display:flex;flex-direction:column;gap:3px;width:112px}
.cv-hud-name{font:800 14.5px/1.2 var(--cv-display);overflow:hidden;text-overflow:ellipsis}
.cv-hud-xp{height:8px}
.cv-hud-xpt{font-size:10px;font-weight:700;color:var(--cv-ink2);font-variant-numeric:tabular-nums;line-height:1}
.cv-hud-coins{position:relative;font-size:15px;padding:3px 14px 3px 6px}
.cv-hud-coins b{min-width:24px;font-variant-numeric:tabular-nums}
.cv-hud-clock{min-width:0;overflow:hidden;gap:5px;padding:4px 12px 4px 7px}
.cv-hud-clock span.t{min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.cv-hud-scene{font-size:13px;padding:3px 12px 3px 6px;max-width:46vw}
.cv-hud-scene .cv-ico{width:17px;height:17px}
.cv-hud-scene span:last-child{overflow:hidden;text-overflow:ellipsis}
.cv-bump{animation:cv-bump .35s ease}
.cv-coin-float{position:absolute;left:62%;top:-6px;font-weight:900;font-size:14px;pointer-events:none;animation:cv-float 1.1s ease-out forwards;text-shadow:0 1px 0 #fff,0 0 4px #fff}
.cv-coin-float.plus{color:#4f9a37}.cv-coin-float.minus{color:#d2573f}
.cv-hud-btn{pointer-events:auto;position:relative;flex:none;width:40px;height:40px;padding:0;border-radius:50%;border:2px solid var(--cv-line2);
background:linear-gradient(#fffdf6,#f8e8c6);box-shadow:0 3px 0 #cfa363,0 6px 12px rgba(90,60,30,.16),inset 0 1px 0 #fff;color:var(--cv-ink);display:flex;
align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:transform .1s,box-shadow .1s}
@media (hover:hover){.cv-hud-btn:hover{transform:translateY(-1px) rotate(20deg)}}
.cv-hud-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #cfa363}
.cv-hud-btn .ic{width:24px;height:24px;font-size:19px;line-height:1;display:flex;align-items:center;justify-content:center}
.cv-hud-btn .ic svg{width:100%;height:100%}
.cv-hud-btn .lb{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.cv-badge{position:absolute;top:-5px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:linear-gradient(#ff8a72,#e5503c);color:#fff;
font:800 11px/16px var(--cv-font);text-align:center;border:2px solid #fff;display:none;box-shadow:0 2px 4px rgba(120,30,10,.3);z-index:2;pointer-events:none}
.cv-badge.on{display:block;animation:cv-bump .35s ease}
.cv-badge.dot{min-width:14px;width:14px;height:14px;padding:0;top:-2px;right:-2px}

/* ---------- HUD: quest tracker ---------- */
.cv-trk{pointer-events:auto;position:relative;width:236px;border-radius:16px;background:linear-gradient(rgba(255,252,243,.97),rgba(251,240,215,.97));
border:2px solid var(--cv-line2);box-shadow:0 3px 0 rgba(185,135,70,.45),0 8px 18px rgba(70,45,20,.18),inset 0 1px 0 #fff;overflow:hidden;animation:cv-pop .3s ease-out}
.cv-trk::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:linear-gradient(var(--cv-coral),#f2b64e)}
.cv-trk-head{display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px 5px 13px;border:0;background:transparent;color:var(--cv-ink);cursor:pointer;text-align:left;font:800 12.5px/1.2 var(--cv-font)}
.cv-trk-head .cv-ico{width:19px;height:19px}
.cv-trk-head .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--cv-coral2);letter-spacing:.5px}
.cv-trk-head .n{flex:none;font-size:11px;font-weight:800;color:var(--cv-ink2);font-variant-numeric:tabular-nums}
.cv-trk-head .chev{flex:none;width:18px;height:18px;color:var(--cv-ink2);transition:transform .2s}
.cv-trk.collapsed .cv-trk-head .chev{transform:rotate(-90deg)}
.cv-trk-body{display:block;width:100%;padding:0 10px 9px 13px;border:0;background:transparent;color:var(--cv-ink);cursor:pointer;text-align:left;font:inherit}
.cv-trk.collapsed .cv-trk-body{display:none}
.cv-trk-title{display:flex;align-items:center;gap:6px;font:800 14.5px/1.25 var(--cv-display);margin-bottom:4px}
.cv-trk-title span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-trk-tag{flex:none;font:800 10px/1 var(--cv-font);padding:3px 6px;border-radius:6px;background:#ffd36e;color:#6b4300}
.cv-trk-tag.side{background:#cfe8f6;color:#245a78}.cv-trk-tag.story{background:#e6d6fb;color:#5b3a8c}
.cv-trk-goal{display:flex;align-items:flex-start;gap:6px;font-size:12.5px;font-weight:600;line-height:1.35;margin-top:3px}
.cv-trk-goal .ck{flex:none;width:13px;height:13px;margin-top:2px;border-radius:4px;border:2px solid #cfa363;background:#fff}
.cv-trk-goal.ok .ck{background:#7fc062;border-color:#4f9440;box-shadow:inset 0 0 0 2px #fff}
.cv-trk-goal.ok .lb{color:#6f8f5e;text-decoration:line-through;text-decoration-color:rgba(80,120,60,.5)}
.cv-trk-goal .lb{flex:1;min-width:0}
.cv-trk-goal .n{flex:none;font-weight:800;color:var(--cv-accent2);font-variant-numeric:tabular-nums}
.cv-trk .cv-bar{height:6px;margin:4px 0 2px 19px}
.cv-trk-ready{margin-top:6px;padding:5px 8px;border-radius:10px;background:#e4f5d8;color:#3d7a2e;font-size:12px;font-weight:800;line-height:1.35}
.cv-trk-more{margin-top:5px;font-size:11px;color:var(--cv-ink2);font-weight:700}
.cv-trk.pulse{animation:cv-trk-pulse .7s ease}

/* ---------- HUD: primary buttons ---------- */
.cv-hud-bar{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(20px,calc(env(safe-area-inset-bottom) + 12px));display:flex;align-items:flex-end;gap:12px;
pointer-events:none;z-index:70;transition:opacity .25s}
.cv-pbtn{--c1:#ffdc95;--c2:#f2a54a;--cr:#c47828;pointer-events:auto;position:relative;flex:none;width:62px;height:62px;padding:0;border-radius:50%;border:3px solid var(--cr);
background:linear-gradient(160deg,var(--c1),var(--c2));box-shadow:0 4px 0 var(--cr),0 9px 16px rgba(60,35,10,.28),inset 0 2px 0 rgba(255,255,255,.6);
cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:transform .12s,box-shadow .12s;color:var(--cv-ink)}
.cv-pbtn .ic{position:absolute;inset:5px;border-radius:50%;background:radial-gradient(circle at 42% 30%,#fffffb,#fbefd4 75%);display:flex;align-items:center;justify-content:center;
font-size:25px;line-height:1;box-shadow:inset 0 -3px 0 rgba(190,140,70,.22),0 1px 0 rgba(255,255,255,.5)}
.cv-pbtn .ic svg{width:31px;height:31px;transition:transform .2s}
.cv-pbtn .lb{position:absolute;left:50%;bottom:-11px;transform:translateX(-50%);padding:1px 9px 2px;border-radius:99px;background:linear-gradient(#fffdf6,#fbefd6);border:2px solid var(--cr);
font:800 11.5px/1.25 var(--cv-font);color:var(--cv-ink);white-space:nowrap;box-shadow:0 2px 0 rgba(0,0,0,.12)}
@media (hover:hover){.cv-pbtn:hover{transform:translateY(-3px);box-shadow:0 7px 0 var(--cr),0 12px 20px rgba(60,35,10,.28),inset 0 2px 0 rgba(255,255,255,.6)}
.cv-pbtn:hover .ic svg{transform:scale(1.08) rotate(-4deg)}}
.cv-pbtn:active{transform:translateY(3px);box-shadow:0 1px 0 var(--cr),0 4px 8px rgba(60,35,10,.25),inset 0 2px 0 rgba(255,255,255,.6)}
.cv-pbtn:focus-visible{outline:3px solid rgba(255,255,255,.9);outline-offset:3px}
.cv-pbtn.menu{width:72px;height:72px}
.cv-pbtn.menu .ic svg{width:36px;height:36px}
.cv-pbtn.menu.on .ic svg{transform:rotate(45deg) scale(.92)}
.cv-pbtn.menu.on{transform:translateY(2px);box-shadow:0 2px 0 var(--cr),0 0 0 6px rgba(255,255,255,.45),0 6px 12px rgba(60,35,10,.25)}
.cv-pbtn .cv-badge{top:-3px;right:-3px}
.cv-pbtn.got{animation:cv-got .45s ease}
.cv-root.cv-hud-hidden .cv-hud-top,.cv-root.cv-hud-hidden .cv-hud-bar,.cv-root.cv-hud-hidden .cv-menu,.cv-root.cv-hud-hidden .cv-menu-veil{opacity:0;pointer-events:none}
.cv-root.cv-hud-hidden .cv-hud-top *,.cv-root.cv-hud-hidden .cv-hud-bar *{pointer-events:none}

/* ---------- menu drawer ---------- */
.cv-menu-veil{position:absolute;inset:0;z-index:60;background:radial-gradient(120% 90% at 100% 100%,rgba(60,35,15,.38),rgba(60,35,15,.08) 70%);opacity:0;visibility:hidden;
transition:opacity .2s,visibility 0s linear .2s;pointer-events:none}
.cv-menu-veil.on{opacity:1;visibility:visible;transition-delay:0s;pointer-events:auto}
.cv-menu{position:absolute;z-index:65;right:max(10px,env(safe-area-inset-right));bottom:calc(max(20px,calc(env(safe-area-inset-bottom) + 12px)) + 92px);
width:min(520px,calc(100vw - 20px));max-height:calc(100% - 150px);display:flex;flex-direction:column;
background:var(--cv-paper-bg);border:3px solid var(--cv-line2);border-radius:26px;box-shadow:var(--cv-shadow),inset 0 0 0 2px rgba(255,255,255,.7),inset 0 -14px 28px rgba(214,170,105,.16);
transform-origin:calc(100% - 36px) calc(100% + 40px);opacity:0;visibility:hidden;transform:translateY(14px) scale(.9);
transition:opacity .18s,transform .22s cubic-bezier(.3,1.3,.5,1),visibility 0s linear .22s;pointer-events:none}
.cv-menu.on{opacity:1;visibility:visible;transform:none;transition-delay:0s;pointer-events:auto}
.cv-menu::before{content:"";position:absolute;inset:6px;border:2px dashed rgba(214,174,110,.55);border-radius:20px;pointer-events:none}
.cv-menu::after{content:"";position:absolute;right:30px;bottom:-14px;width:24px;height:24px;background:#fbefd6;border-right:3px solid var(--cv-line2);border-bottom:3px solid var(--cv-line2);
transform:rotate(45deg);border-radius:0 0 6px 0}
.cv-menu-head{position:relative;display:flex;align-items:center;justify-content:center;padding:0 52px;min-height:26px}
.cv-menu-body{position:relative;flex:1;min-height:0;overflow:auto;padding:4px 16px 8px;scrollbar-width:thin;scrollbar-color:#e3c48d transparent}
.cv-menu-sec{margin-top:6px}
.cv-menu-sech{display:flex;align-items:center;gap:8px;margin:0 2px 7px;font:800 14px/1.2 var(--cv-display)}
.cv-menu-sech i{flex:none;width:12px;height:12px;border-radius:4px;transform:rotate(45deg);background:linear-gradient(var(--c1),var(--c2));box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--cr)}
.cv-menu-sech small{font:700 11px/1 var(--cv-font);color:var(--cv-ink2)}
.cv-menu-sech::after{content:"";flex:1;height:0;border-top:2px dotted rgba(200,160,100,.5)}
.cv-menu-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}
.cv-mcard{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:7px 2px 6px;border-radius:16px;border:2px solid transparent;background:rgba(255,255,255,.55);
color:var(--cv-ink);font:800 12.5px/1.2 var(--cv-font);cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:transform .12s,background .12s,border-color .12s,box-shadow .12s;
box-shadow:0 2px 0 rgba(200,160,100,.25)}
@media (hover:hover){.cv-mcard:hover{transform:translateY(-2px);background:#fff;border-color:var(--cr);box-shadow:0 4px 0 var(--cr),0 8px 14px rgba(110,70,30,.12)}}
.cv-mcard:active{transform:translateY(1px) scale(.97)}
.cv-mcard:focus-visible{outline:3px solid rgba(242,165,72,.55);outline-offset:1px}
.cv-mcard .ic{position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:14px;font-size:23px;line-height:1;
background:linear-gradient(150deg,var(--c1),var(--c2));box-shadow:inset 0 2px 0 rgba(255,255,255,.55),inset 0 -3px 0 rgba(0,0,0,.08),0 2px 0 var(--cr)}
.cv-mcard .ic::after{content:"";position:absolute;left:7px;top:5px;width:14px;height:8px;border-radius:50%;background:rgba(255,255,255,.5);transform:rotate(-25deg)}
.cv-mcard .ic svg{width:30px;height:30px;position:relative;z-index:1}
.cv-mcard .lb{max-width:100%;padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-mcard .cv-badge{top:2px;right:8px}
.cv-menu-foot{position:relative;padding:4px 16px 12px;text-align:center;font-size:11.5px;color:var(--cv-ink2);font-weight:600}
.cv-menu-foot kbd{display:inline-block;min-width:20px;padding:0 5px;margin:0 2px;border-radius:5px;background:#fff;border:1px solid var(--cv-line2);box-shadow:0 1px 0 var(--cv-line2);font:800 10.5px/1.5 var(--cv-font);color:var(--cv-ink)}

/* ---------- toasts ---------- */
.cv-toasts{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 12px);display:flex;flex-direction:column;
align-items:center;gap:7px;z-index:800;pointer-events:none;width:max-content;max-width:min(560px,calc(100vw - 24px))}
.cv-toast{display:flex;align-items:center;gap:9px;max-width:100%;background:linear-gradient(#fffdf7,#fff3dc);border:2px solid var(--cv-line2);border-radius:999px;
padding:5px 16px 5px 5px;font-size:14px;font-weight:700;box-shadow:0 3px 0 rgba(185,135,70,.4),0 8px 18px rgba(70,45,20,.2);animation:cv-toast-in .32s cubic-bezier(.3,1.4,.5,1)}
.cv-toast.out{animation:cv-toast-out .25s ease-in forwards}
.cv-toast-icon{flex:none;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1;
background:radial-gradient(circle at 40% 32%,#fff,#ffe1a8);box-shadow:inset 0 -2px 0 rgba(210,150,60,.3)}
.cv-toast.noicon{padding-left:16px}
.cv-toast-text{overflow:hidden;text-overflow:ellipsis;line-height:1.35}
.cv-toast-n{flex:none;font-size:11px;color:#fff;background:var(--cv-coral);border-radius:99px;padding:0 7px;font-weight:800}

/* ---------- panels ---------- */
.cv-layer{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;
padding:max(30px,calc(env(safe-area-inset-top) + 22px)) max(12px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
background:transparent;transition:background .2s}
.cv-layer.top{background:radial-gradient(circle at 50% 45%,rgba(70,45,20,.2),rgba(50,30,12,.42))}
.cv-layer.closing{pointer-events:none;animation:cv-fade-out .18s ease-in forwards}
.cv-layer.closing .cv-panel{animation:cv-pop-out .18s ease-in forwards}
.cv-panel{position:relative;width:var(--cv-w,460px);max-width:100%;max-height:100%;display:flex;flex-direction:column;background:var(--cv-paper-bg);
border:3px solid var(--cv-line2);border-radius:26px;box-shadow:var(--cv-shadow),inset 0 0 0 2px rgba(255,255,255,.75),inset 0 -16px 30px rgba(214,170,105,.17),inset 0 10px 20px rgba(255,255,255,.5);
animation:cv-pop .26s cubic-bezier(.3,1.35,.5,1)}
.cv-panel::before{content:"";position:absolute;inset:6px;border:2px dashed rgba(214,174,110,.5);border-radius:20px;pointer-events:none}
.cv-panel-orn{position:absolute;bottom:4px;width:54px;height:36px;pointer-events:none;opacity:.8}
.cv-panel-orn.l{left:6px}.cv-panel-orn.r{right:6px;transform:scaleX(-1)}
.cv-panel-head{position:relative;display:flex;align-items:flex-start;justify-content:center;min-height:30px;padding:0 54px}
.cv-panel-title{position:relative;display:flex;justify-content:center;max-width:100%;margin-top:-19px;filter:drop-shadow(0 3px 0 rgba(150,60,30,.25))}
.cv-panel-title::before,.cv-panel-title::after{content:"";position:absolute;top:9px;width:30px;height:32px;background:linear-gradient(#e0694a,#c4553a);z-index:-1}
.cv-panel-title::before{left:-20px;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,32% 50%)}
.cv-panel-title::after{right:-20px;clip-path:polygon(0 0,100% 0,68% 50%,100% 100%,0 100%)}
.cv-panel-title span{position:relative;display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
font:800 17.5px/1.15 var(--cv-display);letter-spacing:1.5px;color:#fffaf0;padding:8px 24px 9px;border-radius:7px;
background:linear-gradient(#f79a76,#e4714f);box-shadow:inset 0 2px 0 rgba(255,255,255,.35),inset 0 -3px 0 rgba(150,50,25,.22),0 0 0 2px #c95c3f;
text-shadow:0 1px 0 rgba(120,40,20,.55)}
.cv-panel-close{position:absolute;top:8px;right:9px;width:36px;height:36px;border-radius:50%;border:2px solid var(--cv-line2);background:linear-gradient(#fffefa,#f8e8c8);color:#9a6d48;
cursor:pointer;box-shadow:0 2px 0 #cfa363;touch-action:manipulation;display:flex;align-items:center;justify-content:center;padding:0;z-index:2;transition:transform .12s,background .12s,color .12s}
.cv-panel-close svg{width:17px;height:17px}
@media (hover:hover){.cv-panel-close:hover{background:linear-gradient(#ffb8a6,#ec7f5e);border-color:#c95c3f;color:#fff;transform:rotate(90deg)}}
.cv-panel-close:active{transform:translateY(2px);box-shadow:none}
.cv-panel-body{position:relative;flex:1;min-height:0;overflow:auto;padding:8px 18px 20px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
scrollbar-width:thin;scrollbar-color:#e3c48d transparent}
.cv-panel-body::-webkit-scrollbar{width:8px}.cv-panel-body::-webkit-scrollbar-thumb{background:#e3c48d;border-radius:8px}

/* ---------- dialog ---------- */
.cv-dlg-layer{position:absolute;inset:0;z-index:500;display:flex;align-items:flex-end;justify-content:center;pointer-events:auto;cursor:pointer;
padding:12px max(12px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
background:linear-gradient(rgba(50,30,12,0) 40%,rgba(50,30,12,.3));animation:cv-fade-in .18s ease-out;user-select:none;-webkit-user-select:none}
.cv-dlg{position:relative;width:min(800px,100%);min-height:136px;display:flex;flex-direction:column;background:var(--cv-paper-bg);border:3px solid var(--cv-line2);
border-radius:24px;padding:24px 26px 20px;box-shadow:var(--cv-shadow),inset 0 0 0 2px rgba(255,255,255,.75),inset 0 -14px 26px rgba(214,170,105,.16);animation:cv-rise .26s cubic-bezier(.3,1.3,.5,1)}
.cv-dlg::before{content:"";position:absolute;inset:6px;border:2px dashed rgba(214,174,110,.5);border-radius:18px;pointer-events:none}
.cv-dlg.has-port{padding-left:162px}
.cv-dlg-port{position:absolute;left:20px;bottom:16px;width:124px;height:150px;border-radius:62px 62px 22px 22px;border:4px solid #fff;overflow:hidden;
background:radial-gradient(circle at 50% 30%,#f4fbff,#cbe9f6 55%,#a9d98b 56%,#84c467);box-shadow:0 0 0 3px var(--cv-line2),0 8px 16px rgba(70,45,20,.25);display:none}
.cv-dlg-port.on{display:flex;align-items:center;justify-content:center}
.cv-dlg-port canvas{position:absolute;inset:0;width:100%;height:100%}
.cv-dlg-port .emo{font-size:64px;line-height:1;filter:drop-shadow(0 3px 0 rgba(0,0,0,.12))}
.cv-dlg-emb{position:absolute;left:118px;bottom:14px;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 40% 32%,#fff,#ffe1a8);border:2px solid var(--cv-line2);
display:none;align-items:center;justify-content:center;font-size:18px;line-height:1;box-shadow:0 2px 0 rgba(190,140,70,.4);z-index:2}
.cv-dlg-emb.on{display:flex}
.cv-dlg-name{position:absolute;top:-21px;left:24px;max-width:calc(100% - 60px);display:none;align-items:baseline;gap:8px;overflow:hidden;white-space:nowrap;
background:linear-gradient(#cf9660,#a86b3c);color:#fff8e6;padding:6px 18px 7px;border-radius:12px;border:2px solid #85512a;
box-shadow:inset 0 2px 0 rgba(255,255,255,.3),inset 0 -2px 0 rgba(0,0,0,.15),0 3px 0 rgba(110,65,30,.4);text-shadow:0 1px 0 rgba(80,40,10,.6)}
.cv-dlg-name.on{display:flex}
.cv-dlg-name b{font:800 17px/1.1 var(--cv-display);letter-spacing:1px}
.cv-dlg-name small{font:700 12px/1.1 var(--cv-font);opacity:.88;overflow:hidden;text-overflow:ellipsis}
.cv-dlg.has-port .cv-dlg-name{left:160px}
.cv-dlg-main{flex:1;min-width:0}
.cv-dlg-text{font-size:17px;line-height:1.75;white-space:pre-wrap;word-break:break-word;min-height:3.5em;padding-right:14px}
.cv-dlg-next{position:absolute;right:20px;bottom:10px;width:18px;height:14px;display:none;animation:cv-bob .8s ease-in-out infinite}
.cv-dlg-next::before{content:"";position:absolute;inset:0;background:var(--cv-coral);clip-path:polygon(0 0,100% 0,50% 100%)}
.cv-dlg-next.on{display:block}
.cv-dlg-choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:8px;margin-top:12px}
.cv-dlg-choice{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 14px 9px 9px;border-radius:14px;border:2px solid var(--cv-line);
background:linear-gradient(#fffefa,#fff6e4);color:var(--cv-ink);font:700 15px/1.3 var(--cv-font);cursor:pointer;touch-action:manipulation;animation:cv-choice-in .25s ease-out both;
box-shadow:0 2px 0 rgba(200,160,100,.35);transition:transform .1s,border-color .12s,background .12s}
.cv-dlg-choice b{flex:none;width:24px;height:24px;border-radius:8px;background:#f6deb0;color:#8a5a2b;font-size:12px;display:flex;align-items:center;justify-content:center}
.cv-dlg-choice.hl{border-color:var(--cv-coral);background:linear-gradient(#fff8f2,#ffe9dc);box-shadow:0 2px 0 var(--cv-coral2),0 0 0 3px rgba(236,127,94,.18);transform:translateX(3px)}
.cv-dlg-choice.hl b{background:var(--cv-coral);color:#fff}
.cv-dlg-choice:active{transform:translateY(2px)}

/* ---------- confirm ---------- */
.cv-confirm-layer{position:absolute;inset:0;z-index:700;display:flex;align-items:center;justify-content:center;padding:16px;pointer-events:auto;
background:rgba(50,30,12,.42);animation:cv-fade-in .15s ease-out}
.cv-confirm{position:relative;width:min(380px,100%);background:var(--cv-paper-bg);border:3px solid var(--cv-line2);border-radius:24px;padding:38px 20px 18px;
box-shadow:var(--cv-shadow),inset 0 0 0 2px rgba(255,255,255,.75);animation:cv-pop .24s cubic-bezier(.3,1.4,.5,1);text-align:center}
.cv-confirm::before{content:"";position:absolute;inset:6px;border:2px dashed rgba(214,174,110,.5);border-radius:18px;pointer-events:none}
.cv-confirm-icon{position:absolute;left:50%;top:-30px;transform:translateX(-50%);width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;
font-size:30px;line-height:1;background:radial-gradient(circle at 40% 32%,#fff,#ffe1a8);border:3px solid var(--cv-line2);box-shadow:0 3px 0 rgba(185,135,70,.45)}
.cv-confirm-text{font-size:15.5px;line-height:1.65;white-space:pre-wrap;word-break:break-word;margin-bottom:16px}
.cv-confirm .cv-row{justify-content:center;gap:12px}
.cv-confirm .cv-btn{min-width:100px}

/* ---------- fx: rewards, level-up, scene card ---------- */
.cv-fx{position:absolute;inset:0;z-index:650;pointer-events:none;overflow:hidden}
.cv-rewards{position:absolute;left:50%;bottom:22%;transform:translateX(-50%);display:flex;flex-direction:column-reverse;align-items:center;gap:8px}
.cv-rewards.side{left:auto;right:max(14px,env(safe-area-inset-right));bottom:118px;transform:none;align-items:flex-end;flex-direction:column}
.cv-rewards.side .cv-reward{padding:3px 14px 3px 3px}.cv-rewards.side .cv-reward-ic{width:32px;height:32px;font-size:19px}.cv-rewards.side .cv-reward-t{font-size:13px}
.cv-reward{display:flex;align-items:center;gap:10px;padding:5px 18px 5px 5px;border-radius:999px;background:linear-gradient(#fffef8,#fff0cf);border:2px solid #e6be74;
box-shadow:0 3px 0 rgba(190,130,50,.45),0 10px 22px rgba(70,45,20,.22);animation:cv-reward-in .4s cubic-bezier(.2,1.5,.4,1);white-space:nowrap}
.cv-reward.out{animation:cv-reward-out .35s ease-in forwards}
.cv-reward-ic{position:relative;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:25px;line-height:1;
background:radial-gradient(circle at 40% 32%,#fff,#ffdf9e);box-shadow:inset 0 -3px 0 rgba(210,150,60,.35),0 0 0 2px #fff}
.cv-reward-ic::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:2px dashed rgba(240,170,70,.6);animation:cv-spin 6s linear infinite}
.cv-reward-t{font-size:15px;font-weight:800}
.cv-reward-t small{font-size:12px;color:var(--cv-ink2);font-weight:800;margin-right:5px}
.cv-reward-t em{font-style:normal;color:var(--cv-coral2);margin-left:5px}
.cv-reward.r2{border-color:#9fd38a}.cv-reward.r3{border-color:#8cc3ea}.cv-reward.r4{border-color:#e7b84f;background:linear-gradient(#fffbea,#ffe8a8)}
.cv-fly{position:absolute;left:0;top:0;animation:cv-fly-x .75s cubic-bezier(.45,0,.75,1) forwards}
.cv-fly>i{display:block;font-style:normal;font-size:26px;line-height:1;animation:cv-fly-y .75s cubic-bezier(.3,-1.1,.75,.5) forwards;filter:drop-shadow(0 3px 2px rgba(0,0,0,.2))}
.cv-lvup{position:absolute;left:50%;top:25%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;animation:cv-lvup 3.6s ease forwards}
.cv-lvup-rays{position:absolute;left:50%;top:46px;width:360px;height:360px;margin:-180px 0 0 -180px;border-radius:50%;
background:repeating-conic-gradient(rgba(255,220,120,.6) 0 9deg,rgba(255,220,120,0) 9deg 20deg);
-webkit-mask:radial-gradient(circle,#000 18%,transparent 68%);mask:radial-gradient(circle,#000 18%,transparent 68%);animation:cv-spin 10s linear infinite}
.cv-lvup-medal{position:relative;width:96px;height:96px;border-radius:50%;background:radial-gradient(circle at 36% 30%,#fff6cf,#f8c84e 58%,#dc941f);border:4px solid #fff;
box-shadow:0 0 0 3px #d38b1c,0 10px 22px rgba(120,70,0,.4);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#7a4510;animation:cv-medal .6s cubic-bezier(.2,1.6,.4,1)}
.cv-lvup-medal small{font:900 13px/1 var(--cv-font);letter-spacing:1px}
.cv-lvup-medal b{font:900 40px/1 var(--cv-display)}
.cv-lvup-rib{position:relative;margin-top:-12px;filter:drop-shadow(0 3px 0 rgba(150,60,30,.3))}
.cv-lvup-rib::before,.cv-lvup-rib::after{content:"";position:absolute;top:9px;width:32px;height:34px;background:linear-gradient(#e0694a,#c4553a);z-index:-1}
.cv-lvup-rib::before{left:-22px;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,32% 50%)}
.cv-lvup-rib::after{right:-22px;clip-path:polygon(0 0,100% 0,68% 50%,100% 100%,0 100%)}
.cv-lvup-rib span{display:block;padding:7px 30px 8px;border-radius:7px;background:linear-gradient(#f79a76,#e4714f);color:#fff;font:900 24px/1.1 var(--cv-display);letter-spacing:6px;
text-shadow:0 2px 0 rgba(120,40,20,.5);box-shadow:inset 0 2px 0 rgba(255,255,255,.35),0 0 0 2px #c95c3f}
.cv-lvup-sub{margin-top:10px;padding:4px 16px;border-radius:999px;background:rgba(255,251,238,.97);border:2px solid #e8c88e;font-size:14px;font-weight:800;box-shadow:0 3px 0 rgba(185,135,70,.4)}
.cv-lvup-sub:empty{display:none}
.cv-lvup-star{position:absolute;width:26px;height:26px;left:50%;top:46px;margin:-13px;animation:cv-star 1.4s ease-out forwards}
.cv-lvup-star svg{width:100%;height:100%}
.cv-scard{position:absolute;left:50%;top:27%;transform:translateX(-50%);text-align:center;white-space:nowrap;animation:cv-scard 2.9s ease forwards}
.cv-scard-orn{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:2px}
.cv-scard-orn::before,.cv-scard-orn::after{content:"";width:70px;height:2px;border-radius:2px;background:linear-gradient(90deg,rgba(255,250,235,0),#fffaeb)}
.cv-scard-orn::after{transform:scaleX(-1)}
.cv-scard-orn i{width:10px;height:10px;background:#fffaeb;transform:rotate(45deg);border-radius:2px;box-shadow:0 0 0 2px rgba(122,78,40,.55)}
.cv-scard-name{font:900 44px/1.15 var(--cv-display);letter-spacing:6px;color:#fffaf0;
text-shadow:0 3px 0 #7a4e28,3px 0 0 #7a4e28,-3px 0 0 #7a4e28,0 -3px 0 #7a4e28,2px 2px 0 #7a4e28,-2px 2px 0 #7a4e28,2px -2px 0 #7a4e28,-2px -2px 0 #7a4e28,0 8px 16px rgba(40,20,5,.35)}
.cv-scard-sub{display:inline-block;margin-top:8px;padding:3px 16px;border-radius:999px;background:rgba(80,50,25,.55);color:#fff8e8;font-size:14px;font-weight:700;letter-spacing:1px}

/* ---------- backpack ---------- */
.cv-bp-head{justify-content:space-between;margin-bottom:8px}
.cv-bp-coins{display:inline-flex;align-items:center;gap:5px;font-weight:800;font-size:15px;background:#fff;border:2px solid var(--cv-line);border-radius:999px;padding:2px 12px 2px 5px}
.cv-bp-coins .cv-ico{width:20px;height:20px}
.cv-bp-grid{margin-top:4px}
.cv-bp-detail{position:sticky;bottom:-20px;margin:12px -6px -8px;display:flex;gap:12px;align-items:flex-start;padding:12px;
box-shadow:0 -8px 16px rgba(251,239,214,.95),0 2px 0 rgba(210,170,110,.3);animation:cv-rise .2s ease-out}
.cv-bp-big{flex:none;width:64px;height:64px;border-radius:18px;background:radial-gradient(circle at 40% 32%,#fff,var(--rb2,#fff0d6));border:2px solid var(--rc,var(--cv-line));
display:flex;align-items:center;justify-content:center;font-size:36px}
.cv-bp-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.cv-bp-name{font:800 17px/1.2 var(--cv-display)}
.cv-bp-desc{font-size:13.5px;line-height:1.55}
.cv-bp-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
.cv-bp-detail.r2{--rc:#a7d891;--rb2:#e8f6dc;border-color:#cfe8bf}.cv-bp-detail.r3{--rc:#93c6ec;--rb2:#e0eefa;border-color:#c4def2}.cv-bp-detail.r4{--rc:#ecc15a;--rb2:#fde6ad;border-color:#f0d590}
.cv-rar{display:inline-flex;align-items:center;gap:3px;padding:1px 8px;border-radius:99px;font-size:11px;font-weight:800;color:#fff}

/* ---------- map ---------- */
.cv-map-wrap{position:relative;width:100%;overflow:hidden;border-radius:18px}
.cv-map{position:absolute;left:0;top:0;width:660px;height:430px;transform-origin:0 0}
.cv-map svg.bg{position:absolute;inset:0;width:100%;height:100%}
.cv-map-node{position:absolute;display:flex;align-items:center;gap:6px;height:46px;padding:4px 12px 4px 5px;border-radius:14px;border:2px solid #c99a5e;
background:linear-gradient(#fffdf6,#fbefd6);color:var(--cv-ink);cursor:pointer;font:800 13.5px/1.15 var(--cv-font);white-space:nowrap;transform:translate(-50%,-50%);
box-shadow:0 3px 0 #b88a52,0 6px 10px rgba(80,50,20,.18);transition:transform .12s,box-shadow .12s}
.cv-map-node .ic{flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:19px;line-height:1;
background:radial-gradient(circle at 40% 32%,#fff,#ffe2a8);box-shadow:inset 0 -2px 0 rgba(200,140,60,.3)}
.cv-map-node .tx{display:flex;flex-direction:column;align-items:flex-start;gap:1px}
.cv-map-node small{font-size:10.5px;font-weight:700;color:var(--cv-ink2)}
@media (hover:hover){.cv-map-node.go:hover{transform:translate(-50%,-50%) translateY(-3px);box-shadow:0 6px 0 #b88a52,0 10px 16px rgba(80,50,20,.2);border-color:var(--cv-coral)}}
.cv-map-node.go:active{transform:translate(-50%,-50%) translateY(2px);box-shadow:0 1px 0 #b88a52}
.cv-map-node.here{border-color:var(--cv-coral2);background:linear-gradient(#fff7ef,#ffe2d2);box-shadow:0 3px 0 var(--cv-coral2),0 0 0 5px rgba(236,127,94,.25),0 8px 14px rgba(80,50,20,.2)}
.cv-map-node.here small{color:var(--cv-coral2)}
.cv-map-node.locked{border-style:dashed;background:rgba(255,250,236,.75);color:#a58a6c;box-shadow:0 2px 0 rgba(184,138,82,.5);cursor:default}
.cv-map-node.locked .ic{filter:grayscale(1) opacity(.55)}
.cv-map-flag{position:absolute;left:50%;bottom:100%;margin-bottom:6px;transform:translateX(-50%);padding:2px 9px;border-radius:99px;background:var(--cv-coral);color:#fff;font-size:11px;font-weight:800;
box-shadow:0 2px 0 var(--cv-coral2);animation:cv-bob 1s ease-in-out infinite}
.cv-map-flag::after{content:"";position:absolute;left:50%;top:100%;margin-left:-5px;border:5px solid transparent;border-top-color:var(--cv-coral)}
.cv-map-legend{display:flex;justify-content:center;flex-wrap:wrap;gap:6px 14px;margin-top:10px;font-size:12px;color:var(--cv-ink2);font-weight:700}
.cv-map-legend i{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:5px;vertical-align:-1px;border:2px solid #c99a5e;background:#fff8e6}
.cv-map-legend i.h{border-color:var(--cv-coral2);background:#ffe2d2}.cv-map-legend i.l{border-style:dashed}

/* ---------- settings ---------- */
.cv-set-sec{margin-bottom:14px}
.cv-set-label{display:flex;align-items:center;gap:6px;font:800 14.5px/1.2 var(--cv-display);margin:0 0 7px 2px}
.cv-set-vol{display:grid;grid-template-columns:auto 1fr 44px;align-items:center;gap:10px;padding:4px 0}
.cv-set-vol input[type=range]{width:100%;accent-color:var(--cv-coral);height:26px}
.cv-set-vol .cv-muted{text-align:right;font-variant-numeric:tabular-nums}
.cv-name-row{display:flex;gap:8px;align-items:center}
.cv-name-row .cv-input{flex:1}
.cv-keys{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;font-size:13px;align-items:center}
.cv-keys kbd{justify-self:start;padding:1px 7px;border-radius:6px;background:#fff;border:1px solid var(--cv-line2);box-shadow:0 2px 0 var(--cv-line2);font:800 12px/1.5 var(--cv-font)}

/* ---------- title screen ---------- */
.cv-title{position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#cdeef5;font-family:var(--cv-font);color:var(--cv-ink);
user-select:none;-webkit-user-select:none;transition:opacity .6s ease,transform .6s ease}
.cv-title.out{opacity:0;transform:scale(1.04);pointer-events:none}
.cv-title-bg{position:absolute;inset:0;width:100%;height:100%}
.cv-title .cv-cl{animation:cv-drift 70s linear infinite}
.cv-title .cv-cl.b{animation-duration:95s;animation-delay:-40s}
.cv-title .cv-cl.c{animation-duration:120s;animation-delay:-80s}
.cv-title .cv-birds{animation:cv-birds 26s linear infinite}
.cv-title .cv-sway{transform-box:fill-box;transform-origin:50% 100%;animation:cv-sway 5s ease-in-out infinite}
.cv-title-center{position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;padding:20px;margin-top:-4vh;text-align:center}
.cv-logo{width:min(620px,92vw);height:auto;filter:drop-shadow(0 10px 18px rgba(60,40,15,.25));animation:cv-logo-in .9s cubic-bezier(.2,1.3,.4,1)}
.cv-logo text{font-family:var(--cv-display)}
.cv-logo .bird{transform-box:fill-box;transform-origin:50% 100%;animation:cv-hop 2.4s ease-in-out infinite}
.cv-title-tag{font:800 17px/1.3 var(--cv-display);color:#5b3f2a;letter-spacing:3px;padding:4px 18px;border-radius:99px;background:rgba(255,250,235,.8);box-shadow:0 2px 0 rgba(185,135,70,.35)}
.cv-title-start{position:relative;margin-top:12px;min-width:230px;min-height:60px;padding:10px 40px;border-radius:999px;border:3px solid #c46d23;cursor:pointer;
background:linear-gradient(#ffd690,#f39b45);color:#fff;font:900 24px/1 var(--cv-display);letter-spacing:6px;text-shadow:0 2px 0 rgba(140,60,10,.5);
box-shadow:0 6px 0 #a95b1b,0 14px 26px rgba(80,40,10,.3),inset 0 3px 0 rgba(255,255,255,.5);transition:transform .12s,box-shadow .12s,filter .2s;overflow:hidden;touch-action:manipulation}
.cv-title-start::after{content:"";position:absolute;top:0;bottom:0;left:-40%;width:30%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.6),rgba(255,255,255,0));
transform:skewX(-20deg);animation:cv-shine 2.8s ease-in-out infinite}
@media (hover:hover){.cv-title-start:hover:not(:disabled){transform:translateY(-3px);box-shadow:0 9px 0 #a95b1b,0 18px 30px rgba(80,40,10,.32),inset 0 3px 0 rgba(255,255,255,.5)}}
.cv-title-start:active:not(:disabled){transform:translateY(4px);box-shadow:0 2px 0 #a95b1b,inset 0 3px 0 rgba(255,255,255,.5)}
.cv-title-start:disabled{filter:grayscale(.6) brightness(1.05);cursor:wait}
.cv-title-start:disabled::after{display:none}
.cv-title-start:focus-visible{outline:4px solid rgba(255,255,255,.9);outline-offset:4px}
.cv-title-save{font-size:13.5px;font-weight:700;color:#5b3f2a;background:rgba(255,250,235,.75);padding:3px 14px;border-radius:99px;min-height:1.6em}
.cv-title-save:empty{visibility:hidden}
.cv-title-msg{font-size:13px;font-weight:700;color:#4b6b3a;display:flex;align-items:center;gap:8px}
.cv-title-msg i{width:14px;height:14px;border-radius:50%;border:3px solid rgba(75,107,58,.25);border-top-color:#4b6b3a;animation:cv-spin .8s linear infinite}
.cv-title-msg.ok i{display:none}
.cv-title-foot{position:absolute;left:0;right:0;bottom:max(14px,env(safe-area-inset-bottom));text-align:center;font-size:12.5px;font-weight:700;color:#fffdf2;text-shadow:0 1px 2px rgba(30,60,20,.6);padding:0 12px}
.cv-title-ver{position:absolute;right:14px;top:max(12px,env(safe-area-inset-top));font-size:11px;font-weight:800;color:rgba(60,90,100,.6);letter-spacing:1px}

@keyframes cv-pop{from{transform:scale(.9) translateY(8px);opacity:0}to{transform:none;opacity:1}}
@keyframes cv-pop-out{to{transform:scale(.94) translateY(6px);opacity:0}}
@keyframes cv-rise{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
@keyframes cv-fade-in{from{opacity:0}to{opacity:1}}
@keyframes cv-fade-out{to{opacity:0}}
@keyframes cv-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
.cv-map-flag{animation-name:cv-flag}
@keyframes cv-flag{0%,100%{transform:translateX(-50%) translateY(0)}50%{transform:translateX(-50%) translateY(-3px)}}
@keyframes cv-bump{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}
@keyframes cv-got{0%{transform:scale(1)}35%{transform:scale(1.16) rotate(-6deg)}70%{transform:scale(.96)}100%{transform:none}}
@keyframes cv-float{from{transform:translateY(0);opacity:1}to{transform:translateY(-26px);opacity:0}}
@keyframes cv-toast-in{from{transform:translateY(-14px) scale(.9);opacity:0}to{transform:none;opacity:1}}
@keyframes cv-toast-out{to{transform:translateY(-10px) scale(.96);opacity:0}}
@keyframes cv-choice-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes cv-twinkle{0%,100%{opacity:.4;transform:rotate(45deg) scale(.7)}50%{opacity:1;transform:rotate(45deg) scale(1.1)}}
@keyframes cv-trk-pulse{0%{box-shadow:0 0 0 0 rgba(242,165,72,.7),0 3px 0 rgba(185,135,70,.45)}100%{box-shadow:0 0 0 14px rgba(242,165,72,0),0 3px 0 rgba(185,135,70,.45)}}
@keyframes cv-reward-in{from{opacity:0;transform:translateY(18px) scale(.7)}to{opacity:1;transform:none}}
@keyframes cv-reward-out{to{opacity:0;transform:translateY(-16px) scale(.92)}}
@keyframes cv-fly-x{to{transform:translateX(var(--dx))}}
@keyframes cv-fly-y{0%{transform:translateY(0) scale(1)}100%{transform:translateY(var(--dy)) scale(.45);opacity:.85}}
@keyframes cv-spin{to{transform:rotate(360deg)}}
@keyframes cv-lvup{0%{opacity:0;transform:translateX(-50%) translateY(-20px) scale(.8)}10%{opacity:1;transform:translateX(-50%) scale(1.04)}16%{transform:translateX(-50%) scale(1)}85%{opacity:1}100%{opacity:0;transform:translateX(-50%) translateY(-14px)}}
@keyframes cv-medal{from{transform:scale(.3) rotate(-30deg)}to{transform:none}}
@keyframes cv-star{0%{opacity:0;transform:translate(0,0) scale(.3)}25%{opacity:1}100%{opacity:0;transform:translate(var(--sx),var(--sy)) scale(1) rotate(160deg)}}
@keyframes cv-scard{0%{opacity:0;transform:translateX(-50%) translateY(10px);letter-spacing:14px}14%{opacity:1;transform:translateX(-50%)}82%{opacity:1;transform:translateX(-50%)}100%{opacity:0;transform:translateX(-50%) translateY(-12px)}}
@keyframes cv-drift{from{transform:translateX(-500px)}to{transform:translateX(2000px)}}
@keyframes cv-birds{from{transform:translate(-200px,40px)}to{transform:translate(1900px,-60px)}}
@keyframes cv-sway{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}
@keyframes cv-hop{0%,62%,100%{transform:translateY(0)}70%{transform:translateY(-14px) scaleY(1.04)}78%{transform:translateY(0) scaleY(.94)}84%{transform:translateY(-5px)}90%{transform:none}}
@keyframes cv-logo-in{from{opacity:0;transform:translateY(-30px) scale(.85)}to{opacity:1;transform:none}}
@keyframes cv-shine{0%,55%{left:-40%}100%{left:130%}}

@media (max-width:600px){
 .cv-toasts{top:calc(env(safe-area-inset-top,0px) + 70px)}
 .cv-scard-name{font-size:34px;letter-spacing:4px}
}
@media (max-width:480px){
 .cv-root{font-size:14.5px}
 .cv-pill{font-size:13px;padding:3px 10px 3px 5px}
 .cv-hud-top{padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 0 max(8px,env(safe-area-inset-left));gap:6px}
 .cv-hud-col{gap:6px}
 .cv-hud-player{padding:3px 8px 3px 3px;gap:7px}
 .cv-hud-ava{width:40px;height:40px;border-width:2px}
 .cv-hud-pinfo{width:66px}
 .cv-hud-name{font-size:13px}
 .cv-hud-xpt{display:none}
 .cv-hud-scene{font-size:12px}
 .cv-hud-clock{padding:3px 8px 3px 4px;font-size:12px;gap:3px}
 .cv-hud-clock .cv-ico{width:17px;height:17px}
 .cv-hud-rowr{gap:5px}
 .cv-hud-btn{width:34px;height:34px}.cv-hud-btn .ic{width:20px;height:20px}
 .cv-trk{width:158px;border-radius:14px}
 .cv-trk-title{font-size:13px}
 .cv-trk-goal{font-size:11.5px}
 .cv-trk-ready{font-size:11px}
 .cv-hud-bar{gap:9px;right:max(8px,env(safe-area-inset-right))}
 .cv-pbtn{width:52px;height:52px;border-width:2.5px}
 .cv-pbtn .ic{inset:4px;font-size:21px}.cv-pbtn .ic svg{width:26px;height:26px}
 .cv-pbtn .lb{font-size:10.5px;padding:0 7px 1px;bottom:-10px}
 .cv-pbtn.menu{width:60px;height:60px}.cv-pbtn.menu .ic svg{width:30px;height:30px}
 .cv-menu{bottom:calc(max(20px,calc(env(safe-area-inset-bottom) + 12px)) + 80px);right:max(8px,env(safe-area-inset-right));width:calc(100vw - 16px)}
 .cv-menu-body{padding:2px 12px 6px}
 .cv-menu-grid{gap:4px}
 .cv-menu-sech{margin-bottom:4px;font-size:13px}
 .cv-mcard{padding:5px 0 4px;font-size:11px;gap:3px;border-radius:13px}
 .cv-mcard .ic{width:38px;height:38px;font-size:20px;border-radius:12px}
 .cv-mcard .cv-badge{right:2px}
 .cv-menu-foot{display:none}
 .cv-layer{padding:28px 6px 6px}
 .cv-panel{border-radius:22px}
 .cv-panel-title span{font-size:15.5px;padding:7px 18px 8px}
 .cv-panel-body{padding:6px 12px 16px}
 .cv-dlg{padding:22px 14px 16px;border-radius:20px;min-height:120px}
 .cv-dlg.has-port{padding-left:104px}
 .cv-dlg-port{left:12px;bottom:12px;width:82px;height:100px;border-width:3px;border-radius:41px 41px 16px 16px}
 .cv-dlg-port .emo{font-size:44px}
 .cv-dlg-emb{left:74px;bottom:8px;width:28px;height:28px;font-size:15px}
 .cv-dlg.has-port .cv-dlg-name{left:100px}
 .cv-dlg-name{left:14px;padding:5px 12px 6px}
 .cv-dlg-name b{font-size:15px}
 .cv-dlg-text{font-size:15.5px;line-height:1.65}
 .cv-grid{grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:7px}
 .cv-item{min-height:78px}.cv-item .cv-item-icon{width:40px;height:40px;font-size:24px}
 .cv-scard-name{font-size:30px}
 .cv-title-start{min-width:200px;min-height:54px;font-size:21px}
 .cv-title-tag{font-size:14px;letter-spacing:2px}
}
@media (max-height:520px){
 .cv-menu{max-height:calc(100% - 110px)}
 .cv-title-center{gap:6px}
 .cv-logo{width:min(440px,70vw)}
}
@media (prefers-reduced-motion:reduce){
 .cv-root *,.cv-root *::before,.cv-root *::after,.cv-title *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition:none!important}
}
`;

// ---------------------------------------------------------------- title screen art (original)
function titleBgSvg() {
  const flowers = [];
  let s = 11;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const cols = ['#ff8fa3', '#ffd35c', '#ffffff', '#c7a6ff', '#ff9e6b'];
  for (let i = 0; i < 70; i++) {
    const x = r() * 1600, y = 790 + r() * 110;
    flowers.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(3 + r() * 3).toFixed(1)}" fill="${cols[i % cols.length]}"/>`);
  }
  const tufts = [];
  for (let i = 0; i < 40; i++) {
    const x = r() * 1600, y = 700 + r() * 90;
    tufts.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)}l-5 -12m5 12l1 -15m-1 15l6 -11" stroke="#5d9e45" stroke-width="3" stroke-linecap="round"/>`);
  }
  const house = (x, y, roof, wall, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="12" rx="34" ry="6" fill="#4f8a3e" opacity=".25"/><rect x="-24" y="-22" width="48" height="34" rx="3" fill="${wall}" stroke="#9c7650" stroke-width="2.5"/><path d="M-32 -18 L0 -46 L32 -18 Z" fill="${roof}" stroke="#8a4a32" stroke-width="2.5" stroke-linejoin="round"/><rect x="-7" y="-6" width="14" height="18" rx="2" fill="#b07a45"/><rect x="-19" y="-14" width="9" height="9" rx="1.5" fill="#ffe7a0"/><rect x="10" y="-14" width="9" height="9" rx="1.5" fill="#ffe7a0"/><rect x="14" y="-50" width="7" height="14" fill="#a8693a"/></g>`;
  const tree = (x, y, k = 1, c = '#7cc160') => `<g transform="translate(${x} ${y}) scale(${k})"><g class="cv-sway"><rect x="-5" y="-14" width="10" height="26" rx="3" fill="#a06a3c"/><circle cx="0" cy="-34" r="26" fill="${c}" stroke="#4f8a3e" stroke-width="2.5"/><circle cx="-14" cy="-22" r="16" fill="${c}" stroke="#4f8a3e" stroke-width="2.5"/><circle cx="15" cy="-22" r="16" fill="${c}" stroke="#4f8a3e" stroke-width="2.5"/><circle cx="-6" cy="-42" r="8" fill="#fff" opacity=".22"/></g></g>`;
  const pine = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-4" y="-6" width="8" height="14" fill="#8a5a32"/><path d="M0 -70 L22 -30 H12 L28 -6 H-28 L-12 -30 H-22 Z" fill="#5fa86a" stroke="#3d7a4c" stroke-width="2.5" stroke-linejoin="round"/></g>`;
  const cloud = (x, y, k, cls) => `<g class="cv-cl ${cls}"><g transform="translate(${x} ${y}) scale(${k})" fill="#fff"><ellipse cx="0" cy="0" rx="70" ry="26"/><circle cx="-28" cy="-14" r="28"/><circle cx="12" cy="-26" r="36"/><circle cx="44" cy="-8" r="24"/><ellipse cx="0" cy="8" rx="66" ry="14" fill="#e3f1f7"/></g></g>`;
  return `<svg class="cv-title-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="cvtSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86cdea"/><stop offset=".5" stop-color="#c9ecf3"/><stop offset=".78" stop-color="#fff2d2"/></linearGradient>
<radialGradient id="cvtSun"><stop offset="0" stop-color="#fff8d0"/><stop offset=".3" stop-color="#ffe9a0" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>
<linearGradient id="cvtH0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7d4cf"/><stop offset="1" stop-color="#c4e4d6"/></linearGradient>
<linearGradient id="cvtH1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe29c"/><stop offset="1" stop-color="#9ccf7d"/></linearGradient>
<linearGradient id="cvtH2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd57a"/><stop offset="1" stop-color="#7cbf5f"/></linearGradient>
<linearGradient id="cvtH3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86c866"/><stop offset="1" stop-color="#62a74c"/></linearGradient>
</defs>
<rect width="1600" height="900" fill="url(#cvtSky)"/>
<circle cx="1230" cy="210" r="250" fill="url(#cvtSun)"/>
<circle cx="1230" cy="210" r="62" fill="#ffeaa6"/>
${cloud(200, 170, 1.2, 'a')}${cloud(900, 110, .8, 'b')}${cloud(1400, 300, .65, 'c')}${cloud(560, 280, .55, 'a')}
<g class="cv-birds"><g transform="translate(300 220)" fill="none" stroke="#56707e" stroke-width="3" stroke-linecap="round"><path d="M0 0q8 -8 16 0q8 -8 16 0"/><path d="M40 -26q6 -6 12 0q6 -6 12 0"/><path d="M22 -50q5 -5 10 0q5 -5 10 0"/></g></g>
<path d="M0 520 C 160 450 300 470 450 430 S 720 360 880 410 S 1180 470 1330 420 S 1520 400 1600 430 V900 H0Z" fill="url(#cvtH0)"/>
<path d="M0 590 C 200 520 420 560 640 520 S 1000 470 1240 540 S 1480 560 1600 520 V900 H0Z" fill="url(#cvtH1)"/>
${pine(130, 560, .9)}${pine(180, 575, .7)}${pine(1440, 548, .85)}${pine(1490, 560, .65)}
${house(1010, 520, '#e8735a', '#fff3dc', .9)}${house(1110, 535, '#5fb3c4', '#fff8ea', .75)}${house(560, 535, '#f2b84a', '#fff3dc', .8)}
<path d="M0 690 C 260 610 520 660 760 640 S 1180 600 1600 660 V900 H0Z" fill="url(#cvtH2)"/>
<path d="M760 900 C 700 840 860 790 800 735 S 740 670 790 648" stroke="#f3e0b0" stroke-width="54" fill="none" stroke-linecap="round"/>
<path d="M760 900 C 700 840 860 790 800 735 S 740 670 790 648" stroke="#e8cf96" stroke-width="54" fill="none" stroke-linecap="round" stroke-dasharray="2 22" opacity=".6"/>
${tree(330, 680, 1.1)}${tree(420, 700, .8, '#8fcf6a')}${tree(1230, 670, 1.2, '#8fcf6a')}${tree(1330, 690, .9)}
${tufts.join('')}
<path d="M0 800 C 300 740 600 790 900 770 S 1400 740 1600 780 V900 H0Z" fill="url(#cvtH3)"/>
${flowers.join('')}
${tree(80, 880, 2.1, '#79bd5a')}${tree(1540, 890, 1.9, '#86c466')}
</svg>`;
}
function logoSvg() {
  return `<svg class="cv-logo" viewBox="0 0 640 330" aria-label="啾啾谷">
<defs><linearGradient id="cvlFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf0"/><stop offset=".55" stop-color="#fff0c4"/><stop offset="1" stop-color="#ffd07a"/></linearGradient>
<linearGradient id="cvlRib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f79a76"/><stop offset="1" stop-color="#e2694a"/></linearGradient></defs>
<g transform="translate(76 210) rotate(-28)" fill="#9fcf7f" stroke="#5f9548" stroke-width="3"><path d="M0 0c-26-4-38-24-34-42 22 0 38 18 34 42z"/><path d="M8 -10c-6-26 6-44 24-46 6 20-4 40-24 46z"/></g>
<g transform="translate(564 210) rotate(28) scale(-1 1)" fill="#9fcf7f" stroke="#5f9548" stroke-width="3"><path d="M0 0c-26-4-38-24-34-42 22 0 38 18 34 42z"/><path d="M8 -10c-6-26 6-44 24-46 6 20-4 40-24 46z"/></g>
<g class="bird"><g transform="translate(320 92)">
<ellipse cx="0" cy="44" rx="40" ry="7" fill="#7a4e28" opacity=".18"/>
<path d="M-6 -46 C -14 -66 -2 -76 4 -60 C 8 -74 22 -70 14 -50" fill="#f2785a" stroke="#b9503a" stroke-width="3.5" stroke-linejoin="round"/>
<circle cx="0" cy="0" r="46" fill="#ffd56e" stroke="#c4862e" stroke-width="4"/>
<ellipse cx="0" cy="16" rx="30" ry="24" fill="#fff4d6"/>
<path d="M-44 6 C -60 10 -58 30 -38 26" fill="#f6c050" stroke="#c4862e" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M44 6 C 60 10 58 30 38 26" fill="#f6c050" stroke="#c4862e" stroke-width="3.5" stroke-linejoin="round"/>
<ellipse cx="-16" cy="-6" rx="5.5" ry="7" fill="#3b2a20"/><ellipse cx="16" cy="-6" rx="5.5" ry="7" fill="#3b2a20"/>
<circle cx="-14" cy="-9" r="2" fill="#fff"/><circle cx="18" cy="-9" r="2" fill="#fff"/>
<ellipse cx="-28" cy="8" rx="8" ry="5" fill="#ff9aa2" opacity=".8"/><ellipse cx="28" cy="8" rx="8" ry="5" fill="#ff9aa2" opacity=".8"/>
<path d="M-8 4 L8 4 L0 14 Z" fill="#f29b38" stroke="#b9682a" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M-12 42 l-4 8M-12 42 l2 9M12 42 l-2 9M12 42 l4 8" stroke="#e08a3a" stroke-width="3.5" stroke-linecap="round"/>
<circle cx="-20" cy="-30" r="7" fill="#fff" opacity=".35"/>
</g></g>
<text x="320" y="246" text-anchor="middle" font-size="132" font-weight="900" fill="#7a4420" stroke="#7a4420" stroke-width="24" stroke-linejoin="round" paint-order="stroke" transform="translate(0 8)" letter-spacing="8">啾啾谷</text>
<text x="320" y="246" text-anchor="middle" font-size="132" font-weight="900" fill="url(#cvlFill)" stroke="#7a4420" stroke-width="13" stroke-linejoin="round" paint-order="stroke" letter-spacing="8">啾啾谷</text>
<g transform="translate(320 290)">
<path d="M-168 -14 h40 v30 h-40 l12 -15 z" fill="#c4553a"/><path d="M168 -14 h-40 v30 h40 l-12 -15 z" fill="#c4553a"/>
<path d="M-140 -20 H140 V14 H-140 Z" fill="url(#cvlRib)" stroke="#b9503a" stroke-width="3" stroke-linejoin="round"/>
<path d="M-140 -15 H140" stroke="#fff" stroke-width="2" opacity=".35"/>
<text x="0" y="5" text-anchor="middle" font-size="19" font-weight="900" fill="#fffaf0" letter-spacing="9" style="font-family:var(--cv-font)">CHIRP VALLEY</text>
</g>
</svg>`;
}

export default function install(game) {
  const sfx = (n) => { try { game.audio?.sfx?.(n); } catch (e) { /* ignore */ } };
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const h = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const svgIco = (name, cls) => { const s = h('span', 'cv-ico' + (cls ? ' ' + cls : '')); s.innerHTML = ICON[name] || ''; return s; };
  const btn = (label, cls, onClick) => {
    const b = h('button', 'cv-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  };
  const fmt = (n) => { n = Math.floor(Number(n) || 0); try { return n.toLocaleString('zh-CN'); } catch (e) { return String(n); } };
  const isTyping = (t) => !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const blurActive = () => { try { const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); } catch (e) { /* ignore */ } };
  const catOf = (def) => (def && CATS.some((c) => c[0] === def.cat) ? def.cat : 'misc');
  const catInfo = (cat) => CATS.find((c) => c[0] === cat) || CATS[CATS.length - 1];
  const sceneName = (id) => game.scenes?.[id]?.name || id || '啾啾谷';
  function rarityOf(def) {
    if (!def) return 1;
    const r = def.rarity;
    if (typeof r === 'number' && isFinite(r)) return Math.max(1, Math.min(4, Math.round(r)));
    if (typeof r === 'string') {
      const m = { common: 1, 普通: 1, uncommon: 2, 优良: 2, rare: 3, 稀有: 3, epic: 4, legend: 4, legendary: 4, 珍贵: 4, 传说: 4 };
      if (m[r]) return m[r];
    }
    const v = Math.max(Number(def.sell) || 0, (Number(def.buy) || 0) / 2);
    return v >= 180 ? 4 : v >= 70 ? 3 : v >= 25 ? 2 : 1;
  }

  let root = null;
  let blockUntil = 0;
  let ready = false;      // ui system init has run
  let started = false;    // the player pressed 开始游戏
  let titleUp = false;
  const block = (ms = 160) => { blockUntil = Math.max(blockUntil, now() + ms); };
  const uiState = () => { try { return game.mod?.('ui', { welcomed: false, visited: {}, trk: null }) || {}; } catch (e) { return {}; } };

  // ======================================================================
  // DOM bootstrap
  // ======================================================================
  function addStyle(cssText) {
    if (typeof document === 'undefined') return null;
    const s = document.createElement('style');
    s.textContent = String(cssText || '');
    (document.head || document.documentElement).appendChild(s);
    return s;
  }

  let toastBox = null, fxLayer = null, rewardBox = null;
  function ensureDom() {
    if (root) return true;
    if (typeof document === 'undefined' || !document.body) return false;
    const st = addStyle(CSS);
    if (st) st.id = 'cv-ui-style';
    root = document.getElementById('ui-root');
    if (!root) { root = h('div'); root.id = 'ui-root'; document.body.appendChild(root); }
    root.classList.add('cv-root');
    buildHud();
    fxLayer = h('div', 'cv-fx');
    rewardBox = h('div', 'cv-rewards');
    fxLayer.appendChild(rewardBox);
    toastBox = h('div', 'cv-toasts');
    root.append(fxLayer, toastBox);
    // keep UI clicks / typing away from the world input handlers (which listen on canvas/window/document)
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu']) {
      root.addEventListener(ev, (e) => { e.stopPropagation(); }, ev === 'touchstart' || ev === 'wheel' ? { passive: true } : false);
    }
    for (const ev of ['keydown', 'keyup', 'keypress']) {
      root.addEventListener(ev, (e) => { if (isTyping(e.target)) e.stopPropagation(); });
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    return true;
  }
  let resizeT = 0;
  function onResize() {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { const p = findPanel('map'); if (p) renderPanel(p); }, 120);
  }

  // ======================================================================
  // Toasts
  // ======================================================================
  const toastQ = [];
  let shown = [];
  const TOAST_MAX = 3;

  function toast(text, opts = {}) {
    text = String(text ?? '').trim();
    if (!text) return;
    if (!ensureDom()) { console.log('[toast]', text); return; }
    if (typeof opts === 'string') opts = { icon: opts };   // tolerate toast(text, '🎉')
    opts = opts || {};
    if (lvBanner && lvBanner.live && /^升到\s*Lv/.test(text)) { lvBanner.sub.textContent = text.replace(/^升到\s*Lv\.?\s*\d+\s*啦[！!]?\s*/, '') || text; return; }
    const icon = opts.icon;
    const same = shown.find((t) => t.text === text && !t.leaving) || toastQ.find((t) => t.text === text);
    if (same) {
      same.n++;
      if (same.el) {
        same.nEl.textContent = '×' + same.n;
        same.nEl.style.display = '';
        clearTimeout(same.timer);
        same.timer = setTimeout(() => hideToast(same), same.dur);
      }
      return;
    }
    toastQ.push({ text, icon, n: 1, dur: Math.max(1400, Number(opts.duration) || 2800) });
    pumpToasts();
  }
  function pumpToasts() {
    if (titleUp) return;
    while (shown.length < TOAST_MAX && toastQ.length) {
      const t = toastQ.shift();
      if (toastQ.length > 2) t.dur = Math.max(1200, t.dur - toastQ.length * 250);
      const el = h('div', 'cv-toast' + (t.icon ? '' : ' noicon'));
      if (t.icon) el.appendChild(h('span', 'cv-toast-icon', t.icon));
      el.appendChild(h('span', 'cv-toast-text', t.text));
      t.nEl = h('span', 'cv-toast-n', '×' + t.n);
      if (t.n < 2) t.nEl.style.display = 'none';
      el.appendChild(t.nEl);
      t.el = el;
      toastBox.appendChild(el);
      shown.push(t);
      t.timer = setTimeout(() => hideToast(t), t.dur);
    }
  }
  function hideToast(t) {
    if (t.leaving) return;
    t.leaving = true;
    t.el.classList.add('out');
    setTimeout(() => {
      t.el.remove();
      shown = shown.filter((x) => x !== t);
      pumpToasts();
    }, 260);
  }

  // ======================================================================
  // Portraits (speaker bust drawn by game.art, emoji fallback)
  // ======================================================================
  function lookForSpeaker(sp) {
    if (!sp) return null;
    const s = String(sp).trim();
    const first = s.split(/[\s·・（(：:|]/)[0];
    const pn = (game.state?.player?.name || '').trim();
    if ((pn && (s === pn || first === pn)) || s === '你' || s === '我') return game.state?.player?.look || null;
    try {
      for (const n of game.npcs?.list?.() || []) {
        if (n && n.name && n.name === first) { const d = game.npcs.get?.(n.id); if (d && d.look) return d.look; }
      }
    } catch (e) { /* ignore */ }
    try {
      for (const n of game.social?.neighbours || []) if (n && n.name === first && n.look) return n.look;
    } catch (e) { /* ignore */ }
    return null;
  }
  function canDrawLook() { return !!(game.art && (typeof game.art.drawPortrait === 'function' || typeof game.art.drawChirp === 'function')); }
  // draws a bust of `look` filling a w×h canvas (css px); returns false if nothing could be drawn
  function drawBust(cv, look, w, hgt, opts = {}) {
    const ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return false;
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const W = Math.round(w * dpr), H = Math.round(hgt * dpr);
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, hgt);
    const art = game.art || {};
    if (typeof art.drawPortrait === 'function') {
      // art.drawPortrait(ctx, x, y, size, look, {emotion, talking, bg, t}) draws a bust filling the square x,y,size
      const size = opts.size || Math.min(w, hgt);
      const x = (w - size) / 2, y = opts.top != null ? opts.top : hgt - size;
      try {
        ctx.save();
        art.drawPortrait(ctx, x, y, size, look || {}, { bg: false, emotion: opts.emotion, talking: !!opts.talking, t: game.time || 0 });
        ctx.restore();
        return true;
      } catch (e) { try { ctx.restore(); } catch (_) { /* ignore */ } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, hgt); }
    }
    if (typeof art.drawChirp === 'function') {
      const k = opts.scale || hgt / 38;
      try {
        ctx.save();
        art.drawChirp(ctx, w / 2, hgt * (opts.feet || 1.16), look || {}, { dir: 'down', scale: k, moving: false, shadow: false });
        ctx.restore();
        return true;
      } catch (e) { try { ctx.restore(); } catch (_) { /* ignore */ } }
    }
    return false;
  }

  // ======================================================================
  // Dialog (speaker plate, portrait, typewriter, multi-line, choices)
  // ======================================================================
  let dlg = null;
  const dlgQ = [];

  function dialog(opts) {
    if (typeof opts === 'string') opts = { text: opts };
    opts = opts || {};
    return new Promise((resolve) => {
      if (!ensureDom()) { resolve(undefined); return; }
      dlgQ.push({ opts, resolve });
      if (!dlg) setTimeout(nextDialog, 0);
    });
  }

  function nextDialog() {
    if (dlg || !dlgQ.length || titleUp) return;
    const { opts, resolve } = dlgQ.shift();
    let lines = Array.isArray(opts.lines) && opts.lines.length ? opts.lines.slice() : [opts.text ?? ''];
    lines = lines.map((l) => (l && typeof l === 'object' ? l : { text: String(l ?? '') }));
    const choices = Array.isArray(opts.choices) ? opts.choices.filter(Boolean).map((c) => (typeof c === 'object' ? c : { label: String(c), value: c })) : [];

    const layer = h('div', 'cv-dlg-layer');
    const box = h('div', 'cv-dlg');
    const nameEl = h('div', 'cv-dlg-name');
    const nameB = h('b');
    const nameS = h('small');
    nameEl.append(nameB, nameS);
    const portEl = h('div', 'cv-dlg-port');
    const embEl = h('div', 'cv-dlg-emb');
    const main = h('div', 'cv-dlg-main');
    const textEl = h('div', 'cv-dlg-text');
    const textNode = document.createTextNode('');
    textEl.appendChild(textNode);
    const choiceBox = h('div', 'cv-dlg-choices');
    const nextEl = h('div', 'cv-dlg-next');
    main.append(textEl, choiceBox);
    box.append(portEl, embEl, nameEl, main, nextEl);
    layer.appendChild(box);
    blurActive();
    root.appendChild(layer);

    dlg = {
      opts, resolve, lines, choices, idx: 0, chars: [], i: 0, acc: '', typing: false, timer: 0,
      choicesShown: false, hl: 0, choiceEls: [], at: now(), layer, box, nameEl, nameB, nameS, portEl, embEl, textNode, choiceBox, nextEl,
      port: null, raf: 0,
    };
    layer.addEventListener('click', (e) => {
      if (!dlg || dlg.layer !== layer) return;
      if (now() - dlg.at < 180) return;
      if (e.target.closest && e.target.closest('.cv-dlg-choice')) return;
      advance();
    });
    sfx(opts.speaker ? 'chirp' : 'open');
    showLine();
  }

  function setSpeaker(d, speaker) {
    const s = String(speaker || '').trim();
    if (!s) { d.nameEl.classList.remove('on'); return; }
    const m = s.match(/^(.+?)\s*(?:·|（|\(|\s{2,})\s*(.+?)\)?）?$/);
    let name = s, extra = '';
    if (m && m[1].length <= 10) { name = m[1]; extra = m[2].replace(/[）)]$/, ''); }
    d.nameB.textContent = name;
    d.nameS.textContent = extra;
    d.nameS.style.display = extra ? '' : 'none';
    d.nameEl.classList.add('on');
  }

  function portOpts(d) {
    const p = d.port;
    return { scale: p.h / 37, feet: 1.17, size: Math.round(p.w * 1.06), emotion: d.emotion, talking: d.typing };
  }
  function setPortrait(d, look, emoji) {
    cancelAnimationFrame(d.raf);
    d.portEl.textContent = '';
    d.port = null;
    let mode = '';
    if (look && canDrawLook()) {
      const cv = h('canvas');
      d.portEl.appendChild(cv);
      const small = typeof window !== 'undefined' && window.matchMedia?.('(max-width:480px)').matches;
      const w = small ? 76 : 116, hh = small ? 94 : 142;
      d.port = { cv, look, w, h: hh, last: 0, emotion: d.emotion };
      if (drawBust(cv, look, w, hh, portOpts(d))) mode = 'bust';
      else { cv.remove(); d.port = null; }
    }
    if (!mode && emoji) { d.portEl.appendChild(h('span', 'emo', emoji)); mode = 'emoji'; }
    d.portEl.classList.toggle('on', !!mode);
    d.box.classList.toggle('has-port', !!mode);
    d.embEl.textContent = mode === 'bust' && emoji ? emoji : '';
    d.embEl.classList.toggle('on', mode === 'bust' && !!emoji);
    if (mode === 'bust') {
      const loop = () => {
        if (!dlg || dlg !== d || !d.port) return;
        const t = now();
        if (t - d.port.last > 80) { d.port.last = t; drawBust(d.port.cv, d.port.look, d.port.w, d.port.h, portOpts(d)); }
        d.raf = requestAnimationFrame(loop);
      };
      d.raf = requestAnimationFrame(loop);
    }
  }

  function showLine() {
    const d = dlg;
    const line = d.lines[d.idx] || { text: '' };
    const speaker = line.speaker ?? d.opts.speaker;
    const portrait = line.portrait ?? d.opts.portrait;
    const look = line.look ?? d.opts.look ?? lookForSpeaker(speaker);
    d.emotion = line.emotion ?? d.opts.emotion;
    setSpeaker(d, speaker);
    const key = (speaker || '') + '|' + (portrait || '') + '|' + (look ? JSON.stringify(look) : '');
    if (key !== d.portKey) { d.portKey = key; setPortrait(d, look, portrait); }
    d.chars = Array.from(String(line.text ?? ''));
    d.i = 0;
    d.acc = '';
    d.textNode.data = '';
    d.nextEl.classList.remove('on');
    d.typing = true;
    clearTimeout(d.timer);
    typeStep();
  }

  function typeStep() {
    const d = dlg;
    if (!d || !d.typing) return;
    if (d.i >= d.chars.length) { doneTyping(); return; }
    const ch = d.chars[d.i++];
    d.acc += ch;
    d.textNode.data = d.acc;
    let delay = 28;
    if ('。！？!?…~～'.includes(ch)) delay = 170;
    else if ('，、,；;：:'.includes(ch)) delay = 85;
    d.timer = setTimeout(typeStep, delay);
  }

  function doneTyping() {
    const d = dlg;
    if (!d) return;
    clearTimeout(d.timer);
    d.typing = false;
    d.acc = d.chars.join('');
    d.textNode.data = d.acc;
    const last = d.idx >= d.lines.length - 1;
    if (last && d.choices.length) showChoices();
    else d.nextEl.classList.add('on');
  }

  function showChoices() {
    const d = dlg;
    if (!d || d.choicesShown) return;
    d.choicesShown = true;
    d.nextEl.classList.remove('on');
    d.choiceBox.textContent = '';
    d.choiceEls = d.choices.map((c, i) => {
      const b = h('button', 'cv-dlg-choice');
      b.type = 'button';
      b.style.animationDelay = (i * 0.05) + 's';
      if (i < 9) b.appendChild(h('b', '', String(i + 1)));
      b.appendChild(h('span', '', String(c.label ?? c.value ?? '')));
      b.addEventListener('click', (e) => { e.stopPropagation(); if (now() - d.at > 150) choose(i); });
      b.addEventListener('pointerenter', () => setHl(i));
      d.choiceBox.appendChild(b);
      return b;
    });
    setHl(0);
  }
  function setHl(i) {
    const d = dlg;
    if (!d || !d.choiceEls.length) return;
    d.hl = (i + d.choiceEls.length) % d.choiceEls.length;
    d.choiceEls.forEach((el, k) => el.classList.toggle('hl', k === d.hl));
  }
  function choose(i) {
    const d = dlg;
    if (!d || !d.choicesShown) return;
    const c = d.choices[i];
    if (!c) return;
    sfx('click');
    finishDialog(c.value !== undefined ? c.value : c.label);
  }

  function advance() {
    const d = dlg;
    if (!d) return;
    if (d.typing) { doneTyping(); return; }
    if (d.idx < d.lines.length - 1) { d.idx++; sfx('click'); showLine(); return; }
    if (d.choices.length) { if (!d.choicesShown) showChoices(); return; }
    sfx('click');
    finishDialog(undefined);
  }

  function finishDialog(value) {
    const d = dlg;
    if (!d) return;
    clearTimeout(d.timer);
    cancelAnimationFrame(d.raf);
    dlg = null;
    d.layer.remove();
    block(dlgQ.length ? 60 : 180);
    try { d.resolve(value); } catch (e) { /* ignore */ }
    if (dlgQ.length) setTimeout(nextDialog, 0);
  }

  function dialogKey(e) {
    const d = dlg;
    const k = e.key;
    if (k === 'Escape') { stop(e); finishDialog(undefined); return; }
    const isAdv = k === 'Enter' || k === ' ' || k === 'Spacebar' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'NumpadEnter';
    if (d.choicesShown) {
      if (/^[1-9]$/.test(k)) { stop(e); if (!e.repeat) choose(Number(k) - 1); return; }
      if (k === 'ArrowUp' || e.code === 'KeyW' || k === 'ArrowLeft') { stop(e); setHl(d.hl - 1); sfx('click'); return; }
      if (k === 'ArrowDown' || e.code === 'KeyS' || k === 'ArrowRight') { stop(e); setHl(d.hl + 1); sfx('click'); return; }
      if (isAdv) { stop(e); if (!e.repeat && e.timeStamp >= d.at) choose(d.hl); return; }
      return;
    }
    if (isAdv) {
      stop(e);
      if (e.repeat || e.timeStamp < d.at) return; // the key press that opened the dialog must not advance it
      advance();
    }
  }

  // ======================================================================
  // Confirm
  // ======================================================================
  let conf = null;
  const confQ = [];
  function confirm(text, opts = {}) {
    return new Promise((resolve) => {
      if (!ensureDom()) { resolve(false); return; }
      confQ.push({ text: String(text ?? ''), opts: opts || {}, resolve });
      if (!conf) nextConfirm();
    });
  }
  function nextConfirm() {
    if (conf || !confQ.length) return;
    const c = confQ.shift();
    const layer = h('div', 'cv-confirm-layer');
    const box = h('div', 'cv-confirm');
    box.appendChild(h('div', 'cv-confirm-icon', c.opts.icon || '🐤'));
    box.appendChild(h('div', 'cv-confirm-text', c.text));
    const row = h('div', 'cv-row');
    const no = btn(c.opts.no || '取消', '', () => doneConfirm(false));
    const yes = btn(c.opts.yes || '确定', c.opts.danger ? 'danger' : 'primary', () => doneConfirm(true));
    row.append(no, yes);
    box.appendChild(row);
    layer.appendChild(box);
    layer.addEventListener('click', (e) => { if (e.target === layer) doneConfirm(false); });
    blurActive();
    root.appendChild(layer);
    conf = { ...c, layer, at: now() };
    sfx('open');
  }
  function doneConfirm(v) {
    const c = conf;
    if (!c) return;
    conf = null;
    c.layer.remove();
    block();
    sfx(v ? 'click' : 'close');
    try { c.resolve(v); } catch (e) { /* ignore */ }
    if (confQ.length) setTimeout(nextConfirm, 0);
  }

  // ======================================================================
  // Panels (stackable)
  // ======================================================================
  const panels = [];
  let panelSeq = 0;

  function findPanel(id) { return panels.find((p) => p.id === id); }

  function openPanel(opts) {
    opts = opts || {};
    if (!ensureDom()) return { body: null, close() {}, setTitle() {}, refresh() {} };
    if (menuOpen) closeMenu(true);
    const id = opts.id != null ? String(opts.id) : 'panel' + (++panelSeq);
    const existing = findPanel(id);
    if (existing) {
      existing.opts = opts;
      applyPanelOpts(existing);
      const i = panels.indexOf(existing);
      panels.splice(i, 1);
      panels.push(existing);
      root.appendChild(existing.layer);
      updateStack();
      renderPanel(existing);
      return existing.handle;
    }
    const layer = h('div', 'cv-layer');
    const panel = h('div', 'cv-panel');
    panel.setAttribute('role', 'dialog');
    const head = h('div', 'cv-panel-head');
    const titleWrap = h('div', 'cv-panel-title');
    const titleEl = h('span');
    titleWrap.appendChild(titleEl);
    const closeBtn = h('button', 'cv-panel-close');
    closeBtn.innerHTML = ICON.close;
    closeBtn.type = 'button';
    closeBtn.title = '关闭';
    closeBtn.setAttribute('aria-label', '关闭');
    head.append(titleWrap, closeBtn);
    const body = h('div', 'cv-panel-body');
    const ornL = svgIco('sprig', 'cv-panel-orn l');
    const ornR = svgIco('sprig', 'cv-panel-orn r');
    panel.append(ornL, ornR, head, body);
    layer.appendChild(panel);

    const p = { id, opts, layer, panel, titleEl, titleWrap, body, closed: false };
    p.handle = {
      id, body, el: panel,
      close: () => closePanel(id),
      setTitle: (t) => { titleEl.textContent = String(t ?? ''); titleWrap.style.display = t ? '' : 'none'; },
      refresh: () => { if (!p.closed) renderPanel(p); },
      isOpen: () => !p.closed,
    };
    closeBtn.addEventListener('click', () => closePanel(id));
    let downOnBackdrop = false;
    layer.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === layer; });
    layer.addEventListener('click', (e) => {
      if (e.target === layer && downOnBackdrop && panels[panels.length - 1] === p) closePanel(id);
      downOnBackdrop = false;
    });
    applyPanelOpts(p);
    panels.push(p);
    blurActive();
    root.appendChild(layer);
    updateStack();
    sfx('open');
    renderPanel(p);
    return p.handle;
  }

  function applyPanelOpts(p) {
    const w = p.opts.width;
    if (w != null) p.panel.style.setProperty('--cv-w', typeof w === 'number' ? w + 'px' : String(w));
    else p.panel.style.removeProperty('--cv-w');
    p.handle.setTitle(p.opts.title);
  }

  function renderPanel(p) {
    const st = p.body.scrollTop;
    p.body.textContent = '';
    try {
      p.opts.render?.(p.body, p.handle);
    } catch (err) {
      console.error('[ui] panel render failed:', p.id, err);
      p.body.textContent = '';
      p.body.appendChild(h('div', 'cv-empty', '这里出了点小问题，稍后再来看看吧。'));
    }
    if (st) p.body.scrollTop = st;
  }

  function updateStack() {
    panels.forEach((p, i) => {
      p.layer.style.zIndex = String(100 + i);
      p.layer.classList.toggle('top', i === panels.length - 1);
    });
  }

  function closePanel(id) {
    const p = id == null ? panels[panels.length - 1] : findPanel(String(id));
    if (!p || p.closed) return;
    p.closed = true;
    panels.splice(panels.indexOf(p), 1);
    updateStack();
    p.layer.classList.add('closing');
    setTimeout(() => p.layer.remove(), 180);
    block();
    sfx('close');
    try { p.opts.onClose?.(p.handle); } catch (err) { console.error('[ui] onClose failed:', p.id, err); }
  }

  function isOpen(id) { return !!findPanel(String(id)); }

  // ======================================================================
  // Keyboard routing (capture phase, so the world never sees keys the UI consumed)
  // ======================================================================
  function onKey(e) {
    const typing = isTyping(e.target);
    if (titleUp) {
      const k = e.key;
      if (k === 'Enter' || k === ' ' || e.code === 'Space' || e.code === 'KeyE' || e.code === 'NumpadEnter') { stop(e); if (!e.repeat) startGame(); }
      return;
    }
    if (conf) {
      if (e.key === 'Escape') { stop(e); doneConfirm(false); }
      else if ((e.key === 'Enter' || e.code === 'NumpadEnter') && !typing) { stop(e); if (!e.repeat && e.timeStamp >= conf.at) doneConfirm(true); }
      return;
    }
    if (dlg) { if (!typing) dialogKey(e); return; }
    const plain = !typing && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (menuOpen) {
      if (e.key === 'Escape' || (plain && (e.key === 'Tab' || e.code === 'KeyM'))) { stop(e); if (!e.repeat) closeMenu(); return; }
      if (plain && e.code === 'KeyB' && !e.repeat) { stop(e); closeMenu(true); openBackpack(); return; }
      return;
    }
    if (e.key === 'Escape' && panels.length) { stop(e); closePanel(); return; }
    if (plain && e.code === 'KeyB' && !e.repeat) {
      const top = panels[panels.length - 1];
      if (top && top.id === 'backpack') { stop(e); closePanel('backpack'); }
      else if (!panels.length && now() >= blockUntil) { stop(e); openBackpack(); }
      return;
    }
    if (plain && (e.key === 'Tab' || e.code === 'KeyM') && !e.shiftKey && !panels.length) {
      stop(e);
      if (!e.repeat && now() >= blockUntil) openMenu();
    }
  }

  function isBlocking() {
    return titleUp || !!dlg || !!conf || panels.length > 0 || menuOpen || now() < blockUntil;
  }
  const modalOpen = () => titleUp || !!dlg || !!conf || panels.length > 0 || now() < blockUntil;

  // ======================================================================
  // HUD
  // ======================================================================
  const hudButtons = new Map(); // id -> rec
  const pendingBadges = new Map();
  let hudTop, hudBar, pcard, avaCv, lvEl, lvNum, nameEl, xpFill, xpText, coinPill, coinNum, phaseEl, clockEl, weatherEl, sceneEl, scenePill;
  let trk, trkHead, trkBody;
  let menuVeil, menuEl, menuBody, menuBtnRec = null;
  const menuSecs = {};
  let menuOpen = false;
  let gotTick = false;

  function buildHud() {
    hudTop = h('div', 'cv-hud-top');
    const left = h('div', 'cv-hud-col');
    pcard = h('div', 'cv-pill cv-hud-player');
    const ava = h('div', 'cv-hud-ava');
    avaCv = h('canvas');
    ava.appendChild(avaCv);
    lvEl = h('div', 'cv-hud-lv');
    lvEl.appendChild(h('small', '', 'Lv'));
    lvNum = h('b', '', '1');
    lvEl.appendChild(lvNum);
    ava.appendChild(lvEl);
    const pinfo = h('div', 'cv-hud-pinfo');
    nameEl = h('div', 'cv-hud-name', '小啾啾');
    const xpBar = h('div', 'cv-bar cv-hud-xp');
    xpFill = h('i');
    xpBar.appendChild(xpFill);
    xpText = h('div', 'cv-hud-xpt', '');
    pinfo.append(nameEl, xpBar, xpText);
    pcard.append(ava, pinfo);
    coinPill = h('div', 'cv-pill cv-hud-coins');
    coinPill.title = '松果';
    coinPill.appendChild(svgIco('acorn'));
    coinNum = h('b', '', '0');
    coinPill.appendChild(coinNum);
    buildTracker();
    left.append(pcard, coinPill, trk);

    const right = h('div', 'cv-hud-col right');
    const row = h('div', 'cv-hud-rowr');
    const clockPill = h('div', 'cv-pill cv-hud-clock');
    phaseEl = svgIco('dawn');
    clockEl = h('span', 't', '');
    weatherEl = svgIco('cloud');
    weatherEl.style.display = 'none';
    clockPill.append(phaseEl, clockEl, weatherEl);
    const setBtn = makeHudBtn({ id: 'settings', icon: '⚙️', label: '设置', onClick: openSettings }, 'small');
    row.append(clockPill, setBtn);
    scenePill = h('div', 'cv-pill cv-hud-scene');
    scenePill.appendChild(svgIco('pin'));
    sceneEl = h('span', '', '啾啾谷');
    scenePill.appendChild(sceneEl);
    right.append(row, scenePill);
    hudTop.append(left, right);

    hudBar = h('div', 'cv-hud-bar');
    buildMenu();
    root.append(hudTop, menuVeil, menuEl, hudBar);
    addHudButton({ id: 'backpack', icon: '🎒', label: '背包', onClick: openBackpack });
    addHudButton({ id: 'map', icon: '🗺️', label: '地图', onClick: openMap });
    addHudButton({ id: 'menu', icon: '🧺', label: '菜单', onClick: toggleMenu });
    addHudButton({ id: 'menu_map', icon: '🗺️', label: '地图', group: 'system', order: 1, onClick: openMap });
    addHudButton({ id: 'menu_settings', icon: '⚙️', label: '设置', group: 'system', order: 2, onClick: openSettings });
    addHudButton({ id: 'menu_help', icon: '📖', label: '指南', group: 'system', order: 3, onClick: () => showWelcome(true) });
  }

  function classify(def) {
    if (def.group && GROUP_ALIAS[def.group]) return GROUP_ALIAS[def.group];
    const s = (String(def.id) + ' ' + (def.label || '')).toLowerCase();
    if (/social|mail|friend|emote|photo|chat|neighbo|社区|信箱|邮|好友|表情|拍照|相机|聊天|邻居|留言/.test(s)) return 'social';
    if (/dex|album|book|recipe|achiev|collect|record|journal|story|_log|图鉴|手册|食谱|收藏|成就|记录|相册|日志|故事|剧情|旅人/.test(s)) return 'collect';
    if (/setting|help|guide|map|save|option|设置|帮助|指南|地图|存档|选项/.test(s)) return 'system';
    return 'life';
  }

  function makeHudBtn(def, kind) {
    const id = String(def.id);
    let el;
    const rec = { def, kind, id, ic: h('span', 'ic'), lb: h('span', 'lb'), bd: h('span', 'cv-badge'), badge: 0 };
    if (kind === 'small') {
      el = h('button', 'cv-hud-btn small');
    } else if (kind === 'primary') {
      el = h('button', 'cv-pbtn' + (id === 'menu' ? ' menu' : ''));
      const c = PRIMARY_LOOK[id];
      if (c) { el.style.setProperty('--c1', c[0]); el.style.setProperty('--c2', c[1]); el.style.setProperty('--cr', c[2]); }
    } else {
      el = h('button', 'cv-mcard');
      const g = GROUPS.find((x) => x.id === rec.group) || GROUPS[0];
      el.style.setProperty('--c1', g.c1); el.style.setProperty('--c2', g.c2); el.style.setProperty('--cr', g.cr);
    }
    el.type = 'button';
    el.dataset.id = id;
    rec.el = el;
    el.append(rec.ic, rec.lb, rec.bd);
    el.addEventListener('click', (e) => {
      if (rec.def.id === 'menu') { if (!modalOpen()) { sfx('click'); toggleMenu(); } return; }
      if (modalOpen()) return;
      const fromMenu = menuOpen;
      if (menuOpen) closeMenu(true);
      sfx('click');
      if (kind === 'primary' && !fromMenu) bump(el);
      try { rec.def.onClick?.(game, e); } catch (err) { console.error('[ui] HUD button failed:', rec.def.id, err); }
    });
    hudButtons.set(id, rec);
    updateHudBtn(rec);
    if (pendingBadges.has(id)) { applyBadge(rec, pendingBadges.get(id)); pendingBadges.delete(id); }
    return el;
  }
  function updateHudBtn(rec) {
    const d = rec.def;
    const svg = PRIMARY_SVG[rec.id];
    if (svg && (rec.kind !== 'drawer' || rec.id.startsWith('menu_'))) rec.ic.innerHTML = ICON[svg];
    else rec.ic.textContent = d.icon || '❔';
    rec.lb.textContent = d.label || '';
    rec.el.title = d.label || '';
    rec.el.setAttribute('aria-label', d.label || rec.id);
    rec.el.style.order = String(rec.kind === 'primary' ? (PRIMARY[rec.id] ?? 15) : (Number(d.order) || 0));
  }

  function addHudButton(def) {
    if (!def || def.id == null) return null;
    if (!ensureDom()) return null;
    const id = String(def.id);
    const rec = hudButtons.get(id);
    if (rec) { rec.def = { ...rec.def, ...def }; updateHudBtn(rec); return rec.el; }
    const nPrim = [...hudButtons.values()].filter((r) => r.kind === 'primary').length;
    const primary = PRIMARY[id] != null || (def.primary === true && nPrim < 5);
    let el;
    if (primary) {
      el = makeHudBtn({ ...def }, 'primary');
      hudBar.appendChild(el);
      if (id === 'menu') menuBtnRec = hudButtons.get(id);
    } else {
      const group = classify(def);
      const recTmp = { group };
      el = makeHudBtnDrawer({ ...def }, recTmp.group);
    }
    return el;
  }
  function makeHudBtnDrawer(def, group) {
    const g = GROUPS.find((x) => x.id === group) || GROUPS[0];
    const el = makeHudBtn(def, 'drawer');
    const rec = hudButtons.get(String(def.id));
    rec.group = g.id;
    el.style.setProperty('--c1', g.c1); el.style.setProperty('--c2', g.c2); el.style.setProperty('--cr', g.cr);
    menuSecs[g.id].grid.appendChild(el);
    syncMenuSections();
    return el;
  }
  function removeHudButton(id) {
    const rec = hudButtons.get(String(id));
    if (!rec || ['settings', 'menu', 'backpack'].includes(String(id))) return;
    rec.el.remove();
    hudButtons.delete(String(id));
    syncMenuBadge();
    syncMenuSections();
  }
  function applyBadge(rec, n) {
    const bd = rec.bd;
    if (n === true) { rec.badge = true; bd.textContent = ''; bd.className = 'cv-badge dot on'; }
    else {
      const v = Number(n) || 0;
      rec.badge = v > 0 ? v : 0;
      if (v <= 0) { bd.className = 'cv-badge'; bd.textContent = ''; }
      else {
        const txt = v > 99 ? '99+' : String(Math.floor(v));
        const wasOn = bd.classList.contains('on');
        if (!(wasOn && bd.textContent === txt)) {
          bd.textContent = txt;
          bd.className = 'cv-badge';
          void bd.offsetWidth; // restart pop animation
          bd.className = 'cv-badge on';
        }
      }
    }
    if (rec.kind === 'drawer') syncMenuBadge();
  }
  function setBadge(id, n) {
    const rec = hudButtons.get(String(id));
    if (rec) applyBadge(rec, n);
    else pendingBadges.set(String(id), n);
  }
  function syncMenuBadge() {
    if (!menuBtnRec) return;
    let sum = 0, dot = false;
    for (const r of hudButtons.values()) {
      if (r.kind !== 'drawer' || !r.badge) continue;
      if (r.el.style.display === 'none') continue;
      if (r.badge === true) dot = true; else sum += r.badge;
    }
    const bd = menuBtnRec.bd;
    if (sum > 0) {
      const txt = sum > 99 ? '99+' : String(sum);
      if (bd.textContent !== txt || !bd.classList.contains('on')) { bd.textContent = txt; bd.className = 'cv-badge'; void bd.offsetWidth; bd.className = 'cv-badge on'; }
    } else if (dot) { bd.textContent = ''; bd.className = 'cv-badge dot on'; }
    else { bd.textContent = ''; bd.className = 'cv-badge'; }
  }
  function setHudVisible(v) { if (ensureDom()) { root.classList.toggle('cv-hud-hidden', !v); if (!v && menuOpen) closeMenu(true); } }

  // ---- menu drawer ----
  function buildMenu() {
    menuVeil = h('div', 'cv-menu-veil');
    menuVeil.addEventListener('click', () => closeMenu());
    menuEl = h('div', 'cv-menu');
    menuEl.setAttribute('role', 'dialog');
    menuEl.setAttribute('aria-label', '菜单');
    const head = h('div', 'cv-menu-head');
    const tw = h('div', 'cv-panel-title');
    tw.appendChild(h('span', '', '啾啾手帐'));
    const x = h('button', 'cv-panel-close');
    x.type = 'button';
    x.innerHTML = ICON.close;
    x.setAttribute('aria-label', '关闭菜单');
    x.addEventListener('click', () => closeMenu());
    head.append(tw, x);
    menuBody = h('div', 'cv-menu-body');
    for (const g of GROUPS) {
      const sec = h('section', 'cv-menu-sec');
      const sh = h('div', 'cv-menu-sech');
      const dot = h('i');
      dot.style.setProperty('--c1', g.c1); dot.style.setProperty('--c2', g.c2); dot.style.setProperty('--cr', g.cr);
      sh.append(dot, h('b', '', g.name), h('small', '', g.hint));
      const grid = h('div', 'cv-menu-grid');
      sec.append(sh, grid);
      menuBody.appendChild(sec);
      menuSecs[g.id] = { sec, grid };
    }
    const foot = h('div', 'cv-menu-foot');
    foot.innerHTML = '<kbd>Tab</kbd>/<kbd>M</kbd> 菜单 · <kbd>B</kbd> 背包 · <kbd>Esc</kbd> 关闭';
    const ornL = svgIco('sprig', 'cv-panel-orn l');
    const ornR = svgIco('sprig', 'cv-panel-orn r');
    menuEl.append(ornL, ornR, head, menuBody, foot);
  }
  function syncMenuSections() {
    const help = hudButtons.get('menu_help');
    if (help) help.el.style.display = hudButtons.has('guide') ? 'none' : '';
    for (const g of GROUPS) {
      const s = menuSecs[g.id];
      if (!s) continue;
      const any = [...s.grid.children].some((c) => c.style.display !== 'none');
      s.sec.style.display = any ? '' : 'none';
    }
  }
  function openMenu() {
    if (!ensureDom() || menuOpen || modalOpen()) return;
    syncMenuSections();
    syncMenuBadge();
    menuOpen = true;
    menuVeil.classList.add('on');
    menuEl.classList.add('on');
    menuBtnRec?.el.classList.add('on');
    blurActive();
    sfx('open');
  }
  function closeMenu(silent) {
    if (!menuOpen) return;
    menuOpen = false;
    menuVeil.classList.remove('on');
    menuEl.classList.remove('on');
    menuBtnRec?.el.classList.remove('on');
    block(120);
    if (!silent) sfx('close');
  }
  function toggleMenu() { if (menuOpen) closeMenu(); else openMenu(); }

  // ---- quest tracker ----
  let trkSig = '';
  let trkProgSig = '';
  function buildTracker() {
    trk = h('div', 'cv-trk');
    trkHead = h('button', 'cv-trk-head');
    trkHead.type = 'button';
    trkBody = h('button', 'cv-trk-body');
    trkBody.type = 'button';
    trkBody.title = '打开任务簿';
    trk.append(trkHead, trkBody);
    trk.style.display = 'none';
    trkHead.addEventListener('click', () => {
      if (modalOpen()) return;
      const st = uiState();
      st.trk = trkCollapsed() ? 'open' : 'closed';
      sfx('click');
      renderTracker(true);
    });
    trkBody.addEventListener('click', () => {
      if (modalOpen()) return;
      if (menuOpen) closeMenu(true);
      sfx('click');
      try {
        if (typeof game.quests?.openLog === 'function') game.quests.openLog();
        else hudButtons.get('hall_quests')?.def.onClick?.(game);
      } catch (err) { console.error('[ui] quest log failed', err); }
    });
  }
  function trkCollapsed() {
    const st = uiState().trk;
    if (st === 'open') return false;
    if (st === 'closed') return true;
    return typeof window !== 'undefined' && window.innerWidth < 420;
  }
  function questList() {
    try { const a = game.quests?.active?.(); return Array.isArray(a) ? a.filter(Boolean) : []; } catch (e) { return []; }
  }
  function pickQuest(list) {
    const score = (q) => (q.chain === 'main' || q.chain === 'story' ? 0 : 2) + (q.ready ? 0 : 1) + (q.chain === 'story' ? 0.5 : 0);
    return list.slice().sort((a, b) => score(a) - score(b))[0] || null;
  }
  function giverInfo(q) {
    let name = '', where = '';
    try {
      const n = game.npcs?.get?.(q.giver);
      if (n) name = n.name || '';
      const l = (game.npcs?.list?.() || []).find((x) => x && x.id === q.giver);
      if (l && l.scene) where = sceneName(l.scene);
    } catch (e) { /* ignore */ }
    if (!name && q.giverName) name = q.giverName;
    return { name, where };
  }
  function renderTracker(force) {
    if (!trk) return;
    if (!game.quests || typeof game.quests.active !== 'function') { trk.style.display = 'none'; return; }
    const list = questList();
    const prog = list.map((q) => q.id + ':' + (q.ready ? 1 : 0) + ':' + (q.progress || []).map((g) => g && g.have).join(',')).join('|');
    const collapsed = trkCollapsed();
    const sig = prog + '#' + collapsed;
    if (!force && sig === trkSig) return;
    const grew = !!trkProgSig && prog !== trkProgSig && started;
    trkSig = sig;
    trkProgSig = prog;
    trk.style.display = '';
    trk.classList.toggle('collapsed', collapsed);
    const q = pickQuest(list);
    const goals = (q && Array.isArray(q.progress) ? q.progress : []).filter(Boolean);
    const done = goals.filter((g) => g.have >= g.count).length;

    trkHead.textContent = '';
    trkHead.appendChild(svgIco('scroll'));
    const ht = h('span', 't', collapsed && q ? (q.title || '任务') : '任务指引');
    trkHead.appendChild(ht);
    let n = '';
    if (collapsed && q) n = q.ready ? '可交付' : `${done}/${goals.length || 1}`;
    else if (list.length) n = `${list.length} 个进行中`;
    trkHead.appendChild(h('span', 'n', n));
    trkHead.appendChild(svgIco('chev', 'chev'));
    trkHead.title = collapsed ? '展开任务指引' : '收起任务指引';

    trkBody.textContent = '';
    if (!q) {
      trkBody.appendChild(h('div', 'cv-trk-goal', '暂时没有进行中的任务。'));
      trkBody.appendChild(h('div', 'cv-trk-more', '找头顶有「!」的居民聊聊吧～'));
    } else {
      const tt = h('div', 'cv-trk-title');
      const tag = q.chain === 'main' ? ['', '主线'] : q.chain === 'story' ? [' story', '故事'] : [' side', '支线'];
      tt.appendChild(h('span', 'cv-trk-tag' + tag[0], tag[1]));
      tt.appendChild(h('span', '', q.title || '任务'));
      trkBody.appendChild(tt);
      goals.slice(0, 3).forEach((g) => {
        const ok = g.have >= g.count;
        const row = h('div', 'cv-trk-goal' + (ok ? ' ok' : ''));
        row.append(h('span', 'ck'), h('span', 'lb', g.label || '目标'), h('span', 'n', `${Math.min(g.have, g.count)}/${g.count}`));
        trkBody.appendChild(row);
        if (!ok && g.count > 1) {
          const bar = h('div', 'cv-bar');
          const fill = h('i');
          fill.style.width = Math.max(4, Math.min(100, (g.have / g.count) * 100)).toFixed(0) + '%';
          bar.appendChild(fill);
          trkBody.appendChild(bar);
        }
      });
      if (q.ready) {
        const gi = giverInfo(q);
        trkBody.appendChild(h('div', 'cv-trk-ready', gi.name ? `目标达成！去${gi.where ? gi.where + '找' : '找'}${gi.name}交任务吧` : '目标达成！快去交任务吧'));
      }
      if (list.length > 1) trkBody.appendChild(h('div', 'cv-trk-more', `还有 ${list.length - 1} 个任务 · 点这里打开任务簿`));
    }
    if (grew) { trk.classList.remove('pulse'); void trk.offsetWidth; trk.classList.add('pulse'); }
  }

  // ---- HUD data ----
  const cache = { coins: null, lv: null, xp: null, need: null, name: null };

  function xpNeed(lv) {
    for (const f of ['xpNeed', 'xpForLevel', 'xpToNext', 'xpToLevel', 'levelXp', 'nextLevelXp']) {
      if (typeof game[f] === 'function') {
        try { const v = Number(game[f](lv)); if (v > 0) return v; } catch (e) { /* ignore */ }
      }
    }
    return Math.max(1, lv * 100);
  }
  function xpInfo() {
    const s = game.state || {};
    const lv = Math.max(1, Number(s.level) || 1);
    const xp = Math.max(0, Number(s.xp) || 0);
    const need = xpNeed(lv);
    return { lv, xp, need };
  }
  function getCoins() {
    try { const v = game.coins?.get?.(); if (v != null) return v; } catch (e) { /* ignore */ }
    return game.state?.coins || 0;
  }

  function syncHud() {
    if (!root) return;
    const c = getCoins();
    if (c !== cache.coins) { cache.coins = c; coinNum.textContent = fmt(c); }
    const { lv, xp, need } = xpInfo();
    if (lv !== cache.lv) {
      if (cache.lv != null) bump(lvEl);
      cache.lv = lv; lvNum.textContent = String(lv);
    }
    if (xp !== cache.xp || need !== cache.need) {
      cache.xp = xp; cache.need = need;
      xpFill.style.width = Math.max(0, Math.min(100, (xp / need) * 100)).toFixed(1) + '%';
      xpText.textContent = `经验 ${fmt(xp)} / ${fmt(need)}`;
      pcard.title = `等级 ${lv} · 经验 ${Math.floor(xp)}/${Math.floor(need)}`;
    }
    const nm = (game.state?.player?.name || '').trim() || '小啾啾';
    if (nm !== cache.name) { cache.name = nm; nameEl.textContent = nm; }
  }
  function drawAvatar() {
    if (!avaCv || !canDrawLook()) return;
    try { drawBust(avaCv, game.state?.player?.look || {}, 44, 44, { scale: 1.42, feet: 1.28, size: 46, top: 0 }); } catch (e) { /* ignore */ }
  }
  function bump(el) {
    if (!el) return;
    el.classList.remove('cv-bump');
    void el.offsetWidth;
    el.classList.add('cv-bump');
  }
  function coinFloat(delta) {
    if (!root || !delta) return;
    const f = h('span', 'cv-coin-float ' + (delta > 0 ? 'plus' : 'minus'), (delta > 0 ? '+' : '−') + fmt(Math.abs(delta)));
    coinPill.appendChild(f);
    bump(coinNum);
    setTimeout(() => f.remove(), 1200);
  }
  function clockFallbackText() {
    try { const t = game.clock?.text?.(); if (t) return t; } catch (e) { /* ignore */ }
    const tm = game.state?.time || { day: 1, minutes: 480 };
    const m = Math.max(0, Math.floor(tm.minutes || 0)) % 1440;
    return `第${tm.day || 1}天 ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  function phaseOf(minutes) {
    const m = (minutes || 0) % 1440;
    if (m >= 300 && m < 600) return 'morning';
    if (m >= 600 && m < 1020) return 'day';
    if (m >= 1020 && m < 1200) return 'evening';
    return 'night';
  }
  let curPhase = '';
  function setClock(d) {
    if (!root) return;
    const text = (d && d.text) || clockFallbackText();
    if (clockEl.textContent !== text) clockEl.textContent = text;
    let phase = d && d.phase;
    if (!phase) { try { phase = game.clock?.phase?.(); } catch (e) { /* ignore */ } }
    if (!phase) phase = phaseOf(d && d.minutes != null ? d.minutes : game.state?.time?.minutes);
    if (phase !== curPhase) { curPhase = phase; phaseEl.innerHTML = ICON[PHASE_SVG[phase] || 'sun']; }
  }
  function setWeather(w) {
    if (!root) return;
    const ic = WEATHER_SVG[w];
    weatherEl.innerHTML = ic ? ICON[ic] : '';
    weatherEl.style.display = ic ? '' : 'none';
  }
  let lastSceneCard = { id: null, at: 0 };
  function setScene(id) {
    if (!root) return;
    const sc = (id && game.scenes?.[id]) || game.scene;
    const name = (sc && sc.name) || id || '啾啾谷';
    if (sceneEl.textContent !== name) { sceneEl.textContent = name; bump(scenePill); }
  }

  // ======================================================================
  // FX: reward pop-ups, level-up banner, scene title card
  // ======================================================================
  const rewardPend = new Map();
  function onItemAdd(d) {
    if (!started || !d || !d.id || root.classList.contains('cv-hud-hidden') || isOpen('backpack')) return;
    const n = Math.max(1, Math.floor(Number(d.n) || 1));
    const p = rewardPend.get(d.id);
    if (p) { p.n += n; return; }
    const rec = { n };
    rewardPend.set(d.id, rec);
    setTimeout(() => { rewardPend.delete(d.id); showReward(d.id, rec.n); }, 220);
  }
  function showReward(id, n, opts = {}) {
    if (!ensureDom()) return;
    const def = (id && game.items?.get?.(id)) || null;
    const icon = opts.icon || def?.icon || '🎁';
    const name = opts.name || def?.name || String(id || '');
    const r = rarityOf(def);
    const el = h('div', 'cv-reward' + (r > 1 ? ' r' + r : ''));
    const ic = h('span', 'cv-reward-ic', icon);
    const t = h('span', 'cv-reward-t');
    t.append(h('small', '', opts.verb || '获得'), document.createTextNode(name));
    if (n > 1 || opts.showN) t.appendChild(h('em', '', '×' + fmt(n)));
    el.append(ic, t);
    rewardBox.classList.toggle('side', panels.length > 0 || !!dlg);
    while (rewardBox.children.length >= (rewardBox.classList.contains('side') ? 3 : 4)) rewardBox.firstChild.remove();
    rewardBox.appendChild(el);
    setTimeout(() => { if (el.isConnected) flyToBag(ic, icon); }, 650);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 360); }, 1700);
  }
  function flyToBag(fromEl, icon) {
    const target = [hudButtons.get('backpack'), menuBtnRec].map((r) => r && r.el).find((e) => e && e.offsetParent !== null && e.getBoundingClientRect().width > 0);
    if (!target || !fromEl || root.classList.contains('cv-hud-hidden')) return;
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect(), rr = root.getBoundingClientRect();
    if (!a.width) return;
    const fly = h('div', 'cv-fly');
    const i = h('i', '', icon);
    fly.appendChild(i);
    fly.style.left = (a.left - rr.left + a.width / 2 - 13) + 'px';
    fly.style.top = (a.top - rr.top + a.height / 2 - 13) + 'px';
    fly.style.setProperty('--dx', (b.left + b.width / 2 - (a.left + a.width / 2)) + 'px');
    i.style.setProperty('--dy', (b.top + b.height / 2 - (a.top + a.height / 2)) + 'px');
    fxLayer.appendChild(fly);
    setTimeout(() => { fly.remove(); target.classList.remove('got'); void target.offsetWidth; target.classList.add('got'); }, 760);
  }

  let lvBanner = null;
  function showLevelUp(lv) {
    if (!ensureDom()) return;
    if (lvBanner) { lvBanner.el.remove(); clearTimeout(lvBanner.timer); }
    const el = h('div', 'cv-lvup');
    el.appendChild(h('div', 'cv-lvup-rays'));
    for (let k = 0; k < 8; k++) {
      const s = svgIco('star', 'cv-lvup-star');
      const ang = (k / 8) * Math.PI * 2 + 0.3;
      const dist = 95 + (k % 3) * 25;
      s.style.setProperty('--sx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      s.style.setProperty('--sy', (Math.sin(ang) * dist * 0.8).toFixed(0) + 'px');
      s.style.animationDelay = (0.15 + (k % 4) * 0.08) + 's';
      el.appendChild(s);
    }
    const medal = h('div', 'cv-lvup-medal');
    medal.append(h('small', '', 'LEVEL'), h('b', '', String(lv)));
    const rib = h('div', 'cv-lvup-rib');
    rib.appendChild(h('span', '', '升级啦'));
    const sub = h('div', 'cv-lvup-sub', '');
    el.append(medal, rib, sub);
    fxLayer.appendChild(el);
    lvBanner = { el, sub, live: true };
    lvBanner.timer = setTimeout(() => { if (lvBanner && lvBanner.el === el) { lvBanner.live = false; lvBanner = null; } el.remove(); }, 3700);
  }

  let sceneCardEl = null;
  function showSceneCard(id) {
    if (!started || !id || !ensureDom() || root.classList.contains('cv-hud-hidden')) return;
    const t = now();
    if (lastSceneCard.id === id && t - lastSceneCard.at < 1500) return;
    lastSceneCard = { id, at: t };
    if (sceneCardEl) sceneCardEl.remove();
    const el = h('div', 'cv-scard');
    const orn = h('div', 'cv-scard-orn');
    orn.appendChild(h('i'));
    el.append(orn, h('div', 'cv-scard-name', sceneName(id)));
    const sub = game.scenes?.[id]?.subtitle || SCENE_SUB[id];
    if (sub) el.appendChild(h('div', 'cv-scard-sub', sub));
    fxLayer.appendChild(el);
    sceneCardEl = el;
    setTimeout(() => { el.remove(); if (sceneCardEl === el) sceneCardEl = null; }, 3000);
  }

  // ======================================================================
  // Backpack
  // ======================================================================
  const bp = { tab: 'all', sel: null };
  const newIds = new Set();
  let newMarks = new Set();
  let bagRefreshQueued = false;

  function invList() {
    let list = [];
    try { list = game.inv?.list?.() || []; } catch (e) { list = []; }
    if ((!list || !list.length) && game.state?.inventory) {
      list = Object.entries(game.state.inventory).map(([id, count]) => ({ id, count, def: game.items?.get?.(id) }));
    }
    return list.filter((x) => x && x.count > 0).map((x) => ({ ...x, def: x.def || game.items?.get?.(x.id) || null }));
  }

  function openBackpack() {
    newMarks = new Set(newIds);
    newIds.clear();
    setBadge('backpack', 0);
    return openPanel({
      id: 'backpack', title: '🎒 我的背包', width: 560, render: renderBackpack,
      onClose() { newMarks.clear(); },
    });
  }

  function refreshBagSoon() {
    if (bagRefreshQueued) return;
    bagRefreshQueued = true;
    setTimeout(() => {
      bagRefreshQueued = false;
      const p = findPanel('backpack');
      if (p) renderPanel(p);
    }, 0);
  }

  function renderBackpack(body, panel) {
    const list = invList();
    const order = {};
    CATS.forEach((c, i) => { order[c[0]] = i; });
    list.sort((a, b) => (order[catOf(a.def)] - order[catOf(b.def)])
      || String(a.def?.name || a.id).localeCompare(String(b.def?.name || b.id), 'zh'));
    const counts = {};
    let total = 0;
    for (const x of list) { const c = catOf(x.def); counts[c] = (counts[c] || 0) + 1; total += x.count; }
    if (bp.tab !== 'all' && !counts[bp.tab]) bp.tab = 'all';

    const head = h('div', 'cv-row cv-bp-head');
    const coins = h('span', 'cv-bp-coins');
    coins.append(svgIco('acorn'), document.createTextNode(fmt(getCoins())));
    head.append(coins, h('span', 'cv-muted', `${list.length} 种 · ${total} 件`));
    body.appendChild(head);

    if (!list.length) {
      const em = h('div', 'cv-empty');
      em.appendChild(h('b', '', '🍃'));
      em.appendChild(document.createTextNode('背包空空的。去山谷里走走，总会捡到点什么～'));
      body.appendChild(em);
      return;
    }

    const tabs = h('div', 'cv-tabs');
    const addTab = (key, label, n) => {
      const t = h('button', 'cv-tab' + (bp.tab === key ? ' active' : ''), label);
      t.type = 'button';
      t.appendChild(h('span', 'cv-tab-n', String(n)));
      t.addEventListener('click', () => { if (bp.tab !== key) { bp.tab = key; sfx('click'); panel.refresh(); } });
      tabs.appendChild(t);
    };
    addTab('all', '全部', list.length);
    for (const [c, ic, label] of CATS) if (counts[c]) addTab(c, `${ic} ${label}`, counts[c]);
    body.appendChild(tabs);

    const shownList = bp.tab === 'all' ? list : list.filter((x) => catOf(x.def) === bp.tab);
    const grid = h('div', 'cv-grid cv-bp-grid');
    for (const x of shownList) {
      const r = rarityOf(x.def);
      const cell = h('button', 'cv-item' + (r > 1 ? ' r' + r : '') + (bp.sel === x.id ? ' active' : ''));
      cell.type = 'button';
      cell.title = x.def?.name || x.id;
      cell.appendChild(h('span', 'cv-item-icon', x.def?.icon || '❔'));
      cell.appendChild(h('span', 'cv-item-name', x.def?.name || x.id));
      if (x.count > 1) cell.appendChild(h('span', 'cv-item-count', '×' + x.count));
      if (newMarks.has(x.id)) cell.appendChild(h('span', 'cv-item-new'));
      cell.addEventListener('click', () => { bp.sel = bp.sel === x.id ? null : x.id; sfx('click'); panel.refresh(); });
      grid.appendChild(cell);
    }
    body.appendChild(grid);

    const sel = list.find((x) => x.id === bp.sel);
    if (!sel) {
      if (bp.sel) bp.sel = null;
      const tip = h('p', 'cv-muted', '点一下物品，查看详细信息。');
      tip.style.textAlign = 'center';
      tip.style.margin = '14px 0 0';
      body.appendChild(tip);
      return;
    }
    const def = sel.def || {};
    const r = rarityOf(def);
    const card = h('div', 'cv-card cv-bp-detail r' + r);
    card.appendChild(h('div', 'cv-bp-big', def.icon || '❔'));
    const info = h('div', 'cv-bp-info');
    const nameRow = h('div', 'cv-row');
    nameRow.appendChild(h('span', 'cv-bp-name', def.name || sel.id));
    const ra = RARITY[r];
    const rch = h('span', 'cv-rar', ra[0]);
    rch.style.background = ra[1];
    nameRow.appendChild(rch);
    const ci = catInfo(catOf(def));
    nameRow.appendChild(h('span', 'cv-chip', `${ci[1]} ${ci[2]}`));
    info.appendChild(nameRow);
    const desc = def.desc || CAT_HINT[catOf(def)] || '';
    if (desc) info.appendChild(h('div', 'cv-bp-desc', desc));
    info.appendChild(h('div', 'cv-muted', `持有 ×${sel.count}` + (def.sell ? ` · 杂货店收购价 🌰${def.sell}` : ' · 不能出售')));
    if (typeof def.use === 'function') {
      const act = h('div', 'cv-bp-act');
      const useBtn = btn(def.useLabel || '使用', 'primary small', async () => {
        useBtn.disabled = true;
        await useItem(sel.id);
        if (useBtn.isConnected) useBtn.disabled = false;
      });
      act.appendChild(useBtn);
      info.appendChild(act);
    }
    card.appendChild(info);
    body.appendChild(card);
  }

  async function useItem(id) {
    const def = game.items?.get?.(id);
    if (!def || typeof def.use !== 'function') return false;
    const has = game.inv?.has ? game.inv.has(id) : (game.state?.inventory?.[id] || 0) > 0;
    if (!has) { toast('已经没有这个了', { icon: '🎒' }); return false; }
    let r;
    try {
      r = def.use(game);
      if (r && typeof r.then === 'function') r = await r;
    } catch (err) {
      console.error('[ui] item use failed:', id, err);
      toast('现在好像用不了它', { icon: '🤔' });
      return false;
    }
    if (r === true) game.inv?.remove?.(id, 1);
    refreshBagSoon();
    return r === true;
  }

  // ======================================================================
  // World map
  // ======================================================================
  let MW = 660, MH = 430;
  const CW = 118, CH = 54;
  let mapCache = null;
  function mapHash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0) / 4294967296; }
  function mapLayout() {
    const scenes = game.scenes || {};
    const ids = Object.keys(scenes);
    const sig = MW + 'x' + MH + '#' + ids.map((id) => id + ':' + (scenes[id].portals || []).map((p) => p.to).join(',')).join('|');
    if (mapCache && mapCache.sig === sig) return mapCache;
    const hub = ids.includes('town') ? 'town' : ids[0];
    const pos = {};
    const edges = new Map();
    const addEdge = (a, b) => { if (!a || !b || a === b || !scenes[b] || !scenes[a]) return; const k = a < b ? a + '|' + b : b + '|' + a; if (!edges.has(k)) edges.set(k, { a, b }); };
    for (const id of ids) for (const p of scenes[id].portals || []) addEdge(id, p.to);
    const rel = (sc, p) => {
      const w = (sc.w || 20) * 32, hh = (sc.h || 12) * 32;
      return { x: Math.max(-0.5, Math.min(0.5, (p.x + (p.w || 0) / 2) / w - 0.5)), y: Math.max(-0.5, Math.min(0.5, (p.y + (p.h || 0) / 2) / hh - 0.5)) };
    };
    if (hub) {
      pos[hub] = { x: MW / 2, y: MH / 2 + 4 };
      const queue = [hub];
      const seen = new Set([hub]);
      while (queue.length) {
        const a = queue.shift();
        const sa = scenes[a];
        const pa = pos[a];
        const nb = [];
        for (const p of sa.portals || []) if (scenes[p.to] && !seen.has(p.to) && !nb.some((n) => n[0] === p.to)) nb.push([p.to, rel(sa, p)]);
        for (const id of ids) {
          if (seen.has(id) || nb.some((n) => n[0] === id)) continue;
          const back = (scenes[id].portals || []).find((p) => p.to === a);
          if (back) { const r = rel(scenes[id], back); nb.push([id, { x: -r.x, y: -r.y }]); }
        }
        for (const [b, r] of nb) {
          if (seen.has(b)) continue;
          seen.add(b);
          const len = Math.hypot(r.x, r.y) || 1;
          if (a === hub) {
            let x = pa.x + r.x * MW * 0.92, y = pa.y + r.y * MH * 0.82;
            const f = MW > MH ? 1.5 : 0.8;
            const d = Math.hypot(x - pa.x, (y - pa.y) * f);
            if (d < 170) { x = pa.x + (r.x / len) * 170; y = pa.y + (r.y / len) * 170 / f; }
            pos[b] = { x, y };
          } else {
            pos[b] = { x: pa.x + (r.x / len) * 140, y: pa.y + (r.y / len) * 96 };
          }
          queue.push(b);
        }
      }
    }
    let k = 0;
    for (const id of ids) if (!pos[id]) pos[id] = { x: 90 + (k++ % 5) * 120, y: MH - 44 };
    const clamp = (p) => { p.x = Math.max(CW / 2 + 14, Math.min(MW - CW / 2 - 14, p.x)); p.y = Math.max(CH / 2 + 30, Math.min(MH - CH / 2 - 16, p.y)); };
    ids.forEach((id) => clamp(pos[id]));
    for (let it = 0; it < 120; it++) {
      let moved = false;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const A = pos[ids[i]], B = pos[ids[j]];
          const ox = CW + 10 - Math.abs(A.x - B.x), oy = CH + 14 - Math.abs(A.y - B.y);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          const aFix = ids[i] === hub, bFix = ids[j] === hub;
          const fa = aFix ? 0 : bFix ? 1 : 0.5, fb = bFix ? 0 : aFix ? 1 : 0.5;
          if (ox * 0.8 < oy) { const s = (A.x < B.x || (A.x === B.x && i < j)) ? -1 : 1; A.x += s * ox * fa; B.x -= s * ox * fb; }
          else { const s = (A.y < B.y || (A.y === B.y && i < j)) ? -1 : 1; A.y += s * oy * fa; B.y -= s * oy * fb; }
          clamp(A); clamp(B);
        }
      }
      if (!moved) break;
    }
    mapCache = { sig, pos, edges: [...edges.values()], hub, ids };
    return mapCache;
  }
  function mapSvg(L) {
    const P = L.pos;
    const parts = [];
    parts.push(`<defs><radialGradient id="cvmPaper" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#fffaea"/><stop offset=".7" stop-color="#f8ebcb"/><stop offset="1" stop-color="#ecd5a6"/></radialGradient>
<pattern id="cvmDots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#d9bf8a" opacity=".45"/></pattern></defs>`);
    parts.push(`<rect x="3" y="3" width="${MW - 6}" height="${MH - 6}" rx="20" fill="url(#cvmPaper)" stroke="#d2ab70" stroke-width="3"/>`);
    parts.push(`<rect x="3" y="3" width="${MW - 6}" height="${MH - 6}" rx="20" fill="url(#cvmDots)"/>`);
    parts.push(`<rect x="13" y="13" width="${MW - 26}" height="${MH - 26}" rx="14" fill="none" stroke="#d9b77f" stroke-width="2" stroke-dasharray="7 6"/>`);
    // terrain hints
    const near = (x, y, m) => L.ids.some((id) => Math.abs(P[id].x - x) < CW / 2 + m && Math.abs(P[id].y - y) < CH / 2 + m);
    for (const id of L.ids) {
      const p = P[id];
      const nm = String(game.scenes[id]?.name || '');
      if (id === 'beach' || /海|湾|岸/.test(nm)) {
        const right = p.x > MW / 2;
        const x0 = right ? Math.min(MW - 16, p.x + 30) : 16;
        const w = right ? MW - 16 - x0 : Math.max(0, p.x - 30 - 16);
        if (w > 10) {
          parts.push(`<path d="M${x0} ${p.y - 110} q${right ? -20 : 20} 40 0 80 q${right ? 18 : -18} 40 0 80 q${right ? -14 : 14} 36 0 70 L${right ? MW - 16 : 16} ${p.y + 130} L${right ? MW - 16 : 16} ${p.y - 110} Z" fill="#bfe3ef" opacity=".85"/>`);
          for (let i = 0; i < 4; i++) parts.push(`<path d="M${(right ? x0 + 14 : 26) + (i % 2) * 10} ${p.y - 70 + i * 40} q6 -5 12 0 q6 -5 12 0" stroke="#7fbfd6" stroke-width="2" fill="none" stroke-linecap="round"/>`);
        }
      }
      if (id === 'forest' || /林|森/.test(nm)) {
        for (let i = 0; i < 9; i++) {
          const a = mapHash(id + i) * Math.PI * 2, rr = 70 + mapHash(id + 'r' + i) * 40;
          const x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr * 0.7;
          if (x < 24 || x > MW - 24 || y < 30 || y > MH - 24 || near(x, y, 6)) continue;
          parts.push(`<path d="M${x.toFixed(0)} ${(y - 16).toFixed(0)} l9 15 h-18 z" fill="#8cc796" stroke="#4f8f62" stroke-width="1.6" stroke-linejoin="round"/><rect x="${(x - 1.5).toFixed(0)}" y="${(y - 1).toFixed(0)}" width="3" height="5" fill="#8a5a32"/>`);
        }
      }
      if (id === 'farm' || /农|田/.test(nm)) {
        for (let i = 0; i < 3; i++) {
          const x = p.x + 70 + i * 4, y = p.y - 18 + i * 13;
          if (x + 46 > MW - 20 || near(x + 20, y, 0)) continue;
          parts.push(`<rect x="${x}" y="${y}" width="44" height="9" rx="3" fill="#d9b07a" stroke="#b58a52" stroke-width="1.2"/><path d="M${x + 6} ${y + 4.5}h32" stroke="#8cc96e" stroke-width="3" stroke-dasharray="3 4" stroke-linecap="round"/>`);
        }
      }
    }
    for (let i = 0; i < 26; i++) {
      const x = 30 + mapHash('t' + i) * (MW - 60), y = 40 + mapHash('u' + i) * (MH - 70);
      if (near(x, y, 12)) continue;
      if (i % 3 === 0) parts.push(`<path d="M${(x - 12).toFixed(0)} ${y.toFixed(0)} q12 -14 24 0" stroke="#cda46a" stroke-width="2" fill="none" stroke-linecap="round"/>`);
      else parts.push(`<circle cx="${x.toFixed(0)}" cy="${(y - 6).toFixed(0)}" r="6.5" fill="#a8d68a" stroke="#6aa152" stroke-width="1.5"/><rect x="${(x - 1.3).toFixed(0)}" y="${y.toFixed(0)}" width="2.6" height="5" fill="#9a6a3c"/>`);
    }
    // trails
    for (const e of L.edges) {
      const A = P[e.a], B = P[e.b];
      if (!A || !B) continue;
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
      const bend = (mapHash(e.a + e.b) - 0.5) * 0.35 * len;
      const cx = mx - (dy / len) * bend, cy = my + (dx / len) * bend;
      const d = `M${A.x.toFixed(1)} ${A.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`;
      parts.push(`<path d="${d}" stroke="#f4e4bd" stroke-width="11" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#b98a55" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-dasharray="7 7"/>`);
    }
    // compass + cartouche
    const cx0 = MW - 52, cy0 = MH - 52;
    parts.push(`<g transform="translate(${cx0} ${cy0})"><circle r="24" fill="#fff8e6" stroke="#c99a5e" stroke-width="2"/><path d="M0 -20 L5 0 L0 20 L-5 0 Z" fill="#e8735a"/><path d="M-20 0 L0 -5 L20 0 L0 5 Z" fill="#c99a5e"/><circle r="3" fill="#fff" stroke="#8a5a32" stroke-width="1.2"/><text y="-27" text-anchor="middle" font-size="11" font-weight="800" fill="#8a5a32">北</text></g>`);
    parts.push(`<g transform="translate(26 22)"><path d="M0 0 h138 l-8 13 l8 13 h-138 l8 -13 z" fill="#e8735a"/><text x="69" y="18" text-anchor="middle" font-size="13.5" font-weight="900" fill="#fffaf0" letter-spacing="3" style="font-family:var(--cv-display)">啾啾谷 · 全图</text></g>`);
    return `<svg class="bg" viewBox="0 0 ${MW} ${MH}" aria-hidden="true">${parts.join('')}</svg>`;
  }
  function openMap() {
    return openPanel({ id: 'map', title: '🗺️ 山谷地图', width: 720, render: renderMap });
  }
  function renderMap(body, panel) {
    const availW = Math.max(240, (body.clientWidth || 696) - 36);
    if (availW < 540) { MW = 400; MH = 600; } else { MW = 660; MH = 430; }
    const L = mapLayout();
    const st = uiState();
    const visited = st.visited || (st.visited = {});
    const cur = game.scene?.id;
    if (cur) visited[cur] = 1;
    const wrap = h('div', 'cv-map-wrap');
    const map = h('div', 'cv-map');
    map.innerHTML = mapSvg(L);
    map.style.width = MW + 'px';
    map.style.height = MH + 'px';
    const k = Math.min(1.08, availW / MW);
    map.style.transform = `scale(${k.toFixed(4)})`;
    wrap.style.height = Math.round(MH * k) + 'px';
    for (const id of L.ids) {
      const p = L.pos[id];
      const here = id === cur;
      const seen = !!visited[id];
      const node = h('button', 'cv-map-node' + (here ? ' here' : seen ? ' go' : ' locked'));
      node.type = 'button';
      node.style.left = p.x.toFixed(1) + 'px';
      node.style.top = p.y.toFixed(1) + 'px';
      node.appendChild(h('span', 'ic', SCENE_ICON[id] || game.scenes[id]?.icon || '📍'));
      const tx = h('span', 'tx');
      tx.append(h('span', '', sceneName(id)), h('small', '', here ? '你在这里' : seen ? '点击前往' : '尚未到访'));
      node.appendChild(tx);
      if (here) node.appendChild(h('span', 'cv-map-flag', '我在这'));
      node.title = here ? '你现在就在这里' : seen ? `前往「${sceneName(id)}」` : '还没去过的地方，先亲自走过去看看吧';
      node.addEventListener('click', () => {
        if (here) { toast('你现在就在这里哦', { icon: '📍' }); return; }
        if (!seen) { sfx('fail'); toast(`还没去过「${sceneName(id)}」，先亲自走过去看看吧`, { icon: '🧭' }); return; }
        panel.close();
        sfx('step');
        try { game.gotoScene?.(id); } catch (err) { console.error('[ui] map travel failed', err); }
      });
      map.appendChild(node);
    }
    wrap.appendChild(map);
    body.appendChild(wrap);
    const leg = h('div', 'cv-map-legend');
    const li = (cls, text) => { const s = h('span'); s.append(h('i', cls), document.createTextNode(text)); return s; };
    const nVis = L.ids.filter((id) => visited[id]).length;
    leg.append(li('h', '当前位置'), li('', '去过的地方（点击直达）'), li('l', '尚未到访'), h('span', '', `已探索 ${nVis}/${L.ids.length}`));
    body.appendChild(leg);
  }

  // ======================================================================
  // Settings, rename
  // ======================================================================
  function readVol() {
    let v = null;
    try { v = game.audio?.getVolume?.(); } catch (e) { v = null; }
    const music = v && typeof v.music === 'number' ? v.music : 0.6;
    const sfxV = v && typeof v.sfx === 'number' ? v.sfx : 0.8;
    const scale = music > 1 || sfxV > 1 ? 100 : 1;
    return { music: music / scale, sfx: sfxV / scale, scale, ok: !!v };
  }

  function setName(v) {
    v = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 8);
    if (!v) { toast('名字不能是空的哦', { icon: '✏️' }); return false; }
    if (game.state) {
      game.state.player = game.state.player || {};
      game.state.player.name = v;
    }
    try { game.save?.(); } catch (e) { /* ignore */ }
    game.emit?.('player:rename', { name: v });
    syncHud();
    toast(`以后就叫你「${v}」啦！`, { icon: '🐤' });
    return true;
  }

  function nameRow(onDone) {
    const row = h('div', 'cv-name-row');
    const input = h('input', 'cv-input');
    input.type = 'text';
    input.maxLength = 8;
    input.placeholder = '最多 8 个字';
    input.value = game.state?.player?.name || '';
    input.autocomplete = 'off';
    const dice = btn('🎲 随机', 'small', () => { input.value = NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)]; sfx('pop'); });
    dice.title = '随机一个';
    const save = btn('保存', 'primary small', () => { if (setName(input.value)) onDone?.(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (setName(input.value)) onDone?.(); } });
    row.append(input, dice, save);
    return row;
  }

  function openRename() {
    return openPanel({
      id: 'rename', title: '✏️ 起个名字', width: 400,
      render(body, panel) {
        body.appendChild(h('p', 'cv-muted', '给自己起个好听的名字吧！之后也可以在「设置」里修改。'));
        body.appendChild(nameRow(() => panel.close()));
        setTimeout(() => { const i = body.querySelector('input'); if (i && window.matchMedia?.('(pointer:fine)').matches) i.focus(); }, 50);
      },
    });
  }

  function openSettings() {
    return openPanel({ id: 'settings', title: '⚙️ 设置', width: 440, render: renderSettings });
  }

  function renderSettings(body) {
    const vol = readVol();
    const sec = (label) => {
      const s = h('div', 'cv-set-sec');
      s.appendChild(h('div', 'cv-set-label', label));
      body.appendChild(s);
      return s;
    };
    const s1 = sec('🔊 声音');
    const card = h('div', 'cv-card');
    const slider = (icon, label, key) => {
      const r = h('label', 'cv-set-vol');
      r.appendChild(h('span', '', `${icon} ${label}`));
      const inp = h('input');
      inp.type = 'range'; inp.min = '0'; inp.max = '100'; inp.step = '5';
      inp.value = String(Math.round(vol[key] * 100));
      const val = h('span', 'cv-muted', inp.value + '%');
      inp.addEventListener('input', () => {
        vol[key] = Number(inp.value) / 100;
        val.textContent = inp.value + '%';
        try { game.audio?.setVolume?.({ music: vol.music * vol.scale, sfx: vol.sfx * vol.scale }); } catch (e) { /* ignore */ }
      });
      if (key === 'sfx') inp.addEventListener('change', () => sfx('coin'));
      r.append(inp, val);
      card.appendChild(r);
    };
    slider('🎵', '音乐', 'music');
    slider('🔔', '音效', 'sfx');
    if (!vol.ok) card.appendChild(h('div', 'cv-muted', '（声音模块还没准备好）'));
    s1.appendChild(card);

    const s2 = sec('🐤 我的名字');
    s2.appendChild(nameRow());

    const s5 = sec('⌨️ 操作');
    const keys = h('div', 'cv-card cv-keys');
    for (const [k, t] of [['WASD / 方向键', '走路（手机：点地面）'], ['E / 空格 / 回车', '和居民、物件互动'], ['B', '打开背包'], ['Tab / M', '打开菜单'], ['Esc', '关闭窗口']]) {
      keys.append(h('kbd', '', k), h('span', '', t));
    }
    s5.appendChild(keys);

    const s3 = sec('🧭 其他');
    const row = h('div', 'cv-row');
    row.appendChild(btn('📖 重看新手说明', 'small', () => { closePanel('settings'); showWelcome(true); }));
    row.appendChild(btn('🗺️ 山谷地图', 'small', () => { closePanel('settings'); setTimeout(openMap, 0); }));
    if (typeof document !== 'undefined' && document.fullscreenEnabled) {
      const fs = btn(document.fullscreenElement ? '🪟 退出全屏' : '⛶ 全屏', 'small', () => {
        try {
          if (document.fullscreenElement) document.exitFullscreen?.();
          else document.documentElement.requestFullscreen?.();
        } catch (e) { /* ignore */ }
        setTimeout(() => findPanel('settings')?.handle.refresh(), 300);
      });
      row.appendChild(fs);
    }
    s3.appendChild(row);

    body.appendChild(h('div', 'cv-sep'));
    const s4 = sec('🗑️ 存档');
    s4.appendChild(h('p', 'cv-muted', '游戏会自动保存。清空存档后，一切将从第一天重新开始。'));
    s4.appendChild(btn('清空存档，重新开始', 'danger small', resetSave));

    const about = h('p', 'cv-muted');
    about.style.textAlign = 'center';
    about.style.marginTop = '16px';
    about.textContent = '啾啾谷 · 一群圆滚滚小鸟的慢生活山谷';
    body.appendChild(about);
  }

  async function resetSave() {
    const ok = await confirm('真的要清空所有进度吗？\n松果、物品、小屋和朋友们的记忆都会消失，无法恢复。', { icon: '⚠️', yes: '清空', no: '再想想', danger: true });
    if (!ok) return;
    toast('存档已清空，正在重新开始…', { icon: '🌱' });
    if (typeof game.resetSave === 'function') {
      setTimeout(() => { try { game.resetSave(); } catch (e) { location.reload(); } }, 500);
      return;
    }
    const kill = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } };
    try { game.save = () => {}; } catch (e) { /* ignore */ }
    kill();
    // registered after core's own handlers, so any last-moment save is wiped again
    window.addEventListener('beforeunload', kill);
    window.addEventListener('pagehide', kill);
    setTimeout(() => { kill(); location.reload(); }, 700);
  }

  // ======================================================================
  // Title screen (shown on page load; doubles as the loading screen)
  // ======================================================================
  let titleEl = null, titleBtn = null, titleMsg = null, titleSave = null, titleReady = false, titlePoll = 0;
  function buildTitle() {
    if (typeof document === 'undefined' || !document.body || titleEl) return;
    titleUp = true;
    titleEl = h('div', 'cv-title');
    titleEl.setAttribute('role', 'dialog');
    titleEl.setAttribute('aria-label', '啾啾谷');
    titleEl.innerHTML = titleBgSvg();
    const c = h('div', 'cv-title-center');
    const logoWrap = h('div');
    logoWrap.innerHTML = logoSvg();
    c.appendChild(logoWrap.firstChild);
    c.appendChild(h('div', 'cv-title-tag', '和圆滚滚的小啾啾们，过慢悠悠的山谷日子'));
    titleBtn = h('button', 'cv-title-start', '开始游戏');
    titleBtn.type = 'button';
    titleBtn.disabled = true;
    titleBtn.addEventListener('click', (e) => { e.stopPropagation(); startGame(); });
    titleSave = h('div', 'cv-title-save', '');
    titleMsg = h('div', 'cv-title-msg');
    titleMsg.append(h('i'), h('span', '', '正在准备山谷…'));
    c.append(titleBtn, titleSave, titleMsg);
    titleEl.appendChild(c);
    titleEl.appendChild(h('div', 'cv-title-foot', '电脑：WASD 走路 · E 互动 · B 背包 · Tab 菜单　｜　手机：点地面走路，点居民聊天'));
    titleEl.appendChild(h('div', 'cv-title-ver', 'CHIRP VALLEY'));
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'wheel', 'contextmenu']) {
      titleEl.addEventListener(ev, (e) => { e.stopPropagation(); }, ev === 'touchstart' || ev === 'wheel' ? { passive: true } : false);
    }
    document.body.appendChild(titleEl);
    titlePoll = setInterval(() => { if (game.scene) markTitleReady(); }, 300);
    setTimeout(() => { if (!titleReady) markTitleReady(true); }, 15000);
  }
  function markTitleReady(late) {
    if (titleReady || !titleEl) return;
    titleReady = true;
    clearInterval(titlePoll);
    titleBtn.disabled = false;
    titleMsg.classList.add('ok');
    titleMsg.lastChild.textContent = late ? '有些内容还没准备好，不过可以先进去逛逛' : '准备好啦！按 回车 或点按钮出发';
    const s = game.state || {};
    const day = s.time?.day || 1;
    if (uiState().welcomed || day > 1 || (s.level || 1) > 1) {
      titleSave.textContent = `继续上次的生活：${(s.player?.name || '小啾啾')} · 第 ${day} 天 · Lv.${s.level || 1} · 松果 ${fmt(getCoins())}`;
    } else {
      titleSave.textContent = '新的山谷生活，即将开始';
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer:fine)').matches) { try { titleBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  function startGame() {
    if (!titleUp || !titleReady) return;
    titleUp = false;
    started = true;
    sfx('open');
    const el = titleEl;
    el.classList.add('out');
    setTimeout(() => el.remove(), 650);
    titleEl = null;
    block(120);
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('game')?.focus?.({ preventScroll: true }); } catch (e) { /* ignore */ }
    pumpToasts();
    setTimeout(nextDialog, 0);
    drawAvatar();
    renderTracker(true);
    setTimeout(() => showSceneCard(game.scene?.id), 200);
    if (!uiState().welcomed) setTimeout(() => showWelcome(false), 1100);
    game.emit?.('ui:start', {});
  }

  // ======================================================================
  // First-run welcome
  // ======================================================================
  async function showWelcome(replay) {
    const v = await dialog({
      speaker: '橡橡 · 引路啾',
      portrait: '🌰',
      emotion: 'happy',
      look: { body: '#a8dcc8', belly: '#f6fff9', tuft: '#5f9e3c', cheek: '#ffb2a2', hat: 'guide_acorn_cap', outfit: null, accessory: 'guide_satchel' },
      lines: [
        '你好呀，新邻居！欢迎来到啾啾谷～这里住着一群圆滚滚的小啾啾，从今天起，你也是其中一员啦！',
        '在电脑上：用 WASD 或方向键走路，按 E、空格或回车，就能和身边的居民、物件互动。',
        '在手机上：点一下地面，你就会走过去；点身边的居民或物件，就能和它互动。',
        '左上角是你的名片和「任务指引」，跟着它走就不会迷路。右下角是背包、任务簿、地图和「菜单」——更多功能都收在菜单里（电脑上按 Tab 或 M）。',
        '小镇广场连着农场、森林、海滩，还有商店和餐厅……走到路口就能过去。去过的地方，之后在地图上点一下就能直达！',
        replay ? '有什么不明白的，随时回来问我哦。' : '对了，要先给自己起个名字吗？',
      ],
      choices: replay ? null : [{ label: '好呀，起个名字', value: 'name' }, { label: '先不用，出发！', value: 'go' }],
    });
    if (!replay) {
      const st = uiState();
      st.welcomed = true;
      try { game.save?.(); } catch (e) { /* ignore */ }
      if (v === 'name') openRename();
      else toast('祝你在啾啾谷玩得开心！', { icon: '🌼' });
    }
  }

  // ======================================================================
  // Public API
  // ======================================================================
  const ui = {
    toast, dialog, confirm, openPanel, closePanel, addHudButton, setBadge, addStyle, isBlocking,
    // extras (not required by the contract)
    removeHudButton, setHudVisible, isOpen,
    panel: (id) => findPanel(String(id))?.handle || null,
    refreshPanel: (id) => { const p = findPanel(String(id)); if (p) renderPanel(p); },
    openBackpack, openSettings, openMap, openMenu, closeMenu, useItem,
    reward: (icon, name, n = 1) => showReward(null, n, { icon, name, showN: n > 1 }),
    banner: (lv) => showLevelUp(lv),
    sceneCard: (id) => showSceneCard(id || game.scene?.id),
    refreshTracker: () => renderTracker(true),
    isStarted: () => started,
    catLabel: (cat) => { const c = catInfo(cat); return `${c[1]} ${c[2]}`; },
    rarity: (idOrDef) => rarityOf(typeof idOrDef === 'string' ? game.items?.get?.(idOrDef) : idOrDef),
    get root() { return root; },
  };
  game.ui = ui;

  // ======================================================================
  // Wiring
  // ======================================================================
  ensureDom();
  buildTitle();

  game.on?.('coins:change', (d) => { syncHud(); if (d && d.delta) coinFloat(d.delta); if (isOpen('backpack')) refreshBagSoon(); });
  game.on?.('xp:gain', () => syncHud());
  game.on?.('level:up', (d) => { syncHud(); if (started) showLevelUp((d && d.level) || game.state?.level || 1); });
  game.on?.('clock:tick', (d) => { gotTick = true; setClock(d); });
  game.on?.('weather:change', (d) => setWeather(d && d.weather));
  game.on?.('scene:enter', (d) => {
    const id = (d && d.id) || game.scene?.id;
    setScene(id);
    if (id) { const st = uiState(); (st.visited || (st.visited = {}))[id] = 1; }
    if (menuOpen) closeMenu(true);
    showSceneCard(id);
    setTimeout(() => renderTracker(), 0);
  });
  game.on?.('look:change', () => setTimeout(drawAvatar, 0));
  game.on?.('player:rename', () => syncHud());
  game.on?.('item:add', (d) => {
    if (ready && d && d.id && !isOpen('backpack')) { newIds.add(d.id); setBadge('backpack', newIds.size); }
    if (isOpen('backpack')) refreshBagSoon();
    if (ready) onItemAdd(d);
  });
  game.on?.('item:remove', () => { if (isOpen('backpack')) refreshBagSoon(); });
  for (const ev of ['quest:accept', 'quest:complete', 'npc:talk', 'npc:gift', 'crop:harvest', 'crop:plant', 'fish:catch', 'forage:pick', 'bug:catch', 'ore:mine',
    'cook:done', 'serve:done', 'shop:buy', 'shop:sell', 'minigame:finish', 'furniture:place', 'look:change', 'pet:feed', 'pet:play', 'day:new', 'level:up']) {
    game.on?.(ev, () => setTimeout(() => renderTracker(), 0));
  }

  let acc = 0, accT = 0, accA = 0;
  game.registerSystem?.({
    id: 'ui',
    init() {
      ready = true;
      syncHud();
      setClock(null);
      let w = null;
      try { w = game.clock?.weather?.(); } catch (e) { /* ignore */ }
      setWeather(w);
      const sid = game.scene?.id || game.state?.player?.scene;
      setScene(sid);
      if (sid) { const st = uiState(); (st.visited || (st.visited = {}))[sid] = 1; }
      drawAvatar();
      renderTracker(true);
      syncMenuSections();
      syncMenuBadge();
      markTitleReady();
      if (!titleEl && !started) {   // no title screen (no DOM at install): behave like before
        started = true;
        if (!uiState().welcomed) setTimeout(() => showWelcome(false), 800);
      }
    },
    update(dt) {
      dt = dt || 0;
      acc += dt; accT += dt; accA += dt;
      if (accT >= 0.6) { accT = 0; renderTracker(); }
      if (accA >= 2.5) { accA = 0; if (started && !root?.classList.contains('cv-hud-hidden')) drawAvatar(); }
      if (acc < 0.5) return;
      acc = 0;
      syncHud();
      if (!gotTick) setClock(null);
      if (menuOpen) syncMenuSections();
    },
  });
}
