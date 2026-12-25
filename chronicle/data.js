/* 口袋里的听歌编年史 · 数据文件
 * 来源：netease_reports/2017–2025、qqmusic_reports/2026、poweramp_data/tracks_clean.json
 * 纯静态脚本，双击 index.html 即可读取，无需 fetch / 服务器
 */
window.CHRONICLE_DATA = {
  years: [
    {
      y: 2017, plat: 'ne', artist: '周杰伦', count: '99 次', tagLine: '关键词 世界 · 821',
      kw: '世界', kwNum: 821, color: '#FFD43B', cover: null,
      metrics: [['236h 34m', '听歌时长'], ['1522 首', '听歌数'], ['世界 ×821', '年度关键词']],
      song: '宋岳庭《Life\'s A Struggle》34 次',
      late: '03:00:32 · 07-24 · Mark Petrie《Go Time》',
      lateShort: '03:00:32', lateDate: '2017-07-24', lateSong: 'Mark Petrie《Go Time》',
      quote: '42 天听到深夜，「世界」在歌词里出现 821 次。年度 Top10 里宋岳庭、马思唯、以冬、Linkin Park 挨着排，口味从一开始就不挑门派。'
    },
    {
      y: 2018, plat: 'ne', artist: '祖娅纳惜', count: '50 次', tagLine: '关键词 永远 · 350',
      kw: '永远', kwNum: 350, color: '#C9B6FF', cover: null,
      metrics: [['185h 15m', '听歌时长'], ['1427 首', '听歌数'], ['永远 ×350', '年度关键词']],
      song: 'Fly Project《Toca Toca》27 次',
      late: '深夜 12 点后 · 共 26 天',
      lateShort: '26 天', lateDate: '2018 · 深夜记录', lateSong: '26 天听到深夜',
      quote: '关键词「永远」350 次；1 月 3 日单日循环 KNA Connected《China》12 次。年度歌手是古风 / 二次元翻唱的祖娅纳惜，评论 0 条却获赞 47。'
    },
    {
      y: 2019, plat: 'ne', artist: 'Redfoo', count: '110 次', tagLine: '常听时段 日间',
      kw: '日间', kwNum: null, color: '#2DD4A2', cover: null,
      metrics: [['339h 08m', '听歌时长'], ['日间', '常听时段'], ['Redfoo 110次', '年度歌手']],
      song: '《Party Train》68 次 + 《Juicy Wiggle》42 次',
      late: '03:47:49 · 05-24 · Khalid《Young Dumb & Broke》',
      lateShort: '03:47:49', lateDate: '2019-05-24', lateSong: 'Khalid《Young Dumb & Broke》',
      quote: '常听时段从「晚上」翻成「日间」，却还是留了一条凌晨 03:47 的尾巴。Redfoo 一人贡献 110 次，纯派对电音之年。'
    },
    {
      y: 2020, plat: 'ne', artist: 'Linkin Park', count: '—', tagLine: '个人标签 流行',
      kw: '流行', kwNum: null, color: '#FF5B45', cover: null,
      metrics: [['505h 41m', '听歌时长'], ['3193 首', '听歌数'], ['流行', '个人标签']],
      song: 'Eminem / Gwen《Kings Never Die》',
      late: '03:55:52 · 07-26 · 王菲《但愿人长久》',
      lateShort: '03:55:52', lateDate: '2020-07-26', lateSong: '王菲《但愿人长久》',
      quote: '51 天听到深夜；音乐足迹横跨 10 国 78,027 公里；唯一买过的数字专辑是 45 元 Taylor Swift《folklore》；给《Seven Nation Army》评论「开口跪」，获赞 0。'
    },
    {
      y: 2021, plat: 'ne', artist: '蔡依林', count: '85 次', tagLine: '关键词 世界 · 521',
      kw: '世界', kwNum: 521, color: '#335CFF', cover: 'assets/ne_2021.jpg',
      metrics: [['210.8h', '听歌时长'], ['1621 首', '听歌数'], ['世界 ×521', '年度关键词']],
      song: '岩崎琢《Awake》46 次（听了 34 天）',
      late: '03:55:42 · 12-07 · Queen《Bohemian Rhapsody》',
      lateShort: '03:55:42', lateDate: '2021-12-07', lateSong: 'Queen《Bohemian Rhapsody》',
      quote: '「世界」回归，新接触 623 位歌手、128 种曲风，探索欲巅峰；标签「行走的电子氛围催化剂」，超过全站 99% 听众。'
    },
    {
      y: 2022, plat: 'ne', artist: '宇多田ヒカル', count: '207 次', tagLine: '年度歌 化身孤岛的鲸',
      kw: '孤岛的鲸', kwNum: null, color: '#C9B6FF', cover: 'assets/ne_2022.jpg',
      metrics: [['273h 22m', '听歌时长'], ['1279 首', '听歌数'], ['207 次', '年度歌手']],
      song: '不才《化身孤岛的鲸》65 次（57 天）',
      late: '03:14:32 · 02-04 · Eminem《Rap God》',
      lateShort: '03:14:32', lateDate: '2022-02-04', lateSong: 'Eminem《Rap God》',
      quote: '宇多田光四首经典各听 44–51 次；累计红心 799 首。这一年听歌像躲进自己的孤岛，安静但浓度极高。'
    },
    {
      y: 2023, plat: 'ne', artist: '二手玫瑰', count: '163 次', tagLine: '关键词 自由 · 246',
      kw: '自由', kwNum: 246, color: '#FF9F1C', cover: 'assets/ne_2023.jpg',
      metrics: [['318h 12m', '听歌时长'], ['1310 首', '听歌数'], ['自由 ×246', '年度关键词']],
      song: '唐朝乐队《梦回唐朝》103 次（41 天）',
      late: '03:58:50 · 03-09 · 最晚听歌',
      lateShort: '03:58:50', lateDate: '2023-03-09', lateSong: '全年最晚一次播放',
      quote: '《我要开花》94 次、《仙儿》38 次，东北摇滚配「自由」；差两分钟就破凌晨四点，是九年里熬得最晚的一年。'
    },
    {
      y: 2024, plat: 'ne', artist: '橙子Miu', count: '6 次', tagLine: '关键词 爱 · 84',
      kw: '爱', kwNum: 84, color: '#FF9EB5', cover: 'assets/ne_2024.jpg',
      metrics: [['1h 54m 49s', '听歌时长'], ['34 次', '全年播放'], ['爱 ×84', '年度关键词']],
      song: '《“很好的歌”》6 次 · 全服年度听众仅 69 人',
      late: '03:05:14 · 01-17',
      lateShort: '03:05:14', lateDate: '2024-01-17', lateSong: '只剩 34 次播放也照样熬夜',
      quote: '半年空窗，全年只听 34 次、1 小时 54 分，几乎全靠家庭音箱。6 次就唱成年度歌，新发掘歌手第 1 名是雷军，秋季代表曲《Are You OK》。'
    },
    {
      y: 2025, plat: 'ne', artist: '中森明菜', count: '各 1 次', tagLine: '关键词 爱 · 97',
      kw: '爱', kwNum: 97, color: '#FFD43B', cover: 'assets/ne_2025.jpg',
      metrics: [['4 天', '有效听歌天数'], ['约 31 首', '曲目范围'], ['爱 ×97', '年度关键词']],
      song: '李荣浩《不将就》2 次 · 王心凌《大眠》',
      late: '全年有效听歌仅 4 天',
      lateShort: '仅 4 天', lateDate: '2025 · 全年', lateSong: '最长连续听歌 1 天',
      quote: '网易云几乎停更，却收到李荣浩与郭顶的年度来信。郭顶写：「在我们即将无限靠近智能的未来时，请记得你的独一无二依然珍贵。」'
    },
    {
      y: 2026, plat: 'qq', artist: '周杰伦', count: '187 次', tagLine: '关键词 远方 · 220',
      kw: '远方', kwNum: 220, color: '#FF5B45', cover: 'assets/qq_2026.jpg',
      metrics: [['39h 31m 43s', '听歌时长'], ['552 首', '听歌数'], ['远方 ×220', '年度关键词']],
      song: '《那天下雨了》21 次 · 《太阳之子》占全年 19.4%',
      late: '周日深夜最活跃',
      lateShort: '28 天', lateDate: '2026 · 有效听歌天数', lateSong: '3/4/5/7 月集中爆发',
      quote: 'QQ 音乐 16 年老号，全年只听了 28 天，3 月 25 日《那天下雨了》开声后 TOP12 全被《太阳之子》屠榜；称号「竞选者」，心理年龄 27.5 岁。'
    }
  ],
  lateYears: [2017, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
  keywords: [
    ['2017', '世界', 821, '#FFD43B'],
    ['2018', '永远', 350, '#C9B6FF'],
    ['2021', '世界', 521, '#2DD4A2'],
    ['2023', '自由', 246, '#FF9F1C'],
    ['2024', '爱', 84, '#FF9EB5'],
    ['2025', '爱', 97, '#FFD43B'],
    ['2026', '远方', 220, '#FF5B45']
  ],
  links: [
    { badge: '跨 9 年', cls: '', title: '周杰伦：从 99 次到 187 次', desc: '2017 年在网易云以 <strong>99 次</strong>拿下年度歌手；2026 年在 QQ 音乐以 <strong>187 次 / 8h23m</strong> 再度登顶，「曜石粉丝」。中间隔了八年、换了两三个平台，兜兜转转还是他。', chain: ['2017 网易云 99次', '2018–2025 九连跳', '2026 QQ 187次'] },
    { badge: '双平台真爱', cls: 'lc-badge--c', title: '《甲乙丙丁》：QQ 与本地同时上榜', desc: '李佳薇《甲乙丙丁》在 Poweramp 以 <strong>8 次</strong>拿下本地计次榜第一（12-16 凌晨 01:26），QQ 音乐 2026 默认展示曲第 2 首也是它。', chain: ['Poweramp #1 · 8次', 'QQ 默认曲 #2', '凌晨 01:26'] },
    { badge: '站内联动', cls: 'lc-badge--a', title: '《旗帜上的中国》：站内站外同一首', desc: 'Poweramp 本地 FLAC 听了 <strong>4 次</strong>（12-18 15:41），而你的个人站首页内嵌的 20 秒副歌试听正是这首青士《旗帜上的中国》。口袋里的歌，真的从手机漏到了网页上。', chain: ['本地 FLAC · 4次', '首页副歌试听', '「红色旗帜是中国的脊梁」'] },
    { badge: '口味延续', cls: 'lc-badge--b', title: '蔡依林、Linkin Park、宇多田光都在', desc: '2021 网易云年度歌手蔡依林 <strong>85 次</strong> → 2026 本地循环《Bloody Mary》6 / 《DIY》5；2020 年度歌手 Linkin Park → 本地《In the End》《Given Up》；2022 宇多田光 207 次 → 本地《One Last Kiss》。', chain: ['网易云 2017–2025', 'Poweramp 443 首', '同一张耳朵'] }
  ],
  topSongs: [
    ['甲乙丙丁 (你我怎么两清)', '李佳薇', '8 次'],
    ['情非得已', '庾澄庆', '7 次'],
    ['Bloody Mary', '蔡依林', '6 次'],
    ['DIY', '蔡依林', '5 次'],
    ['旗帜上的中国', '青士', '4 次']
  ]
};
