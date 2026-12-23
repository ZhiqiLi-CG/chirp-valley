// 啾啾谷 — DOM UI module: game.ui (toasts, dialogs, confirm, panels, HUD, backpack, settings, welcome)
// Original design: cream "storybook" panels, rounded ribbons, stitched borders, system fonts only.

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
const NAME_POOL = ['豆豆', '栗栗', '小麦', '青团', '布丁', '米粒', '柚子', '芝麻', '汤圆', '麻薯',
  '果冻', '松松', '啾米', '云朵', '橙橙', '可可', '团子', '露露', '桃桃', '咕咕', '糯糯', '叶叶'];
const PHASE_ICON = { morning: '🌅', day: '☀️', evening: '🌇', night: '🌙' };
const WEATHER_ICON = { rain: '🌧️', cloudy: '☁️', snow: '❄️', storm: '⛈️', fog: '🌫️' };
const SAVE_KEY = 'chirp_valley_save';

const CSS = `
:root{--cv-cream:#fff6e4;--cv-paper:#fffdf6;--cv-line:#f0dcb2;--cv-line2:#dcb676;--cv-ink:#5a4230;--cv-ink2:#9b7f66;
--cv-accent:#f3a45a;--cv-accent2:#d9823a;--cv-green:#8cc96e;--cv-green2:#5e9e47;--cv-red:#e8695a;
--cv-shadow:0 10px 28px rgba(110,70,30,.22),0 3px 0 rgba(150,105,50,.18);
--cv-font:system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Source Han Sans SC","WenQuanYi Micro Hei",sans-serif}
.cv-root{position:fixed;inset:0;z-index:100;pointer-events:none;font-family:var(--cv-font);color:var(--cv-ink);
line-height:1.45;font-size:15px;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
.cv-root *,.cv-root *::before,.cv-root *::after{box-sizing:border-box}
.cv-root button,.cv-root input,.cv-root select,.cv-root textarea{font-family:inherit}

/* ---------- shared classes ---------- */
.cv-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:7px 15px;border-radius:999px;
border:2px solid var(--cv-line2);background:linear-gradient(#fffef9,#fbeccd);color:var(--cv-ink);font:600 14px/1.2 var(--cv-font);
box-shadow:0 3px 0 #e1c286;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;white-space:nowrap;
transition:transform .08s,box-shadow .08s,filter .15s}
.cv-btn:hover{filter:brightness(1.03)}
.cv-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #e1c286}
.cv-btn:disabled{opacity:.5;cursor:default;transform:none;box-shadow:0 3px 0 #e1c286}
.cv-btn:focus-visible{outline:3px solid rgba(243,164,90,.55);outline-offset:2px}
.cv-btn.primary{background:linear-gradient(#ffc883,#f3a45a);border-color:var(--cv-accent2);color:#fff;text-shadow:0 1px 0 rgba(150,80,20,.45);box-shadow:0 3px 0 #c56f2b}
.cv-btn.primary:active{box-shadow:0 1px 0 #c56f2b}
.cv-btn.green{background:linear-gradient(#b4e09a,#86c46a);border-color:var(--cv-green2);color:#fff;text-shadow:0 1px 0 rgba(50,100,30,.45);box-shadow:0 3px 0 #548d3e}
.cv-btn.danger{background:linear-gradient(#ffb3a6,#ec7b6c);border-color:#c95546;color:#fff;text-shadow:0 1px 0 rgba(130,40,30,.4);box-shadow:0 3px 0 #b44a3c}
.cv-btn.small{min-height:30px;padding:4px 11px;font-size:13px}
.cv-btn.block{display:flex;width:100%}
.cv-card{background:var(--cv-paper);border:2px solid var(--cv-line);border-radius:16px;padding:10px 12px;box-shadow:0 2px 0 rgba(210,170,110,.28)}
.cv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:8px}
.cv-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cv-row.between{justify-content:space-between}
.cv-tabs{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
.cv-tab{flex:none;padding:6px 12px;border-radius:999px;border:2px solid var(--cv-line);background:#fff4dc;color:var(--cv-ink);
font:600 13px/1.2 var(--cv-font);white-space:nowrap;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.cv-tab.active{background:linear-gradient(#ffc27a,#f3a45a);border-color:var(--cv-accent2);color:#fff;text-shadow:0 1px 0 rgba(150,80,20,.4)}
.cv-tab .cv-tab-n{opacity:.75;font-size:11px;margin-left:3px}
.cv-item{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:78px;padding:8px 4px 6px;
background:#fffaf0;border:2px solid var(--cv-line);border-radius:14px;color:var(--cv-ink);font:600 12px/1.2 var(--cv-font);text-align:center;
cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:transform .08s,border-color .12s}
.cv-item:active{transform:scale(.96)}
.cv-item.active,.cv-item.selected{border-color:var(--cv-accent);background:#fff0d9;box-shadow:0 0 0 3px rgba(243,164,90,.25)}
.cv-item .cv-item-icon{font-size:30px;line-height:1.05}
.cv-item .cv-item-name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-item .cv-item-count{position:absolute;right:6px;top:4px;font-size:11px;font-weight:800;color:var(--cv-accent2)}
.cv-item .cv-item-new{position:absolute;left:6px;top:6px;width:9px;height:9px;border-radius:50%;background:var(--cv-red);box-shadow:0 0 0 2px #fff}
.cv-muted{color:var(--cv-ink2);font-size:12.5px}
.cv-bar{position:relative;height:8px;background:#f1e1c2;border-radius:99px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(110,70,30,.18)}
.cv-bar>i{display:block;height:100%;width:0;background:linear-gradient(90deg,#a8db86,#6fbd57);border-radius:inherit;transition:width .45s ease}
.cv-input{min-height:38px;padding:7px 12px;border-radius:12px;border:2px solid var(--cv-line2);background:#fffefa;color:var(--cv-ink);
font:500 15px/1.2 var(--cv-font);outline:none;min-width:0}
.cv-input:focus{border-color:var(--cv-accent);box-shadow:0 0 0 3px rgba(243,164,90,.22)}
.cv-chip{display:inline-block;padding:1px 8px;border-radius:999px;background:#fbe6c2;color:#8a5a2b;font-size:11.5px;font-weight:700}
.cv-sep{height:0;border-top:2px dashed var(--cv-line);margin:12px 2px}
.cv-empty{text-align:center;padding:28px 10px;color:var(--cv-ink2)}
.cv-empty b{display:block;font-size:40px;line-height:1.2;margin-bottom:6px}

/* ---------- HUD ---------- */
.cv-hud-top{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;
padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) 0 max(8px,env(safe-area-inset-left));pointer-events:none;
user-select:none;-webkit-user-select:none;transition:opacity .2s}
.cv-hud-col{flex:none;display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0}
.cv-hud-col.right{flex:0 1 auto;align-items:flex-end}
.cv-hud-rowr{display:flex;align-items:center;gap:6px;min-width:0;max-width:100%}
.cv-hud-clock{min-width:0;overflow:hidden}
.cv-hud-clock span:nth-child(2){min-width:0;overflow:hidden;text-overflow:ellipsis}
.cv-hud-rowr .cv-hud-btn{flex:none}
.cv-pill{pointer-events:auto;display:inline-flex;align-items:center;gap:6px;max-width:100%;background:rgba(255,251,239,.95);border:2px solid var(--cv-line2);
border-radius:999px;padding:4px 12px 4px 7px;box-shadow:0 3px 0 rgba(190,140,70,.3),0 5px 12px rgba(90,60,30,.14);font-weight:700;font-size:14px;white-space:nowrap}
.cv-hud-ic{font-size:16px;line-height:1}
.cv-hud-player{padding:4px 14px 4px 4px;gap:8px}
.cv-hud-lv{flex:none;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffd9a3,#f3a45a 70%);border:2px solid var(--cv-accent2);
color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;text-shadow:0 1px 0 rgba(140,70,20,.5)}
.cv-hud-lv small{font-size:9px;font-weight:800;opacity:.9}
.cv-hud-lv b{font-size:16px;font-weight:900}
.cv-hud-pinfo{display:flex;flex-direction:column;gap:4px;width:104px}
.cv-hud-name{font-size:13.5px;overflow:hidden;text-overflow:ellipsis}
.cv-hud-xp{height:7px}
.cv-hud-coins{position:relative;font-size:15px}
.cv-hud-coins b{min-width:24px;font-variant-numeric:tabular-nums}
.cv-hud-clock span:nth-child(2){font-variant-numeric:tabular-nums}
.cv-hud-scene{font-size:13px;padding:3px 12px 3px 7px;max-width:46vw}
.cv-hud-scene span:last-child{overflow:hidden;text-overflow:ellipsis}
.cv-bump{animation:cv-bump .35s ease}
.cv-coin-float{position:absolute;left:60%;top:-4px;font-weight:900;font-size:14px;pointer-events:none;animation:cv-float 1.1s ease-out forwards;text-shadow:0 1px 0 #fff,0 0 4px #fff}
.cv-coin-float.plus{color:#4f9a37}.cv-coin-float.minus{color:#d2573f}
.cv-hud-bar{position:absolute;right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));display:flex;flex-direction:row-reverse;
flex-wrap:wrap-reverse;justify-content:flex-start;align-items:flex-end;gap:7px;max-width:min(calc(100vw - 16px),500px);pointer-events:none;transition:opacity .2s}
.cv-hud-btn{pointer-events:auto;position:relative;flex:none;width:56px;height:56px;padding:0;border-radius:19px;border:2px solid var(--cv-line2);
background:linear-gradient(#fffef8,#fae6bf);box-shadow:0 3px 0 #d9b571,0 6px 12px rgba(90,60,30,.16);color:var(--cv-ink);display:flex;flex-direction:column;
align-items:center;justify-content:center;gap:2px;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;transition:transform .08s,box-shadow .08s}
.cv-hud-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #d9b571,0 3px 8px rgba(90,60,30,.16)}
.cv-hud-btn:focus-visible{outline:3px solid rgba(243,164,90,.6);outline-offset:2px}
.cv-hud-btn .ic{font-size:24px;line-height:1}
.cv-hud-btn .lb{font-size:10.5px;font-weight:700;line-height:1.1;max-width:52px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-hud-btn.small{width:40px;height:40px;border-radius:50%}
.cv-hud-btn.small .ic{font-size:19px}.cv-hud-btn.small .lb{display:none}
.cv-badge{position:absolute;top:-6px;right:-6px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:var(--cv-red);color:#fff;
font-size:11px;font-weight:800;line-height:15px;text-align:center;border:2px solid #fff;display:none;box-shadow:0 1px 3px rgba(0,0,0,.2)}
.cv-badge.on{display:block;animation:cv-bump .35s ease}
.cv-badge.dot{min-width:13px;width:13px;height:13px;padding:0;top:-3px;right:-3px}
.cv-root.cv-hud-hidden .cv-hud-top,.cv-root.cv-hud-hidden .cv-hud-bar{opacity:0;pointer-events:none}
.cv-root.cv-hud-hidden .cv-hud-top *,.cv-root.cv-hud-hidden .cv-hud-bar *{pointer-events:none}

/* ---------- toasts ---------- */
.cv-toasts{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 12px);display:flex;flex-direction:column;
align-items:center;gap:6px;z-index:800;pointer-events:none;width:max-content;max-width:calc(100vw - 24px)}
.cv-toast{display:flex;align-items:center;gap:8px;max-width:100%;background:rgba(255,251,238,.97);border:2px solid var(--cv-line2);border-radius:999px;
padding:7px 16px 7px 10px;font-size:14px;font-weight:700;box-shadow:0 6px 16px rgba(90,60,30,.2);animation:cv-toast-in .25s ease-out}
.cv-toast.out{animation:cv-toast-out .25s ease-in forwards}
.cv-toast-icon{font-size:19px;line-height:1;flex:none}
.cv-toast-text{overflow:hidden;text-overflow:ellipsis}
.cv-toast-n{flex:none;font-size:11px;color:#fff;background:var(--cv-accent);border-radius:99px;padding:0 6px}

/* ---------- panels ---------- */
.cv-layer{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;
padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
background:transparent;transition:background .2s}
.cv-layer.top{background:rgba(70,45,20,.3)}
.cv-layer.closing{pointer-events:none;animation:cv-fade-out .15s ease-in forwards}
.cv-panel{position:relative;width:var(--cv-w,460px);max-width:100%;max-height:100%;display:flex;flex-direction:column;background:var(--cv-cream);
border:3px solid var(--cv-line2);border-radius:24px;box-shadow:var(--cv-shadow);animation:cv-pop .2s cubic-bezier(.3,1.4,.5,1)}
.cv-panel::before{content:"";position:absolute;inset:5px;border:2px dashed rgba(220,182,118,.55);border-radius:19px;pointer-events:none}
.cv-panel-head{position:relative;display:flex;align-items:center;gap:8px;padding:12px 12px 8px 14px}
.cv-panel-title{flex:1;min-width:0}
.cv-panel-title span{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle;
background:linear-gradient(#ffdca2,#f6bf6c);color:#6b411d;font-weight:800;font-size:16.5px;letter-spacing:.5px;padding:4px 16px;border-radius:999px;
box-shadow:0 2px 0 #d99d4f;border:2px solid #e3a95a}
.cv-panel-close{flex:none;width:36px;height:36px;border-radius:50%;border:2px solid var(--cv-line2);background:#fffdf7;color:var(--cv-ink);font-size:16px;
font-weight:800;cursor:pointer;box-shadow:0 2px 0 #e1c286;touch-action:manipulation;display:flex;align-items:center;justify-content:center;padding:0}
.cv-panel-close:active{transform:translateY(2px);box-shadow:none}
.cv-panel-body{position:relative;flex:1;min-height:0;overflow:auto;padding:4px 16px 16px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
scrollbar-width:thin;scrollbar-color:#e3c48d transparent}
.cv-panel-body::-webkit-scrollbar{width:8px}.cv-panel-body::-webkit-scrollbar-thumb{background:#e3c48d;border-radius:8px}

/* ---------- dialog ---------- */
.cv-dlg-layer{position:absolute;inset:0;z-index:500;display:flex;align-items:flex-end;justify-content:center;pointer-events:auto;cursor:pointer;
padding:12px max(12px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
background:linear-gradient(rgba(60,40,20,0) 45%,rgba(60,40,20,.22));animation:cv-fade-in .18s ease-out;user-select:none;-webkit-user-select:none}
.cv-dlg{position:relative;width:min(720px,100%);display:flex;gap:14px;align-items:flex-start;background:var(--cv-paper);border:3px solid var(--cv-line2);
border-radius:24px;padding:20px 18px 18px;box-shadow:var(--cv-shadow);min-height:118px;animation:cv-rise .22s cubic-bezier(.3,1.3,.5,1)}
.cv-dlg::before{content:"";position:absolute;inset:5px;border:2px dashed rgba(220,182,118,.5);border-radius:19px;pointer-events:none}
.cv-dlg-name{position:absolute;top:-17px;left:22px;max-width:70%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
background:linear-gradient(#ffc98a,#f3a45a);color:#fff;font-weight:800;font-size:14.5px;padding:3px 16px;border-radius:999px;border:2px solid var(--cv-accent2);
text-shadow:0 1px 0 rgba(150,80,20,.45);box-shadow:0 3px 0 rgba(190,110,40,.35)}
.cv-dlg-portrait{flex:none;width:70px;height:70px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#fde3b6);border:3px solid var(--cv-line2);
display:flex;align-items:center;justify-content:center;font-size:40px;line-height:1;box-shadow:inset 0 -4px 0 rgba(220,170,100,.25)}
.cv-dlg-main{flex:1;min-width:0}
.cv-dlg-text{font-size:16.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word;min-height:3.4em;padding-right:10px}
.cv-dlg-next{position:absolute;right:16px;bottom:8px;color:var(--cv-accent2);font-size:13px;animation:cv-bob .8s ease-in-out infinite;display:none}
.cv-dlg-next.on{display:block}
.cv-dlg-choices{display:flex;flex-direction:column;gap:7px;margin-top:10px}
.cv-dlg-choice{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 14px;border-radius:14px;border:2px solid var(--cv-line);
background:#fff8ea;color:var(--cv-ink);font:600 15px/1.3 var(--cv-font);cursor:pointer;touch-action:manipulation;animation:cv-fade-in .2s ease-out both}
.cv-dlg-choice b{flex:none;width:22px;height:22px;border-radius:50%;background:#f6d9a8;color:#8a5a2b;font-size:12px;display:flex;align-items:center;justify-content:center}
.cv-dlg-choice.hl{border-color:var(--cv-accent);background:#ffefd6;box-shadow:0 0 0 3px rgba(243,164,90,.2)}
.cv-dlg-choice.hl b{background:var(--cv-accent);color:#fff}

/* ---------- confirm ---------- */
.cv-confirm-layer{position:absolute;inset:0;z-index:700;display:flex;align-items:center;justify-content:center;padding:16px;pointer-events:auto;
background:rgba(60,40,20,.38);animation:cv-fade-in .15s ease-out}
.cv-confirm{position:relative;width:min(360px,100%);background:var(--cv-cream);border:3px solid var(--cv-line2);border-radius:22px;padding:22px 18px 16px;
box-shadow:var(--cv-shadow);animation:cv-pop .2s cubic-bezier(.3,1.4,.5,1);text-align:center}
.cv-confirm::before{content:"";position:absolute;inset:5px;border:2px dashed rgba(220,182,118,.5);border-radius:17px;pointer-events:none}
.cv-confirm-icon{font-size:34px;line-height:1;margin-bottom:6px}
.cv-confirm-text{font-size:15.5px;line-height:1.6;white-space:pre-wrap;word-break:break-word;margin-bottom:16px}
.cv-confirm .cv-row{justify-content:center;gap:12px}
.cv-confirm .cv-btn{min-width:96px}

/* ---------- backpack ---------- */
.cv-bp-head{justify-content:space-between;margin-bottom:8px}
.cv-bp-coins{font-weight:800;font-size:15px;background:#fff;border:2px solid var(--cv-line);border-radius:999px;padding:2px 12px}
.cv-bp-grid{margin-top:4px}
.cv-bp-detail{position:sticky;bottom:0;margin-top:12px;display:flex;gap:12px;align-items:flex-start;box-shadow:0 -6px 14px rgba(255,246,228,.95),0 2px 0 rgba(210,170,110,.28)}
.cv-bp-big{flex:none;width:58px;height:58px;border-radius:16px;background:#fff3dc;border:2px solid var(--cv-line);display:flex;align-items:center;justify-content:center;font-size:34px}
.cv-bp-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.cv-bp-name{font-weight:800;font-size:16px}
.cv-bp-desc{font-size:13.5px;line-height:1.5}
.cv-bp-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}

/* ---------- settings ---------- */
.cv-set-sec{margin-bottom:12px}
.cv-set-label{font-weight:800;font-size:14px;margin:0 0 6px 2px}
.cv-set-vol{display:grid;grid-template-columns:auto 1fr 42px;align-items:center;gap:10px;padding:4px 0}
.cv-set-vol input[type=range]{width:100%;accent-color:var(--cv-accent);height:26px}
.cv-set-vol .cv-muted{text-align:right;font-variant-numeric:tabular-nums}
.cv-name-row{display:flex;gap:8px;align-items:center}
.cv-name-row .cv-input{flex:1}

@keyframes cv-pop{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}
@keyframes cv-rise{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
@keyframes cv-fade-in{from{opacity:0}to{opacity:1}}
@keyframes cv-fade-out{to{opacity:0}}
@keyframes cv-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
@keyframes cv-bump{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}
@keyframes cv-float{from{transform:translateY(0);opacity:1}to{transform:translateY(-26px);opacity:0}}
@keyframes cv-toast-in{from{transform:translateY(-12px) scale(.95);opacity:0}to{transform:none;opacity:1}}
@keyframes cv-toast-out{to{transform:translateY(-8px);opacity:0}}

@media (max-width:600px){
 .cv-toasts{top:calc(env(safe-area-inset-top,0px) + 96px)}
}
@media (max-width:420px){
 .cv-root{font-size:14.5px}
 .cv-pill{font-size:13px;padding:3px 10px 3px 6px}
 .cv-hud-player{padding:3px 11px 3px 3px;gap:6px}
 .cv-hud-lv{width:34px;height:34px}.cv-hud-lv b{font-size:14px}
 .cv-hud-pinfo{width:82px}
 .cv-hud-name{font-size:12.5px}
 .cv-hud-scene{font-size:12px}
 .cv-hud-btn{width:48px;height:48px;border-radius:16px}
 .cv-hud-btn .ic{font-size:20px}.cv-hud-btn .lb{font-size:9.5px;max-width:45px}
 .cv-hud-btn.small{width:36px;height:36px}
 .cv-hud-bar{gap:6px}
 .cv-layer{padding:6px}
 .cv-panel{border-radius:20px}
 .cv-panel-body{padding:2px 12px 14px}
 .cv-dlg{padding:20px 12px 16px;gap:10px;border-radius:20px}
 .cv-dlg-portrait{width:52px;height:52px;font-size:30px}
 .cv-dlg-text{font-size:15.5px}
 .cv-grid{grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px}
 .cv-item{min-height:70px}.cv-item .cv-item-icon{font-size:26px}
}
@media (prefers-reduced-motion:reduce){
 .cv-root *,.cv-root *::before,.cv-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition:none!important}
}
`;

