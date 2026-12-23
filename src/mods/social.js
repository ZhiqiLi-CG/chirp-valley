// 啾啾谷 · social — 邻里巷、信箱、好友、留言簿、表情、拍照、公告栏
// 全部内容原创。单机游戏里用“模拟邻居”营造有人居住的社区。

const LW = 44, LH = 24;            // lane 尺寸（格）
const PATH_Y0 = 352, PATH_Y1 = 448; // 街道 px 范围
const FR_T = [0, 10, 30, 60, 100, 160];
const FR_N = ['陌生人', '点头之交', '熟人', '朋友', '好友', '挚友'];

function hash(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const hr = (s) => (hash(s) % 100000) / 100000;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ───────────────────────── 邻居 ─────────────────────────
const NB = [
  { id: 'nb_nuomi', name: '糯米', emoji: '🍡', trait: 'cheery', like: 'food', lvl: 3, look: { body: '#f6c1d3', belly: '#fff3f6', tuft: '#ff7aa8', cheek: '#ff9db8' }, roof: '#e58aa6', wall: '#fff0e6', bio: '总是笑眯眯，做的糯米团子全巷闻名。' },
  { id: 'nb_ali', name: '阿栗', emoji: '🌰', trait: 'gardener', like: 'crop', lvl: 5, look: { body: '#c99a6b', belly: '#f5e3c8', tuft: '#8a4b2a', cheek: '#e8a07a' }, roof: '#a0623a', wall: '#f3e2c0', bio: '园艺狂热者，谁的菜长得好都要凑过去看。' },
  { id: 'nb_xiaoman', name: '小满', emoji: '☁️', trait: 'dreamy', like: 'forage', lvl: 2, look: { body: '#b9d7f5', belly: '#f0f8ff', tuft: '#6fa8e8', cheek: '#f4b6c8' }, roof: '#6f9fd8', wall: '#eef5fb', bio: '爱发呆看云，常把梦话写在明信片上。' },
  { id: 'nb_qinghe', name: '青禾', emoji: '🏃', trait: 'sporty', like: 'fish', lvl: 6, look: { body: '#9fd8a8', belly: '#eefbe9', tuft: '#3fa05a', cheek: '#f0a090' }, roof: '#4e9a62', wall: '#f2f7e6', bio: '每天清晨绕山谷慢跑三圈，精力用不完。' },
  { id: 'nb_momo', name: '墨墨', emoji: '📚', trait: 'bookish', like: 'misc', lvl: 4, look: { body: '#a7a0d8', belly: '#f1eefb', tuft: '#5a4fb0', cheek: '#e6a8c8' }, roof: '#6a5bb4', wall: '#ece8f6', bio: '家里书比家具多，正在写一本《谷里蘑菇图鉴》。' },
  { id: 'nb_jiaoyan', name: '椒盐', emoji: '🥘', trait: 'foodie', like: 'food', lvl: 7, look: { body: '#f2b66b', belly: '#fff0d4', tuft: '#d4651f', cheek: '#f08a6a' }, roof: '#d4803a', wall: '#fbeccf', bio: '嘴巴很刁的美食家，评价过的小摊都想再被评一次。' },
  { id: 'nb_yunshu', name: '云舒', emoji: '🍵', trait: 'shy', like: 'forage', lvl: 3, look: { body: '#d7e3e0', belly: '#f8fffd', tuft: '#8ab4ac', cheek: '#f4b0b0' }, roof: '#78a89f', wall: '#eef7f4', bio: '有点怕生，熟了以后会偷偷塞给你自己烤的茶点。' },
  { id: 'nb_laogui', name: '老桂', emoji: '🍂', trait: 'grumpy', like: 'ore', lvl: 9, look: { body: '#e0b35a', belly: '#fbeec5', tuft: '#9a6a1a', cheek: '#d98a5a' }, roof: '#8f6a2c', wall: '#f1e0b8', bio: '嘴上嫌吵，心里其实最关心每个邻居。' },
  { id: 'nb_beike', name: '贝壳', emoji: '🐚', trait: 'sea', like: 'fish', lvl: 4, look: { body: '#8fdbe0', belly: '#e9fcfc', tuft: '#2aa4b0', cheek: '#f4a8a0' }, roof: '#3aa6b4', wall: '#e8f7f6', bio: '从海边搬来的啾啾，枕头底下总藏着一只海螺。' },
  { id: 'nb_xingchen', name: '星尘', emoji: '🌙', trait: 'owl', like: 'bug', lvl: 5, look: { body: '#6c6fa8', belly: '#d9dbf2', tuft: '#f2d45a', cheek: '#e89ab8' }, roof: '#3f4280', wall: '#d8daf0', bio: '夜猫子，白天打哈欠，晚上才精神抖擞。' },
];
const NBM = Object.fromEntries(NB.map(n => [n.id, n]));
const TRAIT_N = { cheery: '开朗', gardener: '爱种地', dreamy: '爱做梦', sporty: '运动派', bookish: '书虫', foodie: '吃货', shy: '害羞', grumpy: '刀子嘴', sea: '海边来的', owl: '夜猫子' };
const CAT_N = { food: '料理', crop: '作物', forage: '山野采集物', fish: '鱼', ore: '矿石', bug: '小虫', misc: '小玩意' };

const RES = {
  zhen: { name: '榛伯', icon: '👴', title: '镇长' },
  mai: { name: '麦芽姐', icon: '🥖', title: '面包师' },
  du: { name: '老渡', icon: '🎣', title: '渔夫' },
  di: { name: '嘀嘀', icon: '📮', title: '邮差' },
  mu: { name: '苜蓿', icon: '🌼', title: '花匠' },
  deng: { name: '灯芯', icon: '🕯️', title: '守夜人' },
};

// ───────────────────────── 聊天台词（≥80） ─────────────────────────
const LINES = {
  any: ['今天的风闻起来甜甜的。', '谷里的日子真不赖呀。', '{p}，最近过得还好吗？', '我刚想去找你呢！', '啾～啾啾～', '哎，我的松果放哪儿了？', '要不要一起去溜达溜达？', '听说镇上最近有新鲜事。', '邻里巷的篱笆该刷漆啦。', '慢慢来，日子长着呢。', '你的小屋收拾得真漂亮。', '人多热闹，人少清静，都好。', '今天也要元气满满！', '有{p}这样的邻居真好。'],
  morning: ['早安，{p}！', '清晨的露水最适合散步。', '早起的啾啾有虫吃！', '刚烤好的面包香飘了半条巷。', '太阳一出来，浑身都暖了。', '早饭吃了吗？', '今天要去哪儿逛逛？', '清晨的鸟鸣是最好的闹钟。'],
  day: ['中午的阳光晒得羽毛暖烘烘。', '该吃午饭啦，肚子咕咕叫。', '午后最适合打个盹。', '白天长，事情做不完也不急。', '这个点镇上人最多。', '你看天上的云像不像团子？'],
  evening: ['晚霞把整条巷染成橘色了。', '傍晚啦，该收衣服啦。', '回家路上要小心脚下。', '今晚想煮点热乎的。', '夕阳下的谷最好看。', '炊烟升起来了，真有家的味道。', '一天又快过去啦。', '黄昏的风有点凉，披件衣服吧。'],
  night: ['这么晚还没睡呀？', '嘘——小声点，大家都睡了。', '今晚的星星好亮。', '夜里的虫鸣像在唱歌。', '早点休息，明天还有好多事。', '灯还亮着，是谁在熬夜？', '月亮今天特别圆。', '打个哈欠……该回窝啦。'],
  rain: ['下雨啦，快躲躲！', '雨打在屋檐上，沙沙的，真好听。', '这场雨对菜园可是及时雨。', '我的羽毛都湿透了～', '雨天最适合窝在家里读信。', '有人借伞吗？我也没带。', '水洼里能照见自己的呆毛。', '雨后一定会有蘑菇冒出来。'],
  sunny: ['天气真好，适合晒被子。', '大晴天！出去玩吧！', '阳光灿烂，心情也灿烂。', '这样的天气不去钓鱼太可惜。', '晴天的影子短短的，像小蘑菇。', '晒晒太阳，羽毛都蓬松了。', '今天的天蓝得像打翻的颜料。'],
  cloudy: ['阴天也有阴天的好。', '云厚厚的，像一床大棉被。', '说不定一会儿就下雨了。', '阴天不晒，正好干活。', '灰蒙蒙的天，来杯热茶吧。', '云层后面藏着太阳呢。'],
  harvest: ['听说你最近收成不错！', '{p}种的菜又大又水灵呀。', '能分我一个尝尝吗？', '丰收的啾啾走路都带风。', '看你收了那么多，我也想去地里干活了。'],
  fish: ['你钓到鱼啦？好厉害！', '老渡说你最近鱼竿很灵。', '今晚是不是要吃鱼汤？', '下次带我去海边钓鱼吧！', '鱼鳞闪闪的，我都看呆了。'],
  cook: ['谁家在做饭？好香啊！', '听说{p}最近在学做菜。', '做好吃的别忘了邻居哦！', '闻到香味，我口水都要掉了。'],
  level: ['恭喜升级啦，{p}！', '你越来越厉害了！', '谷里又多了一位能手。', '升级了？请客请客！'],
  quest: ['委托都完成啦？真靠谱！', '榛伯一定很满意吧。', '大家都在夸{p}能干呢。'],
  achieve: ['我听说你拿到新成就了！', '{p}的名字都传到巷尾啦。', '了不起，给你点个赞！'],
  friend: ['我们是好朋友，对吧？', '看到{p}就开心。', '有你在，邻里巷更热闹了。', '下次一起野餐吧！', '我家的门永远为你敞开。', '{p}，你是我最信赖的邻居。'],
  stranger: ['你好呀，新来的？', '初次见面，请多关照。', '你就是新搬来的{p}吧？', '有空来我家坐坐。'],
  cheery: ['哈哈，今天也想唱歌！', '笑一笑，十年少！', '团子刚出锅，要不要？', '开心就是最好的调料。'],
  gardener: ['你的土质不错嘛。', '浇水要浇根，别浇叶。', '我的南瓜又胖了一圈。', '种子会记得你的温柔。'],
  dreamy: ['你说云里面有没有住人？', '我昨晚梦到会飞的松果……', '嗯？刚才我说到哪儿了？', '发呆也是一种工作。'],
  sporty: ['跑起来！风会替你让路！', '今天绕谷三圈，完成！', '运动完吃什么都香。', '来，和我比比谁先到桥头！'],
  bookish: ['我在查蘑菇的拉丁名……', '读书使羽毛更顺滑。', '这本书里夹着一片枫叶。', '嘘，我正在构思下一章。'],
  foodie: ['这味道，层次丰富！', '盐放少了，差一点火候。', '你知道松露炒蛋的秘诀吗？', '好吃的东西不会辜负任何人。'],
  shy: ['那、那个……你好……', '我……我给你带了点茶点。', '你不介意我在旁边坐会儿吧？', '今天说了好多话，累啦。'],
  grumpy: ['哼，吵死了……不过来得正好。', '年轻啾啾就是闲不住。', '别站我花圃上！算了，站吧。', '喏，拿着，别说是我给的。'],
  sea: ['海风的味道我最熟悉。', '我家那只海螺，能听到浪声。', '潮水涨了，鱼也肥了。', '谷里的河也很温柔呢。'],
  owl: ['呵——欠……白天真刺眼。', '夜里的萤火虫才是主角。', '我的作息，只和月亮有关。', '半夜来找我，我肯定醒着。'],
};

// ───────────────────────── 信件模板（≥30） ─────────────────────────
// k: 'n' 邻居 / 'r' 居民；g 附件礼物；q 请求；c 选项 [标签, 友谊, 回复]
const MAIL_TPL = [
  { k: 'n', s: '早安问候', b: '{p}，早啊！今天我家向日葵又高了一截，开得像小太阳。有空来看看吧，我在门口等你。——{n}', c: [['回信：马上就去！', 2, '你回了信，{n}在门口高兴得原地转圈。'], ['回信：忙完再去～', 1, '{n}回复：不急不急，花不会跑。']] },
  { k: 'n', s: '借你一句晚安', b: '昨晚的月亮特别圆，我坐在屋顶上想起了你。睡前给你写几句：愿你今天的梦里全是松果。——{n}', g: { item: 'soc_postcard', n: 1 }, c: [['回：你也做个好梦', 2, '{n}把你的回信压在枕头底下。'], ['回：哈哈，谢谢', 1, '{n}收到回信，笑了一整天。']] },
  { k: 'n', s: '多出来的曲奇', b: '我烤曲奇烤过头了，多出来一大盘！吃不完就浪费了，给你寄几块尝尝，趁热（寄到时已经凉了）。——{n}', g: { item: 'soc_cookie', n: 2 }, c: [['回：很好吃！', 2, '{n}说下次再多烤一点。'], ['回：下次分我一整盘', 1, '{n}回信：贪心鬼！不过……好吧。']] },
  { k: 'n', s: '想请你帮个忙', b: '最近家里来了好多客人，食材不太够。你方便的话，能给我一些{cat}吗？我会好好答谢你的。——{n}', q: { cat: 'food', n: 2, coins: 60, fr: 4 }, c: [['回：我尽量准备', 1, '{n}回信：太感谢了，我等你！'], ['回：抱歉，这几天不行', 0, '{n}回信：没关系，下次再说。']] },
  { k: 'n', s: '菜园丰收啦', b: '今年的菜园特别争气！想请你帮我尝尝，顺便给点建议。送你一点小心意。——{n}', g: { coins: 40 }, c: [['回：改天去取经', 2, '{n}拍着翅膀说：随时欢迎！'], ['回：恭喜恭喜', 1, '{n}回信里画了个笑脸。']] },
  { k: 'n', s: '雨天读信', b: '窗外下着雨，我坐在窗边读你上次的信。雨天适合想念朋友，也适合煮热茶。你那边下雨了吗？——{n}', c: [['回：下了，正在喝茶', 2, '{n}说：那我们隔着雨一起喝吧。'], ['回：这边晴天', 1, '{n}回信：那把晴天分我一点！']] },
  { k: 'n', s: '请教钓鱼', b: '听说你钓鱼很厉害，我总是空手而归。能给我带几条鱼，让我研究一下它们的脾气吗？——{n}', q: { cat: 'fish', n: 2, coins: 80, fr: 4 }, c: [['回：包在我身上', 2, '{n}把你写进了今天的日记。'], ['回：先练习一下吧', 1, '{n}说：好吧，我继续练。']] },
  { k: 'n', s: '一起去赏花？', b: '这周末山路上的野花要开了，约你一起走走。不用带吃的，我准备了三明治。——{n}', g: { item: 'soc_flower', n: 1 }, c: [['回：好呀，周末见', 3, '{n}高兴得把花插满了窗台。'], ['回：这次不了', 0, '{n}回信：那下次吧，花等你。']] },
  { k: 'n', s: '丢了一只袜子', b: '谁看见我的格子袜子了吗？晾衣绳上少了一只。如果你在路上看到，别告诉我是被风带走的。——{n}', c: [['回：我帮你留意', 2, '{n}回信：你真是个好邻居！'], ['回：也许在树上', 1, '{n}抬头望树，果然……']] },
  { k: 'n', s: '深夜的灵感', b: '凌晨三点我突然想到一个绝妙的主意，可是第二天就忘了。你说，写信是不是就是为了把灵感抓住？——{n}', g: { coins: 25 }, c: [['回：把想法也寄给我', 2, '{n}回信：下次一定先写下来！'], ['回：先睡觉吧', 1, '{n}打了个哈欠，回信里只有一个“睡”字。']] },
  { k: 'n', s: '采蘑菇的季节', b: '雨后林子里的蘑菇冒头啦！我数了数，正好缺{cat}配汤。你要是路过森林，帮我带点好吗？——{n}', q: { cat: 'forage', n: 3, coins: 90, fr: 5 }, c: [['回：好，我去采', 2, '{n}开心地烧水等你。'], ['回：下次吧', 0, '{n}回信：没事，我去看看别的。']] },
  { k: 'n', s: '谢谢你上次的陪伴', b: '那天你陪我聊到很晚，我觉得心里舒坦多了。这是我的一点心意，别嫌小。——{n}', g: { item: 'soc_flower', n: 1 }, c: [['回：随时找我', 3, '{n}把你的回信读了三遍。'], ['回：没什么', 1, '{n}笑了：你总是这样谦虚。']] },
  { k: 'n', s: '小小的比赛', b: '我和邻居们打赌，谁能先收成十颗番茄谁就请吃饭。你要不要也参加？输了也有安慰奖！——{n}', g: { coins: 30 }, c: [['回：算我一个！', 2, '{n}把你的名字写在了赌单上。'], ['回：我当裁判吧', 1, '{n}回信：也行，你最公正。']] },
  { k: 'n', s: '夜市的传闻', b: '听说镇上要办夜市，有人说看到灯笼已经在挂了。我们一起去逛吧，我请客买糖葫芦。——{n}', g: { item: 'soc_cookie', n: 1 }, c: [['回：一言为定', 2, '{n}回信画了一串糖葫芦。'], ['回：到时再说', 1, '{n}回信：那我先去占位。']] },
  { k: 'n', s: '请你尝尝新菜', b: '我研究了一道新菜，可是不确定好不好吃。想请你帮我试吃，顺便带点{cat}给我当食材？——{n}', q: { cat: 'crop', n: 3, coins: 70, fr: 4 }, c: [['回：没问题', 2, '{n}说：试吃官请就位！'], ['回：我不太会评价', 1, '{n}回信：不用评价，吃得开心就行。']] },
  { k: 'n', s: '屋顶上的星星', b: '昨晚我爬到屋顶数星星，数到一百就睡着了。早上醒来发现自己还在屋顶上，猫都笑我。——{n}', c: [['回：下次叫我一起', 2, '{n}回信：好，我准备两条毯子。'], ['回：注意安全', 1, '{n}回信：放心，我有降落伞（假的）。']] },
  { k: 'n', s: '你的名字在巷子里很响', b: '大家都在夸你勤快，说谷里有了你，连云都懒得偷懒。我也是你的粉丝！——{n}', g: { coins: 35 }, c: [['回：脸红了', 2, '{n}回信：脸红的啾啾最可爱。'], ['回：大家都很棒', 1, '{n}回信：你呀，就是太谦虚。']] },
  { k: 'n', s: '换一换', b: '我整理屋子时翻出一张用不上的明信片，想送给你。写字的时候别忘了我。——{n}', g: { item: 'soc_postcard', n: 2 }, c: [['回：收到，会好好用', 2, '{n}回信：太好了！'], ['回：谢谢你', 1, '{n}回信：不客气。']] },
  { k: 'r', who: 'zhen', s: '镇长的欢迎信', b: '亲爱的{p}：欢迎来到啾啾谷。这里的日子慢，但每一天都有新鲜事。种菜、钓鱼、逛集市，或者去邻里巷串门——都由你定。落脚后，别忘了常看信箱。——榛伯', g: { coins: 100, item: 'soc_postcard', n: 3 }, c: [['回：谢谢镇长，我会好好生活', 2, '榛伯满意地点了点头。']] },
  { k: 'r', who: 'zhen', s: '全镇公告', b: '本周镇上设有社区目标，大家共同努力，达成后人人有奖。邻里巷公告栏上写着进度，别忘了出份力。——榛伯', g: { coins: 50 }, c: [['回：我会参加', 2, '榛伯说：有你在，我就放心了。'], ['回：量力而行', 1, '榛伯回信：量力而行，最好。']] },
  { k: 'r', who: 'mai', s: '面包房的新品', b: '{p}，今天试做了蜂蜜小面包，松软得像云朵。放凉了怕不好吃，先寄两个给你尝鲜！——麦芽姐', g: { item: 'soc_cookie', n: 2 }, c: [['回：太好吃了', 2, '麦芽姐开心地多揉了一炉面团。'], ['回：下次我来买', 1, '麦芽姐回信：欢迎光临！']] },
  { k: 'r', who: 'mai', s: '小麦快用完了', b: '最近订单爆满，面粉用得飞快。你要是有多余的{cat}，我可以用面包跟你换。——麦芽姐', q: { cat: 'crop', n: 3, coins: 100, fr: 3 }, c: [['回：我找找', 1, '麦芽姐回信：谢谢你！'], ['回：这次没有', 0, '麦芽姐回信：没事，下次吧。']] },
  { k: 'r', who: 'du', s: '老渡的鱼汛预报', b: '昨天河口鱼群拐了弯，明早应该会往上游走。想钓大鱼的话，趁早。——老渡', g: { coins: 30 }, c: [['回：谢谢情报', 2, '老渡摸摸胡子：年轻人懂事。'], ['回：我睡到自然醒', 1, '老渡笑：那就只能钓到梦了。']] },
  { k: 'r', who: 'du', s: '鱼不够卖了', b: '我这几天收获太少，集市上怕是要断货。你要是手里有{cat}，可以给我先垫上，价钱好商量。——老渡', q: { cat: 'fish', n: 3, coins: 120, fr: 4 }, c: [['回：给你留着', 2, '老渡拍拍胸脯：回头请你喝鱼汤！'], ['回：这次不方便', 0, '老渡回信：好说好说。']] },
  { k: 'r', who: 'di', s: '邮差嘀嘀的碎碎念', b: '今天跑了一百二十趟，翅膀酸得像面条。幸好有你们的信，每一封我都舍不得压皱。——嘀嘀', g: { item: 'soc_postcard', n: 2 }, c: [['回：辛苦了，请你吃点心', 2, '嘀嘀回信：我会在路上啃一口。'], ['回：慢慢来', 1, '嘀嘀回信：嗯嗯，我会的。']] },
  { k: 'r', who: 'di', s: '想学写诗', b: '送信送久了，我也想自己写点什么。你觉得“风吹过信箱，像一声轻轻的啾”算诗吗？——嘀嘀', c: [['回：算，而且很棒', 2, '嘀嘀把这句话抄在了帽檐里。'], ['回：再改改会更好', 1, '嘀嘀回信：我再想想。']] },
  { k: 'r', who: 'mu', s: '花匠的邀约', b: '花坛新开了一批郁金香，颜色是我自己调出来的。来看看吧，也许会送你一束。——苜蓿', g: { item: 'soc_flower', n: 1 }, c: [['回：马上就去', 2, '苜蓿提前把花束扎好了。'], ['回：下次路过', 1, '苜蓿回信：我随时都在。']] },
  { k: 'r', who: 'mu', s: '求花材', b: '婚礼的花篮还差一些{cat}做配色，你要是有，能不能匀给我？价钱不亏你。——苜蓿', q: { cat: 'forage', n: 2, coins: 85, fr: 3 }, c: [['回：给你送去', 2, '苜蓿回信：太好了！'], ['回：暂时没有', 0, '苜蓿回信：没关系。']] },
  { k: 'r', who: 'deng', s: '守夜人手记', b: '夜里的谷很安静，我提着灯走一圈，路过你家时，窗口的光暖暖的。谢谢你让这条路不那么黑。——灯芯', g: { coins: 40 }, c: [['回：辛苦了，早点休息', 2, '灯芯回信：好的，天亮就睡。'], ['回：夜里注意安全', 1, '灯芯回信：放心。']] },
  { k: 'r', who: 'deng', s: '萤火虫的消息', b: '今夜后山有萤火虫成群。想看的话，带上外套，十点左右最合适。——灯芯', c: [['回：我一定去', 2, '灯芯回信：那就后山见。'], ['回：下次吧', 0, '灯芯回信：萤火虫明年也会来。']] },
  { k: 'r', who: 'zhen', s: '来自镇长的感谢', b: '最近谷里的大家都在传你的好话：热心、勤快、爱笑。我替全镇向你道谢。附上一点小心意。——榛伯', g: { coins: 80, item: 'soc_flower', n: 1 }, c: [['回：这是我应该做的', 2, '榛伯笑着在日记里写下了你的名字。']] },
  { k: 'n', s: '草莓味的晚霞', b: '晚霞今天是草莓色的，我拍不下来，只能写给你。等你有空，我们一起坐在门口看吧。——{n}', c: [['回：好，我带点心', 2, '{n}回信：太好了，我会泡茶。'], ['回：写得真美', 1, '{n}回信：因为你读得认真。']] },
  { k: 'n', s: '新学的小曲', b: '我学会了一首新曲子，会唱三种调。要是你想听，我可以在巷口给你唱一遍。——{n}', g: { coins: 20 }, c: [['回：我想听', 2, '{n}清了清嗓子，信里画了个麦克风。'], ['回：下次吧', 1, '{n}回信：那我再练练。']] },
];

const GUEST_TPL = [
  '路过你家，窗台上的花真好看！', '来串门没遇见你，留个爪印～', '今天的天气适合散步，下次一起？', '你的小屋闻起来有饼干味。',
  '我把一朵小野花夹在这页里，送你。', '你家门口的灯该换灯泡啦（开玩笑的）。', '改天教我种那种大萝卜吧！', '听说你最近很忙，注意休息哦。',
  '我来过啦，下次带茶点！', '刚在你家院外坐了一会儿，真舒服。', '你家的风景比我家好，嫉妒。', '谢谢你上次的帮忙，一直记着。',
  '路过，顺便夸夸你：你是个很棒的邻居。', '今晚想借你家的月光！', '你的留言簿封面好可爱。', '我画了一只小鸟，就是你！（不太像）',
  '下雨了，希望你没淋着。', '早起看见你家烟囱冒烟，真好。', '你家的篱笆被我偷偷摸了一下，软软的。', '今天特别想念你。',
  '邻里巷的大家都在说你的好话。', '留个言：明天我家有新烤的点心！', '“到此一游”，签名：我。', '请你吃我家刚摘的果子，放在门口了。',
];

// ───────────────────────── 公告栏目标池 ─────────────────────────
const GOAL_POOL = [
  { id: 'harvest', ev: 'crop:harvest', label: '全镇本周收获 {t} 颗作物', target: 200, icon: '🌾', sim: 0.68 },
  { id: 'fish', ev: 'fish:catch', label: '全镇本周钓起 {t} 条鱼', target: 60, icon: '🐟', sim: 0.66 },
  { id: 'forage', ev: 'forage:pick', label: '全镇本周采集 {t} 份山野物', target: 120, icon: '🍄', sim: 0.64 },
  { id: 'cook', ev: 'cook:done', label: '全镇本周烹饪 {t} 道菜', target: 70, icon: '🍲', sim: 0.62 },
  { id: 'bug', ev: 'bug:catch', label: '全镇本周捕捉 {t} 只小虫', target: 50, icon: '🦋', sim: 0.62 },
  { id: 'ore', ev: 'ore:mine', label: '全镇本周挖到 {t} 块矿石', target: 60, icon: '⛏️', sim: 0.64 },
];

const EMOTES = [['👋', '打招呼'], ['😄', '开心'], ['❤️', '喜欢'], ['😢', '难过'], ['😴', '困了'], ['🎵', '哼歌'], ['💪', '加油'], ['❓', '疑惑']];

// ───────────────────────── install ─────────────────────────
export default function install(game) {
  const dflt = {
    fr: {}, mail: [], mailSeq: 0, used: [], pending: [], guest: [], helped: {}, talked: {}, giftDay: {},
    board: { week: -1, goals: [], claimed: {} }, lastDay: 0, welcome: false, emotes: 0, photos: 0, visitedLane: false, gcount: 0,
  };
  let S = null;
  const st = () => (S || (S = game.mod('social', dflt)));
  const pn = () => game.state?.player?.name || '小啾';
  const day = () => game.state?.time?.day || 1;
  const fill = (s, n) => String(s).replaceAll('{p}', pn()).replaceAll('{n}', n || '');

  // 自定义物品
  [
    { id: 'soc_postcard', name: '明信片', icon: '💌', desc: '邻居们喜欢收到的手写明信片。', cat: 'misc', buy: null, sell: 15, shop: null },
    { id: 'soc_flower', name: '友谊花束', icon: '💐', desc: '一小束邻里巷的花，送人最合适。', cat: 'misc', buy: null, sell: 30, shop: null },
    { id: 'soc_cookie', name: '邻居曲奇', icon: '🍪', desc: '邻居亲手烤的曲奇，酥酥的。', cat: 'food', buy: null, sell: 20, shop: null },
  ].forEach(d => game.items?.define?.(d));

  // ── 友谊 ──
  function frLevel(id) { const p = st().fr[id] || 0; let l = 0; for (let i = 0; i < FR_T.length; i++) if (p >= FR_T[i]) l = i; return l; }
  function nbLevel(nb) { return Math.min(40, nb.lvl + Math.floor((day() - 1) / 4)); }
  function addFr(id, n) {
    if (!n) return;
    const before = frLevel(id);
    st().fr[id] = Math.max(0, (st().fr[id] || 0) + n);
    const after = frLevel(id);
    const nb = NBM[id];
    if (nb && after > before) {
      game.ui?.toast?.(`你和 ${nb.name} 成为了「${FR_N[after]}」！`, { icon: '💞' });
      game.audio?.sfx?.('success');
      if (after >= 2) pushMail({ nbId: id, fromName: nb.name, icon: nb.emoji, subject: `友谊升级：${FR_N[after]}`, body: `${pn()}，我觉得我们现在已经是${FR_N[after]}啦！一点小礼物，请收下。——${nb.name}`, gift: { coins: 20 * after, item: after >= 3 ? 'soc_flower' : 'soc_postcard', n: 1 }, c: [] }, true);
    }
    updateBadges();
  }

  // ── 信箱 ──
  function pushMail(m, silent) {
    const s = st();
    const rec = Object.assign({ id: ++s.mailSeq, day: day(), read: false, claimed: false, replied: -1, done: false, gift: null, q: null, c: [] }, m);
    s.mail.unshift(rec);
    while (s.mail.length > 40) {
      let i = -1;
      for (let k = s.mail.length - 1; k >= 0; k--) { const x = s.mail[k]; if (x.read && (!x.gift || x.claimed) && (!x.q || x.done)) { i = k; break; } }
      s.mail.splice(i < 0 ? s.mail.length - 1 : i, 1);
    }
    if (!silent) { game.ui?.toast?.(`收到来自 ${rec.fromName} 的信`, { icon: '✉️' }); game.audio?.sfx?.('pop'); }
    updateBadges();
    return rec;
  }
  function mailFromTpl(t) {
    let who, nbId = null;
    if (t.k === 'n') {
      const ws = NB.map(n => 1 + (st().fr[n.id] || 0) / 20);
      let r = Math.random() * ws.reduce((a, b) => a + b, 0), nb = NB[0];
      for (let i = 0; i < NB.length; i++) { r -= ws[i]; if (r <= 0) { nb = NB[i]; break; } }
      who = { name: nb.name, icon: nb.emoji }; nbId = nb.id;
    } else { const r = RES[t.who]; who = { name: r.name, icon: r.icon }; nbId = 'res_' + t.who; }
    const cat = t.q ? CAT_N[t.q.cat] : '';
    const sub = (s) => fill(s, who.name).replaceAll('{cat}', cat);
    return {
      nbId, fromName: who.name, icon: who.icon, subject: t.s, body: sub(t.b),
      gift: t.g ? Object.assign({}, t.g) : null,
      q: t.q ? Object.assign({}, t.q) : null,
      c: (t.c || []).map(x => ({ l: x[0], fr: x[1], r: sub(x[2]) })),
    };
  }
  function dailyMail() {
    const s = st();
    const pool = MAIL_TPL.map((t, i) => i).filter(i => !s.used.includes(i));
    const n = 1 + (Math.random() < 0.4 ? 1 : 0);
    for (let k = 0; k < n && pool.length; k++) {
      const j = Math.floor(Math.random() * pool.length); const idx = pool.splice(j, 1)[0];
      s.used.push(idx); if (s.used.length > 16) s.used.shift();
      pushMail(mailFromTpl(MAIL_TPL[idx]));
    }
    const d = day();
    s.pending = s.pending.filter(p => {
      if (p.day > d) return true;
      const nb = NBM[p.id]; if (!nb) return false;
      pushMail({ nbId: nb.id, fromName: nb.name, icon: nb.emoji, subject: '谢谢你的礼物', body: `${pn()}，收到你送的${p.item}啦，真的很开心！这几天一直在摆弄它。——${nb.name}`, gift: Math.random() < 0.5 ? { coins: 15 + p.pts * 3 } : null, c: [['回：喜欢就好', 1, `${nb.name}笑着把你的回信贴在了墙上。`]].map(x => ({ l: x[0], fr: x[1], r: x[2] })) });
      return false;
    });
  }
  function unreadCount() { return st().mail.filter(m => !m.read || (m.gift && !m.claimed)).length; }
  function claimGift(m) {
    if (!m.gift || m.claimed) return;
    m.claimed = true;
    const g = m.gift;
    if (g.coins) game.coins?.add?.(g.coins);
    if (g.item) game.inv?.add?.(g.item, g.n || 1);
    game.audio?.sfx?.('coin');
    const it = g.item ? game.items?.get?.(g.item) : null;
    game.ui?.toast?.(`领取了附件：${g.coins ? '🌰' + g.coins + ' ' : ''}${it ? (it.icon + it.name + '×' + (g.n || 1)) : ''}`, { icon: '🎁' });
    updateBadges();
  }
  function catItems(cat) { return (game.inv?.list?.() || []).filter(x => x.def?.cat === cat && x.count > 0); }
  function fulfilRequest(m) {
    const q = m.q; if (!q || m.done) return false;
    const items = catItems(q.cat);
    if (items.reduce((a, b) => a + b.count, 0) < q.n) { game.ui?.toast?.(`还差一些${CAT_N[q.cat]}，需要 ${q.n} 份`, { icon: '📦' }); return false; }
    let need = q.n;
    for (const it of items) { while (need > 0 && game.inv.count(it.id) > 0) { game.inv.remove(it.id, 1); need--; } if (need <= 0) break; }
    m.done = true;
    game.coins?.add?.(q.coins); game.addXp?.(10);
    if (NBM[m.nbId]) addFr(m.nbId, q.fr);
    game.audio?.sfx?.('success');
    game.ui?.toast?.(`帮到了 ${m.fromName}！获得 🌰${q.coins}`, { icon: '🤝' });
    updateBadges();
    return true;
  }

  // ── 送礼 ──
  function giveGift(nb, itemId) {
    if (!game.inv?.remove?.(itemId, 1)) return;
    const def = game.items?.get?.(itemId) || { name: itemId, icon: '🎁', cat: 'misc', sell: 0 };
    const d = day(); const gd = st().giftDay[nb.id] || (st().giftDay[nb.id] = { d: 0, n: 0 });
    if (gd.d !== d) { gd.d = d; gd.n = 0; }
    gd.n++;
    let pts = 2 + (def.cat === nb.like ? 4 : 0) + Math.min(6, Math.floor((def.sell || 0) / 25));
    if (gd.n > 1) pts = Math.max(1, Math.floor(pts / 2));
    if (gd.n > 4) pts = 0;
    const loved = def.cat === nb.like;
    addFr(nb.id, pts);
    game.emit?.('npc:gift', { npcId: nb.id, itemId });
    game.audio?.sfx?.('pop');
    game.ui?.toast?.(`${nb.name}${loved ? '超喜欢' : '收下了'}${def.icon || ''}${def.name}（友谊 +${pts}）`, { icon: loved ? '💖' : '🎁' });
    emote_fx_for(nb, loved ? '💖' : '😊');
    if (Math.random() < (loved ? 0.7 : 0.35)) st().pending.push({ day: day() + 1, id: nb.id, item: def.name, pts });
    gd.last = Date.now();
  }
  function giftPicker(container, getNb, onDone) {
    container.innerHTML = '';
    const nb = getNb();
    if (!nb) { container.appendChild(el('div', 'cv-muted', '先选一位邻居吧。')); return; }
    container.appendChild(el('div', 'cv-muted', `${nb.name} 喜欢：${CAT_N[nb.like] || '小玩意'}。背包里的物品每件送出 1 个。`));
    const list = game.inv?.list?.() || [];
    if (!list.length) container.appendChild(el('div', 'cv-muted', '背包空空如也。'));
    const grid = el('div', 'cv-grid social-grid');
    list.forEach(it => {
      const c = el('div', 'cv-item social-gift-item');
      c.appendChild(el('div', 'social-gi-icon', it.def?.icon || '🎁'));
      c.appendChild(el('div', 'social-gi-name', `${it.def?.name || it.id} ×${it.count}`));
      if (it.def?.cat === nb.like) c.appendChild(el('div', 'social-gi-like', '💖 TA喜欢'));
      c.onclick = () => { giveGift(nb, it.id); if (onDone) onDone(); else giftPicker(container, getNb, onDone); };
      grid.appendChild(c);
    });
    container.appendChild(grid);
  }
  function openGiftPanel(nb) {
    game.ui?.openPanel?.({ id: 'social_gift', title: `送礼物给 ${nb.name}`, width: 460, render(body) { giftPicker(body, () => nb); } });
  }

  // ── DOM 小工具 ──
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, cls, fn) { const b = el('button', 'cv-btn ' + (cls || ''), label); b.onclick = fn; return b; }

  // ── 好友/公告/留言簿 ──
  function visitingNow(nb) { return isVisiting(nb); }
  function bar(p) { const b = el('div', 'cv-bar'); const i = document.createElement('i'); i.style.width = Math.round(p * 100) + '%'; b.appendChild(i); return b; }
  function frProgress(id) { const l = frLevel(id); const p = st().fr[id] || 0; if (l >= FR_T.length - 1) return 1; return (p - FR_T[l]) / (FR_T[l + 1] - FR_T[l]); }

  let commBody = null, commTab = 'friends';
  function openCommunity(tab) {
    if (tab) commTab = tab;
    game.ui?.openPanel?.({ id: 'social_comm', title: '邻里社区', width: 620, render(body) { commBody = body; renderComm(); }, onClose() { commBody = null; } });
  }
  function renderComm() {
    const body = commBody; if (!body) return;
    body.innerHTML = '';
    const tabs = el('div', 'cv-tabs');
    [['friends', '👥 好友'], ['board', '📋 公告栏'], ['guest', '📖 留言簿'], ['me', '🏅 我的']].forEach(([k, t]) => {
      const x = el('div', 'cv-tab' + (commTab === k ? ' active' : ''), t); x.onclick = () => { commTab = k; renderComm(); }; tabs.appendChild(x);
    });
    body.appendChild(tabs);
    const box = el('div', 'social-box'); body.appendChild(box);
    if (commTab === 'friends') renderFriends(box);
    else if (commTab === 'board') renderBoard(box);
    else if (commTab === 'guest') renderGuest(box);
    else renderMe(box);
  }
  function portraitCanvas(look, emoji) {
    const c = document.createElement('canvas'); c.width = 56; c.height = 60; c.className = 'social-portrait';
    const x = c.getContext('2d');
    if (game.art?.drawChirp) { try { game.art.drawChirp(x, 28, 56, look, { dir: 'down', frame: 0, scale: 1 }); return c; } catch (e) { /* fall through */ } }
    x.font = '36px sans-serif'; x.textAlign = 'center'; x.fillText(emoji, 28, 44); return c;
  }
  function renderFriends(box) {
    box.appendChild(el('div', 'cv-muted', `邻里巷共有 ${NB.length} 位邻居。和他们聊天、送礼、帮忙浇水都能增进友谊。`));
    NB.forEach(nb => {
      const lv = frLevel(nb.id);
      const row = el('div', 'cv-card social-friend');
      row.appendChild(portraitCanvas(nb.look, nb.emoji));
      const mid = el('div', 'social-fmid');
      mid.appendChild(el('div', 'social-fname', `${nb.emoji} ${nb.name}  Lv.${nbLevel(nb)}  · ${TRAIT_N[nb.trait]}`));
      mid.appendChild(el('div', 'cv-muted', nb.bio));
      mid.appendChild(el('div', 'social-flv', `${FR_N[lv]} （${st().fr[nb.id] || 0}${lv < FR_T.length - 1 ? '/' + FR_T[lv + 1] : ' 已满'}）· ${locationText(nb)}`));
      mid.appendChild(bar(frProgress(nb.id)));
      row.appendChild(mid);
      const act = el('div', 'social-fact');
      act.appendChild(btn('🎁 送礼', '', () => openGiftPanel(nb)));
      act.appendChild(btn('✉️ 写信', '', () => { st().pending.push({ day: day() + 1, id: nb.id, item: '问候', pts: 1 }); addFr(nb.id, st().talked['l' + nb.id] === day() ? 0 : 1); st().talked['l' + nb.id] = day(); game.ui?.toast?.('信已寄出，明天会有回音', { icon: '✉️' }); }));
      row.appendChild(act);
      box.appendChild(row);
    });
    const go = btn('🏘️ 前往邻里巷', 'primary', () => { game.ui?.closePanel?.('social_comm'); game.gotoScene?.('lane'); });
    box.appendChild(go);
  }
  function locationText(nb) {
    const mm = game.state?.time?.minutes || 0;
    if (isAsleep(nb, mm)) return '💤 休息中';
    return isVisiting(nb) ? '🏙️ 在镇上逛街' : '🏘️ 在邻里巷';
  }
  function renderBoard(box) {
    const b = st().board;
    box.appendChild(el('div', 'social-h', `📋 本周社区目标（第 ${b.week + 1} 周）`));
    box.appendChild(el('div', 'cv-muted', '全镇邻居与你一起努力，达成后每位参与者都能领奖。你至少要出 5% 的力才算参与。'));
    b.goals.forEach(g => {
      const total = g.you + Object.values(g.nb).reduce((a, c) => a + c, 0);
      const done = total >= g.target; const claimed = !!b.claimed[g.id];
      const card = el('div', 'cv-card social-goal');
      card.appendChild(el('div', 'social-gtitle', `${g.icon} ${g.label.replace('{t}', g.target)}`));
      const wrap = el('div', 'social-stack');
      const you = el('i', 'social-you'); you.style.width = Math.min(100, g.you / g.target * 100) + '%';
      const oth = el('i', 'social-oth'); oth.style.width = Math.min(100 - Math.min(100, g.you / g.target * 100), (total - g.you) / g.target * 100) + '%';
      wrap.appendChild(you); wrap.appendChild(oth); card.appendChild(wrap);
      card.appendChild(el('div', 'cv-muted', `总进度 ${total}/${g.target} · 你贡献 ${g.you}（${Math.round(g.you / g.target * 100)}%）`));
      const top = Object.entries(g.nb).sort((a, c) => c[1] - a[1]).slice(0, 4).map(([id, n]) => `${NBM[id]?.emoji || ''}${NBM[id]?.name || id} ${n}`).join('　');
      card.appendChild(el('div', 'cv-muted', '邻居贡献榜：' + (top || '暂无')));
      const reward = `奖励：🌰${g.reward.coins} + ${game.items?.get?.('soc_flower')?.icon || '💐'}×${g.reward.n} + ${g.reward.xp}经验`;
      card.appendChild(el('div', 'social-reward', reward));
      if (claimed) card.appendChild(el('div', 'social-ok', '✅ 已领取'));
      else if (done) {
        const can = g.you >= Math.ceil(g.target * 0.05);
        const bt = btn(can ? '🎁 领取共享奖励' : '🔒 还需要你出一份力', can ? 'primary' : '', () => { if (can) claimBoard(g); });
        card.appendChild(bt);
      }
      box.appendChild(card);
    });
    if (!b.goals.length) box.appendChild(el('div', 'cv-muted', '暂无目标。'));
  }
  function claimBoard(g) {
    const b = st().board; if (b.claimed[g.id]) return;
    b.claimed[g.id] = true;
    game.coins?.add?.(g.reward.coins); game.addXp?.(g.reward.xp); game.inv?.add?.('soc_flower', g.reward.n);
    NB.forEach(nb => addFr(nb.id, 1));
    game.audio?.sfx?.('levelup'); game.ui?.toast?.('社区目标达成！全镇一起庆祝', { icon: '🎉' });
    renderComm(); updateBadges();
  }
  function renderGuest(box) {
    const s = st();
    box.appendChild(el('div', 'social-h', '📖 家门口的留言簿'));
    box.appendChild(el('div', 'cv-muted', '邻居们路过时留下的字条。读到新留言会增进一点友谊。'));
    if (!s.guest.length) box.appendChild(el('div', 'cv-muted', '还没有人留言，明天再来看看。'));
    let bonus = 0;
    s.guest.forEach(n => {
      const nb = NBM[n.id];
      const c = el('div', 'cv-card social-note' + (n.seen ? '' : ' fresh'));
      c.appendChild(el('div', 'social-nh', `${nb?.emoji || '🐦'} ${nb?.name || '访客'} · 第 ${n.day} 天${n.seen ? '' : '  🆕'}`));
      c.appendChild(el('div', '', n.text));
      box.appendChild(c);
      if (!n.seen) { n.seen = true; bonus++; if (nb) addFr(nb.id, 1); }
    });
    if (bonus) { game.audio?.sfx?.('pop'); updateBadges(); }
  }
  function renderMe(box) {
    const s = st();
    box.appendChild(el('div', 'social-h', '🏅 我的社交记录'));
    const best = NB.slice().sort((a, b) => (s.fr[b.id] || 0) - (s.fr[a.id] || 0))[0];
    [
      `最好的朋友：${best.emoji}${best.name}（${FR_N[frLevel(best.id)]}）`,
      `好友以上（友谊 ≥ 4 级）：${NB.filter(n => frLevel(n.id) >= 4).length} / ${NB.length}`,
      `收到的信件：${s.mailSeq} 封`, `使用表情：${s.emotes} 次`, `拍照：${s.photos} 张`, `帮邻居浇水：${Object.keys(s.helped).length} 家今日/曾经`,
    ].forEach(t => box.appendChild(el('div', 'cv-card', t)));
    box.appendChild(btn('😊 打开表情轮盘 (Q)', '', () => openEmote()));
    box.appendChild(btn('📷 进入拍照模式 (P)', '', () => { game.ui?.closePanel?.(); enterPhoto(); }));
  }

  // ── 邮箱面板 ──
  let mailBody = null, mailTab = 'in', mailSel = null, giftTo = null;
  function openMail() {
    game.ui?.openPanel?.({ id: 'social_mail', title: '✉️ 信箱', width: 560, render(body) { mailBody = body; renderMail(); }, onClose() { mailBody = null; mailSel = null; } });
  }
  function renderMail() {
    const body = mailBody; if (!body) return;
    body.innerHTML = '';
    const tabs = el('div', 'cv-tabs');
    [['in', '📥 收件箱'], ['send', '🎁 寄礼物']].forEach(([k, t]) => { const x = el('div', 'cv-tab' + (mailTab === k ? ' active' : ''), t); x.onclick = () => { mailTab = k; mailSel = null; renderMail(); }; tabs.appendChild(x); });
    body.appendChild(tabs);
    const box = el('div', 'social-box'); body.appendChild(box);
    if (mailTab === 'send') {
      const chips = el('div', 'social-chips');
      NB.forEach(nb => { const c = el('div', 'social-chip' + (giftTo === nb.id ? ' on' : ''), nb.emoji + nb.name); c.onclick = () => { giftTo = nb.id; renderMail(); }; chips.appendChild(c); });
      box.appendChild(chips);
      const area = el('div'); box.appendChild(area);
      giftPicker(area, () => NBM[giftTo], () => renderMail());
      return;
    }
    if (mailSel != null) {
      const m = st().mail.find(x => x.id === mailSel);
      if (!m) { mailSel = null; return renderMail(); }
      m.read = true; updateBadges();
      box.appendChild(btn('← 返回', '', () => { mailSel = null; renderMail(); }));
      const card = el('div', 'cv-card social-letter');
      card.appendChild(el('div', 'social-lh', `${m.icon} ${m.subject}`));
      card.appendChild(el('div', 'cv-muted', `来自 ${m.fromName} · 第 ${m.day} 天`));
      card.appendChild(el('div', 'social-lb', m.body));
      box.appendChild(card);
      if (m.gift) {
        const it = m.gift.item ? game.items?.get?.(m.gift.item) : null;
        const ac = el('div', 'cv-card social-att', `📎 附件：${m.gift.coins ? '🌰' + m.gift.coins + '  ' : ''}${it ? it.icon + it.name + '×' + (m.gift.n || 1) : ''}`);
        if (m.claimed) ac.appendChild(el('span', 'social-ok', '  ✅ 已领取')); else ac.appendChild(btn('领取', 'primary', () => { claimGift(m); renderMail(); }));
        box.appendChild(ac);
      }
      if (m.q) {
        const have = catItems(m.q.cat).reduce((a, b) => a + b.count, 0);
        const qc = el('div', 'cv-card social-att', `📦 请求：交付 ${m.q.n} 份${CAT_N[m.q.cat]}（现有 ${have}）→ 🌰${m.q.coins} + 友谊 ${m.q.fr}`);
        if (m.done) qc.appendChild(el('span', 'social-ok', '  ✅ 已完成')); else qc.appendChild(btn('交付', 'primary', () => { fulfilRequest(m); renderMail(); }));
        box.appendChild(qc);
      }
      if (m.c?.length) {
        if (m.replied >= 0) { const r = m.c[m.replied]; box.appendChild(el('div', 'cv-card social-reply', `↩️ 你的回信：${r.l}\n${r.r}`)); }
        else {
          box.appendChild(el('div', 'cv-muted', '回信：'));
          m.c.forEach((c, i) => box.appendChild(btn(c.l, '', () => {
            m.replied = i; if (NBM[m.nbId]) addFr(m.nbId, c.fr); else if (c.fr) st().fr[m.nbId] = (st().fr[m.nbId] || 0) + c.fr;
            game.audio?.sfx?.('pop'); game.ui?.toast?.(c.r, { icon: '✉️' }); renderMail();
          })));
        }
      }
      return;
    }
    const mails = st().mail;
    if (!mails.length) box.appendChild(el('div', 'cv-muted', '信箱空空的，明天会有新信。'));
    mails.forEach(m => {
      const c = el('div', 'cv-card social-mrow' + (m.read ? '' : ' unread'));
      c.appendChild(el('span', 'social-mi', m.icon));
      const mid = el('span', 'social-mm'); mid.appendChild(el('div', 'social-ms', (m.read ? '' : '● ') + m.subject)); mid.appendChild(el('div', 'cv-muted', `${m.fromName} · 第 ${m.day} 天${m.gift && !m.claimed ? ' · 🎁' : ''}${m.q && !m.done ? ' · 📦' : ''}`));
      c.appendChild(mid); c.onclick = () => { mailSel = m.id; renderMail(); }; box.appendChild(c);
    });
    if (mails.some(m => m.read && (!m.gift || m.claimed) && (!m.q || m.done))) box.appendChild(btn('🧹 清理已处理的信', '', () => { st().mail = st().mail.filter(m => !(m.read && (!m.gift || m.claimed) && (!m.q || m.done))); renderMail(); updateBadges(); }));
  }

  // ── 角标 ──
  function guestUnseen() { return st().guest.filter(n => !n.seen).length; }
  function boardClaimable() { const b = st().board; return b.goals.filter(g => !b.claimed[g.id] && g.you + Object.values(g.nb).reduce((a, c) => a + c, 0) >= g.target && g.you >= Math.ceil(g.target * 0.05)).length; }
  function updateBadges() {
    if (!game.ui) return;
    game.ui.setBadge?.('social_mail', unreadCount());
    game.ui.setBadge?.('social_comm', guestUnseen() + boardClaimable());
  }

  // ── 公告栏 ──
  function makeBoard(week) {
    const lvScale = 1 + Math.floor((game.state?.level || 1) / 10) * 0.25;
    const ids = [GOAL_POOL[0]];
    const rest = GOAL_POOL.slice(1).sort((a, b) => hr(a.id + week) - hr(b.id + week));
    ids.push(rest[0], rest[1]);
    return ids.map(p => {
      const target = Math.round(p.target * lvScale / 5) * 5;
      return { id: p.id, ev: p.ev, icon: p.icon, label: p.label, target, simRate: p.sim, you: 0, nb: {}, reward: { coins: Math.round(target * 1.4), xp: 40, n: 2 } };
    });
  }
  function ensureBoard() {
    const s = st(); const b = s.board; const w = Math.floor((day() - 1) / 7);
    if (b.week === w) return;
    if (b.week >= 0) {
      b.goals.forEach(g => {
        const total = g.you + Object.values(g.nb).reduce((a, c) => a + c, 0);
        if (total >= g.target && !b.claimed[g.id] && g.you >= Math.ceil(g.target * 0.05)) {
          game.coins?.add?.(g.reward.coins);
          pushMail({ nbId: 'res_zhen', fromName: RES.zhen.name, icon: RES.zhen.icon, subject: '上周目标的奖励', body: `${pn()}：上周「${g.label.replace('{t}', g.target)}」已达成，你错过了领奖，我替你领了 🌰${g.reward.coins}。——榛伯`, c: [] }, true);
        }
      });
    }
    s.board = { week: w, goals: makeBoard(w), claimed: {} };
  }
  function simBoardDay(daysLeftInWeek) {
    const b = st().board;
    b.goals.forEach(g => {
      const perDay = g.target * g.simRate / 7;
      const w = NB.map(nb => (0.6 + Math.random() * 0.8) * (1 + nbLevel(nb) / 40));
      const sw = w.reduce((a, c) => a + c, 0);
      NB.forEach((nb, i) => { g.nb[nb.id] = (g.nb[nb.id] || 0) + Math.round(perDay * w[i] / sw); });
    });
  }
  function boardEvent(ev, n) {
    const b = st().board; let hit = false;
    b.goals.forEach(g => { if (g.ev === ev) { g.you += n; hit = true; } });
    if (hit) { updateBadges(); if (commBody && commTab === 'board') renderComm(); }
  }

  // ── 留言簿 ──
  function dailyGuest() {
    const s = st(); const d = day();
    const n = 1 + (Math.random() < 0.5 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0);
    const order = NB.slice().sort((a, b) => Math.random() - 0.5 + ((s.fr[b.id] || 0) - (s.fr[a.id] || 0)) / 400);
    for (let i = 0; i < n; i++) {
      const nb = order[i]; s.gcount++;
      s.guest.unshift({ day: d, id: nb.id, text: GUEST_TPL[(hash(nb.id + d) + s.gcount) % GUEST_TPL.length], seen: false });
    }
    while (s.guest.length > 36) s.guest.pop();
  }

  // ── 聊天台词选择 ──
  const recent = {};
  function note(kind) { recent[kind] = game.now?.() || 0; }
  function pickLine(nb, force) {
    const now = game.now?.() || 0;
    const phase = game.clock?.phase?.() || 'day';
    const wea = game.clock?.weather?.() || 'sunny';
    const cands = [];
    for (const k of ['harvest', 'fish', 'cook', 'level', 'quest', 'achieve']) if (recent[k] != null && now - recent[k] < 300) cands.push(k, k);
    let cat;
    const r = Math.random();
    if (cands.length && r < 0.4) cat = pick(cands);
    else if (r < 0.52) cat = nb.trait;
    else if (r < 0.64) cat = (st().fr[nb.id] || 0) > 30 ? 'friend' : 'stranger';
    else if (r < 0.78) cat = wea === 'rain' ? 'rain' : wea === 'cloudy' ? 'cloudy' : 'sunny';
    else if (r < 0.92) cat = phase === 'morning' ? 'morning' : phase === 'evening' ? 'evening' : phase === 'night' ? 'night' : 'day';
    else cat = 'any';
    if (force && Math.random() < 0.5) cat = nb.trait;
    return fill(pick(LINES[cat] || LINES.any), nb.name);
  }

  // ── 邻居行走实体 ──
  const walkers = [];
  const fx = []; // 漂浮表情特效 {x,y,t,e,scene}
  let signPos = null;
  function isSolidIn(sceneId, x, y) { const sc = game.scenes?.[sceneId]; try { return sc?.isSolid ? !!sc.isSolid(x, y) : false; } catch (e) { return false; } }
  function planFor(nb, d) {
    const wea = game.clock?.weather?.();
    const p = wea === 'rain' ? 0.12 : 0.36;
    if (hr(nb.id + 'v' + d) > p) return null;
    const s = 480 + Math.floor(hr(nb.id + 's' + d) * 600), du = 80 + Math.floor(hr(nb.id + 'd' + d) * 160);
    return [s, s + du];
  }
  function isVisiting(nb) {
    if (!game.scenes?.town || !signPos) return false;
    const mm = game.state?.time?.minutes || 0; const pl = planFor(nb, day());
    return !!pl && mm >= pl[0] && mm < pl[1];
  }
  function isAsleep(nb, mm) { return nb.trait !== 'owl' && (mm >= 1350 || mm < 390); }
  function gardenPos(i) {
    const side = i < 5 ? 0 : 1, col = i % 5, x0 = (2 + col * 8) * 32;
    const gx = x0 + 16, gw = 224, gy = side === 0 ? 156 : 470, gh = 112;
    return { side, col, x0, gx, gw, gy, gh, hx: x0 + 64, hy: side === 0 ? 24 : 604, hw: 128, hh: 112 };
  }
  function pickTarget(w) {
    const i = NB.indexOf(w.nb);
    for (let k = 0; k < 8; k++) {
      let x, y;
      if (w.scene === 'lane') {
        if (Math.random() < 0.3) { const g = gardenPos(i); x = g.gx + g.gw / 2 + rnd(-60, 60); y = g.side === 0 ? g.gy + g.gh + 24 : g.gy - 22; w.lingerNext = true; }
        else { x = rnd(96, LW * 32 - 96); y = rnd(PATH_Y0 + 14, PATH_Y1 - 14); w.lingerNext = false; }
      } else { const c = signPos || { x: 400, y: 400 }; x = c.x + rnd(-190, 190); y = c.y + rnd(-120, 150); w.lingerNext = false; }
      if (!isSolidIn(w.scene, x, y)) { w.tx = x; w.ty = y; return; }
    }
    w.tx = w.x; w.ty = w.y;
  }
  function activate(w, on) {
    if (w.active === on) return;
    w.active = on; w.radius = on ? 44 : -1; w.bubble = null;
    if (on) {
      if (w.scene === 'lane') { w.x = rnd(120, LW * 32 - 120); w.y = rnd(PATH_Y0 + 14, PATH_Y1 - 14); }
      else { const c = signPos || { x: 400, y: 400 }; w.x = c.x + rnd(-24, 24); w.y = c.y + 38; if (isSolidIn('town', w.x, w.y)) { w.x = c.x; w.y = c.y + 20; } }
      w.wait = rnd(0.2, 2); w.tx = null;
    }
  }
  function makeWalker(nb, sceneId) {
    const w = {
      id: `soc_${sceneId}_${nb.id}`, scene: sceneId, x: 400, y: 400, w: 14, h: 8, solid: false, radius: -1, prompt: '聊天', nb,
      active: false, dir: 'down', frame: 0, moving: false, tx: null, ty: null, wait: rnd(0, 3), bubble: null, bt: 0, chatCd: rnd(4, 14), lingerNext: false,
      interact() { w.wait = 6; w.tx = null; talk(nb, w); },
      update(dt) { walkerUpdate(w, dt); },
      draw(ctx, t) { drawWalker(ctx, w, t); },
    };
    return w;
  }
  function walkerUpdate(w, dt) {
    if (!w.active) return;
    if (game.scene?.id !== w.scene) return;
    if (w.bt > 0) { w.bt -= dt; if (w.bt <= 0) w.bubble = null; }
    w.chatCd -= dt;
    if (w.chatCd <= 0) {
      w.chatCd = rnd(9, 22);
      const p = game.player; const d = p ? Math.hypot(p.x - w.x, p.y - w.y) : 9999;
      if (!w.bubble && d < 320 && Math.random() < 0.8) { w.bubble = pickLine(w.nb); w.bt = 4.2; }
    }
    if (w.wait > 0) { w.wait -= dt; w.moving = false; return; }
    if (w.tx == null) { pickTarget(w); }
    const dx = w.tx - w.x, dy = w.ty - w.y, dist = Math.hypot(dx, dy);
    if (dist < 3) { w.tx = null; w.moving = false; w.wait = w.lingerNext ? rnd(4, 9) : rnd(1.5, 6); if (w.lingerNext && Math.random() < 0.6) { fxAdd(w.x, w.y - 40, '💧', w.scene); } return; }
    const sp = 30 * dt, nx = w.x + dx / dist * sp, ny = w.y + dy / dist * sp;
    if (isSolidIn(w.scene, nx, ny)) { w.tx = null; w.wait = 0.5; return; }
    w.x = nx; w.y = ny; w.moving = true; w.frame += dt * 8;
    w.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  function drawWalker(ctx, w, t) {
    if (!w.active) return;
    const nb = w.nb;
    if (game.art?.drawChirp) {
      try { game.art.drawChirp(ctx, w.x, w.y, Object.assign({ hat: null, outfit: null, accessory: null }, nb.look), { dir: w.dir, frame: Math.floor(w.frame), moving: w.moving, scale: 1 }); }
      catch (e) { fallbackChirp(ctx, w, nb); }
    } else fallbackChirp(ctx, w, nb);
    const p = game.player;
    if (p && Math.hypot(p.x - w.x, p.y - w.y) < 110) {
      ctx.save(); ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.strokeText(nb.name, w.x, w.y - 46); ctx.fillStyle = '#6a4b2e'; ctx.fillText(nb.name, w.x, w.y - 46); ctx.restore();
    }
  }
  function fallbackChirp(ctx, w, nb) {
    const bob = w.moving ? Math.sin(w.frame) * 1.5 : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(w.x, w.y, 11, 4, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = nb.look.body; ctx.beginPath(); ctx.arc(w.x, w.y - 16 + bob, 14, 0, 6.3); ctx.fill();
    ctx.fillStyle = nb.look.belly; ctx.beginPath(); ctx.ellipse(w.x, w.y - 12 + bob, 8, 8, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = nb.look.tuft; ctx.beginPath(); ctx.arc(w.x, w.y - 31 + bob, 4, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#333'; ctx.fillRect(w.x - 6, w.y - 20 + bob, 2, 3); ctx.fillRect(w.x + 4, w.y - 20 + bob, 2, 3);
    ctx.restore();
  }
  function fxAdd(x, y, e, scene) { if (fx.length < 30) fx.push({ x, y, e, t: 0, scene: scene || game.scene?.id }); }
  function emote_fx_for(nb, e) { const w = walkers.find(k => k.nb === nb && k.active && k.scene === game.scene?.id); if (w) { w.bubble = e; w.bt = 2.5; } }

  // ── 对话 ──
  async function talk(nb, w) {
    if (!game.ui?.dialog) return;
    const first = !st().talked[nb.id];
    const line = pickLine(nb, true);
    const text = first ? fill(`你好，${pn()}！我是${nb.name}，${nb.bio}`, nb.name) : line;
    st().talked[nb.id] = st().talked[nb.id] || -1;
    const v = await game.ui.dialog({ speaker: `${nb.name}（${FR_N[frLevel(nb.id)]}）`, portrait: nb.emoji, text, choices: [{ label: '💬 聊聊天', value: 'chat' }, { label: '🎁 送礼物', value: 'gift' }, { label: '📋 TA的资料', value: 'info' }, { label: '再见', value: 'bye' }] });
    if (v === 'chat') {
      const d = day();
      const lines = [pickLine(nb, true), fill(pick(LINES[nb.trait]), nb.name)];
      if (st().talked[nb.id] !== d) { st().talked[nb.id] = d; addFr(nb.id, 2); game.addXp?.(3); lines.push('（和邻居聊得很愉快，友谊 +2）'); }
      else lines.push('（今天已经聊过啦，再聊也没关系～）');
      await game.ui.dialog({ speaker: nb.name, portrait: nb.emoji, lines });
    } else if (v === 'gift') openGiftPanel(nb);
    else if (v === 'info') {
      const pl = planFor(nb, day());
      await game.ui.dialog({ speaker: nb.name, portrait: nb.emoji, lines: [`${nb.name}，Lv.${nbLevel(nb)}，性格：${TRAIT_N[nb.trait]}。`, nb.bio, `喜欢收到：${CAT_N[nb.like] || '小玩意'}。`, `友谊：${FR_N[frLevel(nb.id)]}（${st().fr[nb.id] || 0} 点）。${pl ? '今天会去镇上逛逛。' : ''}`] });
    }
  }

  // ── 邻居花园（程序化作物） ──
  const CROP_KINDS = ['carrot', 'cabbage', 'sunflower', 'tomato', 'pumpkin', 'berry', 'corn'];
  function drawCrop(ctx, kind, cx, cy, stage, t, seed) {
    const sway = Math.sin(t * 1.5 + seed) * (stage > 0 ? 1.2 : 0);
    ctx.save(); ctx.translate(cx, cy);
    if (stage === 0) { ctx.strokeStyle = '#4c8a3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway, -6); ctx.stroke(); ctx.fillStyle = '#6fbf4a'; ctx.beginPath(); ctx.ellipse(sway - 3, -7, 3, 2, -0.5, 0, 6.3); ctx.ellipse(sway + 3, -7, 3, 2, 0.5, 0, 6.3); ctx.fill(); ctx.restore(); return; }
    const sc = 0.55 + stage * 0.22;
    ctx.scale(sc, sc);
    ctx.strokeStyle = '#3f7d34'; ctx.lineWidth = 2.4;
    if (kind === 'carrot') {
      ctx.fillStyle = '#5eb04a'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 5 + sway, -14, 3, 9, i * 0.4, 0, 6.3); ctx.fill(); }
      if (stage >= 3) { ctx.fillStyle = '#f08a2a'; ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(5, -3); ctx.lineTo(0, 7); ctx.fill(); }
    } else if (kind === 'cabbage') {
      ctx.fillStyle = stage >= 3 ? '#9ed872' : '#6fbf4a'; ctx.beginPath(); ctx.arc(0, -8, 11, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#4c9a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -8, 6, 0.3, 4.2); ctx.stroke();
    } else if (kind === 'sunflower') {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway, -24); ctx.stroke();
      ctx.fillStyle = '#f6c32a'; for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.beginPath(); ctx.ellipse(sway + Math.cos(a) * 8, -26 + Math.sin(a) * 8, 5, 3, a, 0, 6.3); ctx.fill(); }
      ctx.fillStyle = '#7a4a1a'; ctx.beginPath(); ctx.arc(sway, -26, 5, 0, 6.3); ctx.fill();
    } else if (kind === 'tomato') {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway, -18); ctx.stroke();
      ctx.fillStyle = '#5eb04a'; ctx.beginPath(); ctx.ellipse(sway, -18, 9, 5, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = stage >= 3 ? '#e8402a' : '#9ac04a'; ctx.beginPath(); ctx.arc(-5, -8, 4, 0, 6.3); ctx.arc(5, -10, 4, 0, 6.3); ctx.fill();
    } else if (kind === 'pumpkin') {
      ctx.fillStyle = '#5eb04a'; ctx.beginPath(); ctx.ellipse(-8, -12, 6, 3, -0.6, 0, 6.3); ctx.fill();
      ctx.fillStyle = stage >= 3 ? '#f08a1a' : '#a8c04a'; ctx.beginPath(); ctx.ellipse(0, -7, 11, 8, 0, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 1); ctx.stroke();
    } else if (kind === 'berry') {
      ctx.fillStyle = '#4f9a3c'; ctx.beginPath(); ctx.arc(0, -9, 10, 0, 6.3); ctx.fill();
      ctx.fillStyle = stage >= 3 ? '#d83a5a' : '#e0a0a8'; [[-5, -10], [4, -6], [2, -14], [-2, -4]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.3, 0, 6.3); ctx.fill(); });
    } else {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway, -26); ctx.stroke();
      ctx.fillStyle = '#6fbf4a'; ctx.beginPath(); ctx.ellipse(sway - 7, -14, 8, 2.5, -0.6, 0, 6.3); ctx.ellipse(sway + 7, -18, 8, 2.5, 0.6, 0, 6.3); ctx.fill();
      if (stage >= 2) { ctx.fillStyle = stage >= 3 ? '#f6d44a' : '#c8d86a'; ctx.beginPath(); ctx.ellipse(sway + 2, -20, 3.5, 8, 0.2, 0, 6.3); ctx.fill(); }
    }
    ctx.restore();
  }
  function drawGarden(ctx, i, t) {
    const nb = NB[i], g = gardenPos(i), d = day();
    ctx.fillStyle = '#d5b98a'; ctx.fillRect(g.gx - 6, g.gy - 6, g.gw + 12, g.gh + 12);
    ctx.fillStyle = '#8a6a3c'; ctx.fillRect(g.gx - 6, g.gy - 6, g.gw + 12, 3); ctx.fillRect(g.gx - 6, g.gy + g.gh + 3, g.gw + 12, 3); ctx.fillRect(g.gx - 6, g.gy - 6, 3, g.gh + 12); ctx.fillRect(g.gx + g.gw + 3, g.gy - 6, 3, g.gh + 12);
    const k1 = CROP_KINDS[hash(nb.id) % 7], k2 = CROP_KINDS[(hash(nb.id) >> 3) % 7], k3 = CROP_KINDS[(hash(nb.id + d) >> 5) % 7];
    const wet = st().helped[nb.id] === d;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const px = g.gx + 8 + c * 52, py = g.gy + 6 + r * 52, id = r * 4 + c;
      ctx.fillStyle = wet ? '#6b4a2c' : '#8a6038'; ctx.fillRect(px, py, 46, 44);
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(px, py + 40, 46, 4);
      const kind = id % 3 === 0 ? k1 : id % 3 === 1 ? k2 : k3;
      const stage = Math.floor(d / (1 + id % 3) + id * 1.7) % 4;
      drawCrop(ctx, kind, px + 12, py + 20, stage, t, id); drawCrop(ctx, kind, px + 34, py + 34, (stage + 1) % 4, t, id + 5);
    }
  }
  function drawLaneHouse(ctx, i) {
    const nb = NB[i], g = gardenPos(i);
    if (game.art?.drawHouse) { try { game.art.drawHouse(ctx, g.hx, g.hy, g.hw, g.hh, { roof: nb.roof, wall: nb.wall, door: '#8a5a32', sign: nb.emoji }); } catch (e) { plainHouse(ctx, g, nb); } }
    else plainHouse(ctx, g, nb);
    ctx.save(); ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)';
    const ty = g.side === 0 ? g.hy + g.hh + 14 : g.hy - 6;
    ctx.strokeText(nb.name + '的家', g.hx + g.hw / 2, ty); ctx.fillStyle = '#5a3d20'; ctx.fillText(nb.name + '的家', g.hx + g.hw / 2, ty); ctx.restore();
  }
  function plainHouse(ctx, g, nb) {
    ctx.fillStyle = nb.wall; ctx.fillRect(g.hx, g.hy + 40, g.hw, g.hh - 40);
    ctx.fillStyle = nb.roof; ctx.beginPath(); ctx.moveTo(g.hx - 8, g.hy + 44); ctx.lineTo(g.hx + g.hw / 2, g.hy); ctx.lineTo(g.hx + g.hw + 8, g.hy + 44); ctx.fill();
    ctx.fillStyle = '#8a5a32'; ctx.fillRect(g.hx + g.hw / 2 - 10, g.hy + g.hh - 34, 20, 34);
  }

  // ── lane 场景 ──
  function registerLane() {
    const hrect = NB.map((_, i) => gardenPos(i));
    const scene = {
      id: 'lane', name: '邻里巷', w: LW, h: LH, spawn: { x: 96, y: 400 }, arrivals: { town: { x: 96, y: 400 } },
      spots: { npc1: { x: 300, y: 400 }, npc2: { x: 620, y: 395 }, npc3: { x: 940, y: 405 }, npc4: { x: 1240, y: 400 } },
      music: 'town',
      drawGround(ctx, view) {
        const x0 = Math.max(0, Math.floor(view.x / 32)), y0 = Math.max(0, Math.floor(view.y / 32));
        const x1 = Math.min(LW - 1, Math.floor((view.x + view.w) / 32)), y1 = Math.min(LH - 1, Math.floor((view.y + view.h) / 32));
        const art = game.art;
        for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
          const onPath = ty >= 11 && ty <= 13;
          const kind = onPath ? 'path' : ((tx * 7 + ty * 13) % 11 === 0 ? 'flowers' : (tx + ty) % 5 === 0 ? 'grass2' : 'grass');
          if (art?.drawTile) art.drawTile(ctx, kind, tx * 32, ty * 32);
          else { ctx.fillStyle = onPath ? '#d9c08c' : '#8ccf6a'; ctx.fillRect(tx * 32, ty * 32, 32, 32); }
        }
        const t = game.time || 0;
        for (let i = 0; i < NB.length; i++) {
          const g = hrect[i];
          if (g.x0 + 260 < view.x || g.x0 > view.x + view.w) continue;
          drawGarden(ctx, i, t); drawLaneHouse(ctx, i);
          if (art?.drawProp) {
            try { art.drawProp(ctx, 'mailbox', g.hx - 20, g.side === 0 ? 300 : 440); art.drawProp(ctx, 'lamp', g.x0 + 8 + 220, g.side === 0 ? PATH_Y0 - 2 : PATH_Y1 + 18); } catch (e) { /* ignore */ }
          }
        }
        if (art?.drawProp && view.x < 700 && view.x + view.w > 600) { try { art.drawProp(ctx, 'fountain', 22 * 32, 400); } catch (e) { /* ignore */ } }
        ctx.save(); ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(90,60,30,.85)';
        ctx.fillText('← 通往小镇', 70, 340); ctx.restore();
      },
      drawOver(ctx, view) {
        const art = game.art; if (!art?.drawTree) return;
        const x0 = Math.floor(view.x / 96) * 96;
        for (let x = Math.max(0, x0); x < view.x + view.w + 96 && x < LW * 32; x += 96) {
          if (view.y < 40) art.drawTree(ctx, x + 20, 28, (x / 96) % 2 ? 'round' : 'pine');
          if (view.y + view.h > LH * 32 - 50) art.drawTree(ctx, x + 50, LH * 32 - 6, (x / 96) % 2 ? 'pine' : 'fruit');
        }
      },
      isSolid(px, py) {
        if (px < 4 || py < 24 || px > LW * 32 - 8 || py > LH * 32 - 10) return true;
        if (px < 40 && py > PATH_Y0 && py < PATH_Y1) return false;
        for (let i = 0; i < hrect.length; i++) { const g = hrect[i]; if (px > g.hx + 2 && px < g.hx + g.hw - 2 && py > g.hy + 36 && py < g.hy + g.hh) return true; }
        if (Math.abs(px - 22 * 32) < 22 && Math.abs(py - 400) < 14) return true;
        return false;
      },
      portals: [{ x: 0, y: PATH_Y0, w: 40, h: PATH_Y1 - PATH_Y0, to: 'town', label: '返回小镇' }],
      onEnter() {
        const s = st();
        if (!s.visitedLane) { s.visitedLane = true; game.ui?.toast?.(`欢迎来到邻里巷！${NB.length} 位邻居住在这里，去串串门吧。`, { icon: '🏘️' }); }
        syncWalkers();
        walkers.forEach(w => { if (w.scene === 'lane' && w.active && Math.random() < 0.4) { w.bubble = fill(pick(LINES.stranger.concat(LINES.any)), w.nb.name); w.bt = 3.5; } });
      },
    };
    game.registerScene?.(scene);
  }

  // ── 位置搜索 ──
  function findFree(sceneId, cx, cy, minR, maxR) {
    const sc = game.scenes?.[sceneId]; if (!sc) return null;
    const portals = sc.portals || [];
    for (let r = minR; r <= maxR; r += 24) for (let a = 0; a < 16; a++) {
      const ang = a * Math.PI / 8 + r * 0.01, x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
      if (x < 40 || y < 40 || x > (sc.w || 60) * 32 - 40 || y > (sc.h || 40) * 32 - 40) continue;
      let ok = !isSolidIn(sceneId, x, y) && !isSolidIn(sceneId, x - 14, y) && !isSolidIn(sceneId, x + 14, y) && !isSolidIn(sceneId, x, y - 14);
      if (ok) for (const p of portals) { if (x > p.x - 44 && x < p.x + p.w + 44 && y > p.y - 44 && y < p.y + p.h + 44) { ok = false; break; } }
      if (ok) for (const e of game.entitiesIn?.(sceneId) || []) { if (Math.hypot(e.x - x, e.y - y) < 40) { ok = false; break; } }
      if (ok) return { x: Math.round(x), y: Math.round(y) };
    }
    return null;
  }

  // ── 表情轮盘 ──
  let emote = null;
  function doEmote(e) {
    emote = { e, t: 0 }; st().emotes++;
    game.audio?.sfx?.('pop');
    // 邻居回应
    const p = game.player;
    walkers.forEach(w => {
      if (!w.active || w.scene !== game.scene?.id) return;
      if (Math.hypot(p.x - w.x, p.y - w.y) < 160) { setTimeout(() => { w.bubble = e === '👋' ? fill('嗨，{p}！', w.nb.name) : e === '😢' ? '怎么啦？抱抱～' : e === '❤️' ? '我也喜欢你！' : e; w.bt = 2.5; if (e === '👋' || e === '❤️') addFr(w.nb.id, st().talked['e' + w.nb.id] === day() ? 0 : 1); st().talked['e' + w.nb.id] = day(); }, 700 + Math.random() * 900); }
    });
  }
  function openEmote() {
    game.ui?.openPanel?.({
      id: 'social_emote', title: '表情轮盘', width: 340,
      render(body) {
        body.innerHTML = '';
        const wrap = el('div', 'social-wheel');
        EMOTES.forEach(([e, n], i) => {
          const a = i / EMOTES.length * Math.PI * 2 - Math.PI / 2;
          const b = el('div', 'social-ebtn', e); b.title = n;
          b.style.left = (130 + Math.cos(a) * 92 - 28) + 'px'; b.style.top = (130 + Math.sin(a) * 92 - 28) + 'px';
          b.onclick = () => { game.ui?.closePanel?.('social_emote'); doEmote(e); };
          wrap.appendChild(b);
        });
        wrap.appendChild(el('div', 'social-ecenter', '😊'));
        body.appendChild(wrap);
        body.appendChild(el('div', 'cv-muted', '点击表情，会在头顶冒泡；附近的邻居会回应你。快捷键 Q。'));
      },
    });
  }

  // ── 拍照模式 ──
  let photoOn = false, photoUI = null, hidden = [], frameMode = 0;
  const FRAMES = ['无边框', '拍立得', '日期戳'];
  function enterPhoto() {
    if (photoOn) return;
    const cv = document.querySelector('canvas'); if (!cv) { game.ui?.toast?.('找不到画面', { icon: '📷' }); return; }
    game.ui?.closePanel?.();
    photoOn = true; hidden = [];
    photoUI = el('div', 'social-photoui');
    const bar = el('div', 'social-photobar');
    const fb = btn('🖼 边框：' + FRAMES[frameMode], '', () => { frameMode = (frameMode + 1) % FRAMES.length; fb.textContent = '🖼 边框：' + FRAMES[frameMode]; });
    bar.appendChild(btn('📸 拍照', 'primary', shoot)); bar.appendChild(fb); bar.appendChild(btn('😊 表情', '', () => { const r = Math.floor(Math.random() * EMOTES.length); doEmote(EMOTES[r][0]); }));
    bar.appendChild(btn('✖ 退出', '', exitPhoto));
    photoUI.appendChild(bar); photoUI.appendChild(el('div', 'social-photohint', '拍照模式：可以走动取景，按 Esc 退出'));
    document.body.appendChild(photoUI);
    let node = cv;
    while (node && node !== document.body) {
      const par = node.parentElement; if (!par) break;
      for (const sib of Array.from(par.children)) {
        if (sib === node || sib === photoUI || ['SCRIPT', 'STYLE', 'LINK'].includes(sib.tagName)) continue;
        hidden.push([sib, sib.style.display]); sib.style.display = 'none';
      }
      node = par;
    }
  }
  function exitPhoto() {
    if (!photoOn) return; photoOn = false;
    hidden.forEach(([e, d]) => { e.style.display = d; }); hidden = [];
    photoUI?.remove(); photoUI = null;
  }
  function shoot() {
    const cv = document.querySelector('canvas'); if (!cv) return;
    const W = cv.width, H = cv.height;
    const pad = frameMode === 1 ? Math.round(W * 0.03) : 0, foot = frameMode === 1 ? Math.round(H * 0.12) : 0;
    const o = document.createElement('canvas'); o.width = W + pad * 2; o.height = H + pad * 2 + foot;
    const x = o.getContext('2d');
    if (frameMode === 1) { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, o.width, o.height); }
    x.drawImage(cv, pad, pad);
    const t = game.state?.time; const hh = String(Math.floor((t?.minutes || 0) / 60)).padStart(2, '0'), mm = String((t?.minutes || 0) % 60).padStart(2, '0');
    const cap = `啾啾谷 · 第${t?.day || 1}天 ${hh}:${mm} · ${game.scene?.name || ''}`;
    x.textAlign = frameMode === 1 ? 'center' : 'right'; x.font = `${Math.round(H * (frameMode === 1 ? 0.035 : 0.03))}px sans-serif`;
    if (frameMode === 1) { x.fillStyle = '#6a4b2e'; x.fillText(cap, o.width / 2, o.height - foot * 0.4); }
    else if (frameMode === 2) { x.fillStyle = 'rgba(255,200,80,.95)'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 4; x.fillText(cap, o.width - 16, o.height - 14); }
    let url = '';
    try { url = o.toDataURL('image/png'); } catch (e) { game.ui?.toast?.('保存失败', { icon: '📷' }); return; }
    const a = document.createElement('a'); a.href = url; a.download = `chirp_valley_${t?.day || 1}_${hh}${mm}_${Date.now() % 10000}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    st().photos++;
    const fl = el('div', 'social-flash'); document.body.appendChild(fl); setTimeout(() => fl.remove(), 400);
    game.audio?.sfx?.('success');
    if (st().photos === 1) game.addXp?.(10);
    game.emit?.('social:photo', { n: st().photos });
  }

  // ── 日期事件 ──
  function onNewDay(d) {
    const s = st();
    if (!s.welcome) { s.welcome = true; pushMail(mailFromTpl(MAIL_TPL.find(t => t.s === '镇长的欢迎信')), true); game.ui?.toast?.('信箱里有一封欢迎信', { icon: '✉️' }); }
    const from = Math.max(s.lastDay + 1, d - 6);
    for (let k = from; k <= d; k++) { ensureBoard(); simBoardDay(); }
    s.lastDay = d;
    ensureBoard();
    dailyMail(); dailyGuest();
    // 邻居今日来访提示
    syncWalkers(); updateBadges();
  }
  function syncWalkers() {
    const mm = game.state?.time?.minutes || 0;
    NB.forEach(nb => {
      const vis = isVisiting(nb), sleep = isAsleep(nb, mm);
      const lw = walkers.find(w => w.nb === nb && w.scene === 'lane'), tw = walkers.find(w => w.nb === nb && w.scene === 'town');
      if (lw) activate(lw, !vis && !sleep);
      if (tw) activate(tw, vis && !sleep && !!signPos);
    });
  }

  // ── 浇水帮忙 ──
  function makeGardenEntity(i) {
    const nb = NB[i], g = gardenPos(i);
    const e = {
      id: 'soc_garden_' + nb.id, scene: 'lane', x: g.gx + g.gw / 2, y: g.side === 0 ? g.gy + g.gh + 12 : g.gy - 8, w: 4, h: 4, solid: false, radius: 70, prompt: `帮${nb.name}浇水`,
      async interact() {
        const d = day(), s = st();
        if (s.helped[nb.id] === d) { game.ui?.toast?.(`${nb.name}的菜园今天已经浇过水啦`, { icon: '💧' }); return; }
        s.helped[nb.id] = d;
        const coins = 8 + frLevel(nb.id) * 3 + Math.floor(Math.random() * 9);
        game.audio?.sfx?.('water'); game.emit?.('crop:water', {});
        game.coins?.add?.(coins); game.addXp?.(6); addFr(nb.id, 3);
        for (let k = 0; k < 4; k++) fxAdd(e.x + rnd(-50, 50), e.y + rnd(-60, -20), '💧', 'lane');
        game.ui?.toast?.(`帮${nb.name}浇了水！🌰+${coins}，友谊 +3`, { icon: '💧' });
        const w = walkers.find(k => k.nb === nb && k.scene === 'lane'); if (w && w.active) { w.bubble = fill('谢谢你，{p}！', nb.name); w.bt = 3; }
        if (Math.random() < 0.25) { game.inv?.add?.('soc_flower', 1); game.ui?.toast?.('邻居回赠了一束花', { icon: '💐' }); }
      },
      draw(ctx, t) {
        const done = st().helped[nb.id] === day();
        const by = Math.sin(t * 3 + i) * 3;
        ctx.save(); ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.globalAlpha = done ? 0.55 : 1;
        ctx.fillText(done ? '✅' : '💧', e.x, e.y - 18 + (done ? 0 : by)); ctx.restore();
      },
    };
    return e;
  }

  // ── 系统 ──
  let tick = 0;
  game.registerSystem?.({
    id: 'social',
    init() {
      const s = st();
      // 注册 CSS 与 HUD 按钮
      game.ui?.addStyle?.(CSS);
      game.ui?.addHudButton?.({ id: 'social_mail', icon: '✉️', label: '信箱', onClick: () => openMail() });
      game.ui?.addHudButton?.({ id: 'social_comm', icon: '👥', label: '社区', onClick: () => openCommunity() });
      game.ui?.addHudButton?.({ id: 'social_emote', icon: '😊', label: '表情', onClick: () => openEmote() });
      game.ui?.addHudButton?.({ id: 'social_photo', icon: '📷', label: '拍照', onClick: () => enterPhoto() });
      // 小镇路牌
      const town = game.scenes?.town;
      if (town) {
        const c = town.spawn || { x: 400, y: 400 };
        signPos = findFree('town', c.x, c.y, 100, 420) || { x: c.x + 120, y: c.y + 20 };
        const sp = signPos;
        game.addEntity?.({
          id: 'social_sign', scene: 'town', x: sp.x, y: sp.y, w: 18, h: 10, solid: true, radius: 60, prompt: '前往邻里巷',
          interact() { game.audio?.sfx?.('open'); game.gotoScene?.('lane'); },
          draw(ctx, t) {
            if (game.art?.drawProp) { try { game.art.drawProp(ctx, 'sign', sp.x, sp.y); } catch (e) { /* ignore */ } }
            ctx.save(); ctx.textAlign = 'center'; ctx.font = '18px sans-serif'; ctx.fillText('🏘️', sp.x, sp.y - 44 + Math.sin(t * 2) * 2);
            ctx.font = 'bold 11px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText('邻里巷', sp.x, sp.y + 14); ctx.fillStyle = '#5a3d20'; ctx.fillText('邻里巷', sp.x, sp.y + 14); ctx.restore();
          },
        });
      }
      // 留言簿
      const home = game.scenes?.home;
      if (home) {
        const c = home.spawn || { x: 200, y: 200 };
        const gp = findFree('home', c.x, c.y, 70, 360);
        if (gp) game.addEntity?.({
          id: 'social_guestbook', scene: 'home', x: gp.x, y: gp.y, w: 16, h: 8, solid: true, radius: 56, prompt: '翻开留言簿',
          interact() { openCommunity('guest'); },
          draw(ctx, t) {
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(gp.x, gp.y, 12, 4, 0, 0, 6.3); ctx.fill();
            ctx.fillStyle = '#9a6a3c'; ctx.fillRect(gp.x - 3, gp.y - 16, 6, 16);
            ctx.fillStyle = '#e8d2a0'; ctx.fillRect(gp.x - 12, gp.y - 28, 24, 14); ctx.strokeStyle = '#7a5428'; ctx.lineWidth = 1.5; ctx.strokeRect(gp.x - 12, gp.y - 28, 24, 14);
            ctx.beginPath(); ctx.moveTo(gp.x, gp.y - 28); ctx.lineTo(gp.x, gp.y - 14); ctx.stroke();
            ctx.textAlign = 'center'; ctx.font = '14px sans-serif'; ctx.fillText('📖', gp.x, gp.y - 32);
            const n = guestUnseen(); if (n) { ctx.fillStyle = '#e8402a'; ctx.beginPath(); ctx.arc(gp.x + 12, gp.y - 38 + Math.sin(t * 4) * 1.5, 7, 0, 6.3); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.fillText(String(n), gp.x + 12, gp.y - 35 + Math.sin(t * 4) * 1.5); }
            ctx.restore();
          },
        });
      }
      // 邻居与花园实体
      NB.forEach((nb, i) => {
        game.addEntity?.(makeGardenEntity(i));
        const lw = makeWalker(nb, 'lane'); walkers.push(lw); game.addEntity?.(lw);
        if (town) { const tw = makeWalker(nb, 'town'); walkers.push(tw); game.addEntity?.(tw); }
      });
      // 事件
      game.on?.('day:new', ({ day: d }) => onNewDay(d || day()));
      game.on?.('crop:harvest', (e) => { boardEvent('crop:harvest', e?.n || 1); note('harvest'); });
      game.on?.('fish:catch', () => { boardEvent('fish:catch', 1); note('fish'); });
      game.on?.('forage:pick', () => boardEvent('forage:pick', 1));
      game.on?.('bug:catch', () => boardEvent('bug:catch', 1));
      game.on?.('ore:mine', () => boardEvent('ore:mine', 1));
      game.on?.('cook:done', () => { boardEvent('cook:done', 1); note('cook'); });
      game.on?.('level:up', () => note('level'));
      game.on?.('quest:complete', () => note('quest'));
      game.on?.('achievement:unlock', () => note('achieve'));
      game.on?.('scene:enter', () => { syncWalkers(); });
      // 初始化
      onNewDay(day());
      syncWalkers(); updateBadges();
      window.addEventListener('keydown', (ev) => {
        const tag = (ev.target?.tagName || '').toUpperCase(); if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (ev.key === 'Escape' && photoOn) { exitPhoto(); ev.preventDefault(); return; }
        if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (photoOn) { if (ev.key === 'p' || ev.key === 'P') exitPhoto(); return; }
        if (ev.key === 'q' || ev.key === 'Q') { if (game.ui?.isBlocking?.()) { game.ui?.closePanel?.('social_emote'); return; } openEmote(); }
        else if (ev.key === 'p' || ev.key === 'P') { if (!game.ui?.isBlocking?.()) enterPhoto(); }
      });
    },
    update(dt) {
      tick += dt;
      if (emote) { emote.t += dt; if (emote.t > 3) emote = null; }
      for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t > 1.4) fx.splice(i, 1); }
      if (tick >= 1) { tick = 0; syncWalkers(); }
    },
    drawWorld(ctx) {
      const sid = game.scene?.id;
      for (const w of walkers) {
        if (!w.active || w.scene !== sid || !w.bubble) continue;
        drawBubble(ctx, w.bubble, w.x, w.y - 58, Math.min(1, w.bt * 2));
      }
      for (const f of fx) {
        if (f.scene !== sid) continue;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4); ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.e, f.x, f.y - f.t * 24); ctx.restore();
      }
      const p = game.player;
      if (emote && p) {
        const a = emote.t < 0.25 ? emote.t / 0.25 : emote.t > 2.5 ? Math.max(0, (3 - emote.t) / 0.5) : 1;
        const sc = emote.t < 0.25 ? 0.5 + emote.t * 2 : 1;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y - 62 - Math.sin(emote.t * 4) * 2); ctx.scale(sc, sc);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d9b98a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -10, 16, 0, 6.3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-4, 5); ctx.lineTo(0, 12); ctx.lineTo(4, 5); ctx.fill();
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(emote.e, 0, -3);
        ctx.restore();
      }
    },
  });

  function drawBubble(ctx, text, x, y, alpha) {
    ctx.save(); ctx.globalAlpha = Math.max(0.01, alpha);
    ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    const lines = []; let t = String(text);
    while (t.length > 13) { lines.push(t.slice(0, 13)); t = t.slice(13); } lines.push(t);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 14, h = lines.length * 15 + 8;
    const bx = x - w / 2, by = y - h;
    ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.strokeStyle = '#d9b98a'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 8); else ctx.rect(bx, by, w, h);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 4, by + h - 0.5); ctx.lineTo(x, by + h + 6); ctx.lineTo(x + 4, by + h - 0.5); ctx.fill();
    ctx.fillStyle = '#5a3d20'; lines.forEach((l, i) => ctx.fillText(l, x, by + 15 + i * 15));
    ctx.restore();
  }

  registerLane();

  game.social = { friendship: (id) => st().fr[id] || 0, addFriendship: addFr, neighbours: NB, openMail, openCommunity, emote: doEmote, photo: enterPhoto };
}

const CSS = `
.social-box{display:flex;flex-direction:column;gap:8px;padding-top:8px;max-height:60vh;overflow:auto}
.social-friend{display:flex;gap:10px;align-items:center}
.social-portrait{flex:none;background:rgba(255,240,210,.6);border-radius:10px}
.social-fmid{flex:1;min-width:0}
.social-fname{font-weight:bold}
.social-flv{font-size:12px;margin:2px 0}
.social-fact{display:flex;flex-direction:column;gap:4px}
.social-h{font-weight:bold;font-size:16px}
.social-goal .social-gtitle{font-weight:bold;margin-bottom:6px}
.social-stack{height:12px;border-radius:6px;background:rgba(0,0,0,.1);overflow:hidden;display:flex;margin-bottom:4px}
.social-you{background:#f2a33a;display:block;height:100%}
.social-oth{background:#6fbf8a;display:block;height:100%}
.social-reward{font-size:13px;margin:4px 0;color:#a0622a}
.social-ok{color:#3a9a5a;font-weight:bold}
.social-note.fresh{outline:2px solid #f2a33a}
.social-nh{font-size:12px;color:#8a6a4a;margin-bottom:2px}
.social-chips{display:flex;flex-wrap:wrap;gap:6px}
.social-chip{padding:4px 10px;border-radius:14px;background:rgba(0,0,0,.07);cursor:pointer;font-size:13px}
.social-chip.on{background:#f2a33a;color:#fff}
.social-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px}
.social-gift-item{cursor:pointer;text-align:center;padding:6px}
.social-gi-icon{font-size:26px}.social-gi-name{font-size:12px}.social-gi-like{font-size:11px;color:#d84a6a}
.social-mrow{display:flex;gap:10px;align-items:center;cursor:pointer}
.social-mrow.unread{background:rgba(255,230,160,.5)}
.social-mi{font-size:26px}.social-mm{flex:1}.social-ms{font-weight:bold}
.social-lh{font-weight:bold;font-size:16px}
.social-lb{margin-top:8px;line-height:1.7;white-space:pre-wrap}
.social-att{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.social-reply{white-space:pre-wrap;background:rgba(160,230,190,.35)}
.social-wheel{position:relative;width:260px;height:260px;margin:6px auto}
.social-ebtn{position:absolute;width:56px;height:56px;border-radius:50%;background:#fff8e8;border:2px solid #e0c08a;font-size:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .12s}
.social-ebtn:hover{transform:scale(1.18)}
.social-ecenter{position:absolute;left:100px;top:100px;width:60px;height:60px;border-radius:50%;background:rgba(255,220,140,.5);display:flex;align-items:center;justify-content:center;font-size:30px}
.social-photoui{position:fixed;left:0;right:0;bottom:0;top:0;pointer-events:none;z-index:9999}
.social-photobar{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:8px;pointer-events:auto;background:rgba(0,0,0,.35);padding:8px 12px;border-radius:16px}
.social-photohint{position:absolute;top:12px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.4);color:#fff;padding:4px 12px;border-radius:12px;font-size:12px}
.social-flash{position:fixed;inset:0;background:#fff;opacity:.9;z-index:10000;pointer-events:none;animation:socialflash .4s ease-out forwards}
@keyframes socialflash{to{opacity:0}}
`;