export default function install(game) {
  const sfx = (n) => { try { game.audio?.sfx?.(n); } catch (e) { /* ignore */ } };
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const h = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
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

  let root = null;
  let blockUntil = 0;
  let ready = false;
  const block = (ms = 160) => { blockUntil = Math.max(blockUntil, now() + ms); };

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

  function ensureDom() {
    if (root) return true;
    if (typeof document === 'undefined' || !document.body) return false;
    const st = addStyle(CSS);
    if (st) st.id = 'cv-ui-style';
    root = document.getElementById('ui-root');
    if (!root) { root = h('div'); root.id = 'ui-root'; document.body.appendChild(root); }
    root.classList.add('cv-root');
    buildHud();
    toastBox = h('div', 'cv-toasts');
    root.appendChild(toastBox);
    // keep UI clicks / typing away from the world input handlers (which listen on canvas/window/document)
    for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick', 'wheel', 'contextmenu']) {
      root.addEventListener(ev, (e) => { e.stopPropagation(); }, ev === 'touchstart' || ev === 'wheel' ? { passive: true } : false);
    }
    for (const ev of ['keydown', 'keyup', 'keypress']) {
      root.addEventListener(ev, (e) => { if (isTyping(e.target)) e.stopPropagation(); });
    }
    window.addEventListener('keydown', onKey, true);
    return true;
  }

  // ======================================================================
  // Toasts
  // ======================================================================
  let toastBox = null;
  const toastQ = [];
  let shown = [];
  const TOAST_MAX = 3;

  function toast(text, opts = {}) {
    text = String(text ?? '').trim();
    if (!text) return;
    if (!ensureDom()) { console.log('[toast]', text); return; }
    if (typeof opts === 'string') opts = { icon: opts };   // tolerate toast(text, '🎉')
    const icon = opts && opts.icon;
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
    toastQ.push({ text, icon, n: 1, dur: Math.max(1400, Number(opts && opts.duration) || 2600) });
    pumpToasts();
  }
  function pumpToasts() {
    while (shown.length < TOAST_MAX && toastQ.length) {
      const t = toastQ.shift();
      if (toastQ.length > 2) t.dur = Math.max(1200, t.dur - toastQ.length * 250);
      const el = h('div', 'cv-toast');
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
  // Dialog (speaker, portrait, typewriter, multi-line, choices)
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
    if (dlg || !dlgQ.length) return;
    const { opts, resolve } = dlgQ.shift();
    let lines = Array.isArray(opts.lines) && opts.lines.length ? opts.lines.slice() : [opts.text ?? ''];
    lines = lines.map((l) => (l && typeof l === 'object' ? l : { text: String(l ?? '') }));
    const choices = Array.isArray(opts.choices) ? opts.choices.filter(Boolean).map((c) => (typeof c === 'object' ? c : { label: String(c), value: c })) : [];

    const layer = h('div', 'cv-dlg-layer');
    const box = h('div', 'cv-dlg');
    const nameEl = h('div', 'cv-dlg-name');
    const portEl = h('div', 'cv-dlg-portrait');
    const main = h('div', 'cv-dlg-main');
    const textEl = h('div', 'cv-dlg-text');
    const textNode = document.createTextNode('');
    textEl.appendChild(textNode);
    const choiceBox = h('div', 'cv-dlg-choices');
    const nextEl = h('div', 'cv-dlg-next', '▼');
    main.append(textEl, choiceBox);
    box.append(nameEl, portEl, main, nextEl);
    layer.appendChild(box);
    blurActive();
    root.appendChild(layer);

    dlg = {
      opts, resolve, lines, choices, idx: 0, chars: [], i: 0, acc: '', typing: false, timer: 0,
      choicesShown: false, hl: 0, choiceEls: [], at: now(), layer, nameEl, portEl, textNode, choiceBox, nextEl,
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

  function showLine() {
    const d = dlg;
    const line = d.lines[d.idx] || { text: '' };
    const speaker = line.speaker ?? d.opts.speaker;
    const portrait = line.portrait ?? d.opts.portrait;
    d.nameEl.textContent = speaker || '';
    d.nameEl.style.display = speaker ? '' : 'none';
    d.portEl.textContent = portrait || '';
    d.portEl.style.display = portrait ? '' : 'none';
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
    let delay = 30;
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
      if (k === 'ArrowUp' || e.code === 'KeyW') { stop(e); setHl(d.hl - 1); sfx('click'); return; }
      if (k === 'ArrowDown' || e.code === 'KeyS') { stop(e); setHl(d.hl + 1); sfx('click'); return; }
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
    const closeBtn = h('button', 'cv-panel-close', '✕');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭');
    head.append(titleWrap, closeBtn);
    const body = h('div', 'cv-panel-body');
    panel.append(head, body);
    layer.appendChild(panel);

    const p = { id, opts, layer, panel, titleEl, body, closed: false };
    p.handle = {
      id, body, el: panel,
      close: () => closePanel(id),
      setTitle: (t) => { titleEl.textContent = String(t ?? ''); titleEl.style.display = t ? '' : 'none'; },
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
    setTimeout(() => p.layer.remove(), 150);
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
    if (conf) {
      if (e.key === 'Escape') { stop(e); doneConfirm(false); }
      else if ((e.key === 'Enter' || e.code === 'NumpadEnter') && !typing) { stop(e); if (!e.repeat && e.timeStamp >= conf.at) doneConfirm(true); }
      return;
    }
    if (dlg) { if (!typing) dialogKey(e); return; }
    if (e.key === 'Escape' && panels.length) { stop(e); closePanel(); return; }
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.code === 'KeyB' && !e.repeat) {
      const top = panels[panels.length - 1];
      if (top && top.id === 'backpack') { stop(e); closePanel('backpack'); }
      else if (!panels.length && now() >= blockUntil) { stop(e); openBackpack(); }
    }
  }

  function isBlocking() {
    return !!dlg || !!conf || panels.length > 0 || now() < blockUntil;
  }

  // ======================================================================
  // HUD
  // ======================================================================
  const hudButtons = new Map(); // id -> {def, el, ic, lb, bd}
  const pendingBadges = new Map();
  let hudTop, hudBar, pcard, lvEl, lvNum, nameEl, xpFill, coinPill, coinNum, phaseEl, clockEl, weatherEl, sceneEl, scenePill;
  let gotTick = false;

  function buildHud() {
    hudTop = h('div', 'cv-hud-top');
    const left = h('div', 'cv-hud-col');
    pcard = h('div', 'cv-pill cv-hud-player');
    lvEl = h('div', 'cv-hud-lv');
    lvEl.appendChild(h('small', '', 'Lv'));
    lvNum = h('b', '', '1');
    lvEl.appendChild(lvNum);
    const pinfo = h('div', 'cv-hud-pinfo');
    nameEl = h('div', 'cv-hud-name', '小啾啾');
    const xpBar = h('div', 'cv-bar cv-hud-xp');
    xpFill = h('i');
    xpBar.appendChild(xpFill);
    pinfo.append(nameEl, xpBar);
    pcard.append(lvEl, pinfo);
    coinPill = h('div', 'cv-pill cv-hud-coins');
    coinPill.title = '松果';
    coinPill.appendChild(h('span', 'cv-hud-ic', '🌰'));
    coinNum = h('b', '', '0');
    coinPill.appendChild(coinNum);
    left.append(pcard, coinPill);

    const right = h('div', 'cv-hud-col right');
    const row = h('div', 'cv-hud-rowr');
    const clockPill = h('div', 'cv-pill cv-hud-clock');
    phaseEl = h('span', 'cv-hud-ic', '🌅');
    clockEl = h('span', '', '');
    weatherEl = h('span', 'cv-hud-ic', '');
    clockPill.append(phaseEl, clockEl, weatherEl);
    const setBtn = makeHudBtn({ id: 'settings', icon: '⚙️', label: '设置', onClick: openSettings }, true);
    row.append(clockPill, setBtn);
    scenePill = h('div', 'cv-pill cv-hud-scene');
    scenePill.appendChild(h('span', 'cv-hud-ic', '📍'));
    sceneEl = h('span', '', '啾啾谷');
    scenePill.appendChild(sceneEl);
    right.append(row, scenePill);
    hudTop.append(left, right);

    hudBar = h('div', 'cv-hud-bar');
    root.append(hudTop, hudBar);
    addHudButton({ id: 'backpack', icon: '🎒', label: '背包', onClick: openBackpack, order: -100 });
  }

  function makeHudBtn(def, small) {
    const el = h('button', 'cv-hud-btn' + (small ? ' small' : ''));
    el.type = 'button';
    const rec = { def, el, ic: h('span', 'ic'), lb: h('span', 'lb'), bd: h('span', 'cv-badge') };
    el.append(rec.ic, rec.lb, rec.bd);
    el.addEventListener('click', (e) => {
      if (isBlocking()) return;
      sfx('click');
      try { rec.def.onClick?.(game, e); } catch (err) { console.error('[ui] HUD button failed:', rec.def.id, err); }
    });
    hudButtons.set(String(def.id), rec);
    updateHudBtn(rec);
    if (pendingBadges.has(String(def.id))) { applyBadge(rec, pendingBadges.get(String(def.id))); pendingBadges.delete(String(def.id)); }
    return el;
  }
  function updateHudBtn(rec) {
    const d = rec.def;
    rec.ic.textContent = d.icon || '❔';
    rec.lb.textContent = d.label || '';
    rec.el.title = d.label || '';
    rec.el.setAttribute('aria-label', d.label || String(d.id));
    rec.el.style.order = String(Number(d.order) || 0);
  }

  function addHudButton(def) {
    if (!def || def.id == null) return null;
    if (!ensureDom()) return null;
    const id = String(def.id);
    const rec = hudButtons.get(id);
    if (rec) { rec.def = { ...rec.def, ...def }; updateHudBtn(rec); return rec.el; }
    const el = makeHudBtn({ ...def }, false);
    hudBar.appendChild(el);
    return el;
  }
  function removeHudButton(id) {
    const rec = hudButtons.get(String(id));
    if (!rec || String(id) === 'settings') return;
    rec.el.remove();
    hudButtons.delete(String(id));
  }
  function applyBadge(rec, n) {
    const bd = rec.bd;
    if (n === true) { bd.textContent = ''; bd.className = 'cv-badge dot on'; return; }
    const v = Number(n) || 0;
    if (v <= 0) { bd.className = 'cv-badge'; bd.textContent = ''; return; }
    const txt = v > 99 ? '99+' : String(Math.floor(v));
    const wasOn = bd.classList.contains('on');
    if (wasOn && bd.textContent === txt) return;
    bd.textContent = txt;
    bd.className = 'cv-badge';
    void bd.offsetWidth; // restart pop animation
    bd.className = 'cv-badge on';
  }
  function setBadge(id, n) {
    const rec = hudButtons.get(String(id));
    if (rec) applyBadge(rec, n);
    else pendingBadges.set(String(id), n);
  }
  function setHudVisible(v) { if (ensureDom()) root.classList.toggle('cv-hud-hidden', !v); }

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
      pcard.title = `等级 ${lv} · 经验 ${Math.floor(xp)}/${Math.floor(need)}`;
    }
    const nm = (game.state?.player?.name || '').trim() || '小啾啾';
    if (nm !== cache.name) { cache.name = nm; nameEl.textContent = nm; }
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
  function setClock(d) {
    if (!root) return;
    const text = (d && d.text) || clockFallbackText();
    if (clockEl.textContent !== text) clockEl.textContent = text;
    let phase = d && d.phase;
    if (!phase) { try { phase = game.clock?.phase?.(); } catch (e) { /* ignore */ } }
    if (!phase) phase = phaseOf(d && d.minutes != null ? d.minutes : game.state?.time?.minutes);
    const ic = PHASE_ICON[phase] || '🕰️';
    if (phaseEl.textContent !== ic) phaseEl.textContent = ic;
  }
  function setWeather(w) {
    if (!root) return;
    const ic = WEATHER_ICON[w] || '';
    weatherEl.textContent = ic;
    weatherEl.style.display = ic ? '' : 'none';
  }
  function setScene(id) {
    if (!root) return;
    const sc = (id && game.scenes?.[id]) || game.scene;
    const name = (sc && sc.name) || id || '啾啾谷';
    if (sceneEl.textContent !== name) { sceneEl.textContent = name; bump(scenePill); }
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
      id: 'backpack', title: '🎒 我的背包', width: 540, render: renderBackpack,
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
    head.append(h('span', 'cv-bp-coins', `🌰 ${fmt(getCoins())}`), h('span', 'cv-muted', `${list.length} 种 · ${total} 件`));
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
      const cell = h('button', 'cv-item' + (bp.sel === x.id ? ' active' : ''));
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
      body.appendChild(h('p', 'cv-muted', '点一下物品，查看详细信息。'));
      return;
    }
    const def = sel.def || {};
    const card = h('div', 'cv-card cv-bp-detail');
    card.appendChild(h('div', 'cv-bp-big', def.icon || '❔'));
    const info = h('div', 'cv-bp-info');
    const nameRow = h('div', 'cv-row');
    nameRow.appendChild(h('span', 'cv-bp-name', def.name || sel.id));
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
    const dice = btn('🎲', 'small', () => { input.value = NAME_POOL[Math.floor(Math.random() * NAME_POOL.length)]; sfx('pop'); });
    dice.title = '随机一个';
    const save = btn('保存', 'primary small', () => { if (setName(input.value)) onDone?.(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (setName(input.value)) onDone?.(); } });
    row.append(input, dice, save);
    return row;
  }

  function openRename() {
    return openPanel({
      id: 'rename', title: '✏️ 起个名字', width: 380,
      render(body, panel) {
        body.appendChild(h('p', 'cv-muted', '给自己起个好听的名字吧！之后也可以在 ⚙️ 设置里修改。'));
        body.appendChild(nameRow(() => panel.close()));
        setTimeout(() => { const i = body.querySelector('input'); if (i && window.matchMedia?.('(pointer:fine)').matches) i.focus(); }, 50);
      },
    });
  }

  function openSettings() {
    return openPanel({ id: 'settings', title: '⚙️ 设置', width: 420, render: renderSettings });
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

    const s3 = sec('🧭 其他');
    const row = h('div', 'cv-row');
    row.appendChild(btn('📖 重看新手说明', 'small', () => { closePanel('settings'); showWelcome(true); }));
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
    about.style.marginTop = '14px';
    about.textContent = '啾啾谷 · 一群圆滚滚小鸟的慢生活山谷\n电脑：WASD/方向键 走路 · E/空格/回车 互动 · B 背包 · Esc 关闭';
    about.style.whiteSpace = 'pre-line';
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
  // First-run welcome
  // ======================================================================
  async function showWelcome(replay) {
    const v = await dialog({
      speaker: '引路啾 · 橡橡',
      portrait: '🐤',
      lines: [
        '你好呀，新邻居！欢迎来到啾啾谷～这里住着一群圆滚滚的小啾啾，从今天起，你也是其中一员啦！',
        '在电脑上：用 WASD 或方向键走路，按 E、空格或回车，就能和身边的居民、物件互动。',
        '在手机上：点一下地面，你就会走过去；点身边的居民或物件，就能和它互动。',
        '右下角是你的随身按钮：🎒 是背包（电脑上按 B 也能打开），之后解锁的新功能也会出现在那里。右上角的 ⚙️ 可以调音量、改名字。',
        '小镇广场连着农场、森林、海滩，还有商店和餐厅……走到路口就能过去。种种菜、钓钓鱼、攒点松果 🌰，把小屋布置成自己喜欢的样子吧！',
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
  function uiState() {
    try { return game.mod?.('ui', { welcomed: false }) || {}; } catch (e) { return {}; }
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
    openBackpack, openSettings, useItem,
    catLabel: (cat) => { const c = catInfo(cat); return `${c[1]} ${c[2]}`; },
    get root() { return root; },
  };
  game.ui = ui;

  // ======================================================================
  // Wiring
  // ======================================================================
  ensureDom();

  game.on?.('coins:change', (d) => { syncHud(); if (d && d.delta) coinFloat(d.delta); if (isOpen('backpack')) refreshBagSoon(); });
  game.on?.('xp:gain', () => syncHud());
  // core already toasts + plays the level-up sound; the HUD only pops the level badge
  game.on?.('level:up', () => syncHud());
  game.on?.('clock:tick', (d) => { gotTick = true; setClock(d); });
  game.on?.('weather:change', (d) => setWeather(d && d.weather));
  game.on?.('scene:enter', (d) => setScene(d && d.id));
  game.on?.('item:add', (d) => {
    if (ready && d && d.id && !isOpen('backpack')) { newIds.add(d.id); setBadge('backpack', newIds.size); }
    if (isOpen('backpack')) refreshBagSoon();
  });
  game.on?.('item:remove', () => { if (isOpen('backpack')) refreshBagSoon(); });

  let acc = 0;
  game.registerSystem?.({
    id: 'ui',
    init() {
      ready = true;
      syncHud();
      setClock(null);
      let w = null;
      try { w = game.clock?.weather?.(); } catch (e) { /* ignore */ }
      setWeather(w);
      setScene(game.scene?.id || game.state?.player?.scene);
      if (!uiState().welcomed) setTimeout(() => showWelcome(false), 800);
    },
    update(dt) {
      acc += dt || 0;
      if (acc < 0.5) return;
      acc = 0;
      syncHud();
      if (!gotTick) setClock(null);
    },
  });
}
