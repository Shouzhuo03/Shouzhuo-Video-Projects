export const COMMENTS = [
  {
    user: '橘子汽水不加冰',
    text: '老师，您本地的音效包，可以给一份吗 😭',
    likes: 12,
    avatarBg: ['#3a4459', '#252b38'],
    avatarGlyph: '橘',
  },
  {
    user: '睡得着才怪',
    text: '看上你的音效包了 🌚',
    likes: 8,
    avatarBg: ['#4a3c4e', '#2d2430'],
    avatarGlyph: '睡',
  },
  {
    user: '晚风吹过剪辑台',
    text: '😭 老师想要你自己的音效',
    likes: 23,
    avatarBg: ['#36494b', '#222e30'],
    avatarGlyph: '晚',
  },
  {
    user: '半夜还在导出',
    text: '求问这些干脆的点击和转场音效哪找的？',
    likes: 19,
    avatarBg: ['#4a4236', '#2e2922'],
    avatarGlyph: '半',
  },

  {
    user: '一帧不差',
    text: '蹲一个音效合集，太丝滑了 🙏',
    likes: 6,
    avatarBg: ['#3c4356', '#252936'],
    avatarGlyph: '帧',
  },
  {
    user: '阿哲不熬夜',
    text: '每次看你视频都在听音效，能不能打包发一下',
    likes: 15,
    avatarBg: ['#483942', '#2d2329'],
    avatarGlyph: '哲',
  },

  {
    user: '小林剪片中',
    text: '真的求一份本地音效库！！找了好久没这种质感',
    likes: 31,
    avatarBg: ['#37474f', '#212b30'],
    avatarGlyph: '林',
  },
  {
    user: 'Keyframes日常',
    text: '转场那一声风声怎么调的啊',
    likes: 4,
    avatarBg: ['#433e54', '#292634'],
    avatarGlyph: 'K',
  },
  {
    user: '黑咖啡续命',
    text: '求音效包，付费也行 😭',
    likes: 27,
    avatarBg: ['#4d3d38', '#302623'],
    avatarGlyph: '咖',
  },
  {
    user: '野生动效师',
    text: '为什么你的点击声听起来这么高级',
    likes: 11,
    avatarBg: ['#36483e', '#222d27'],
    avatarGlyph: '野',
  },
  {
    user: '渲染进度99%',
    text: '同求！！每次自己配都像廉价素材',
    likes: 9,
    avatarBg: ['#3d4454', '#262a34'],
    avatarGlyph: '渲',
  },
  {
    user: '七月海风',
    text: '老师音效包分享一下吧 🥹',
    likes: 5,
    avatarBg: ['#394b54', '#242f35'],
    avatarGlyph: '海',
  },
  {
    user: '时间轴对齐狂魔',
    text: '这个声画同步太顶了，怎么做到的？',
    likes: 14,
    avatarBg: ['#4a4638', '#2f2c23'],
    avatarGlyph: '轴',
  },
  {
    user: '北冥有剪辑',
    text: '有没有音效教程或者素材包链接',
    likes: 3,
    avatarBg: ['#3f3c52', '#282634'],
    avatarGlyph: '北',
  },
  {
    user: '凌晨三点交片',
    text: '求同款打字和滑动音效，找疯了',
    likes: 17,
    avatarBg: ['#4d3c47', '#31262d'],
    avatarGlyph: '凌',
  },
  {
    user: '像素漫游',
    text: '音效比画面还上头，蹲一个分享 🌚',
    likes: 7,
    avatarBg: ['#374650', '#232c33'],
    avatarGlyph: '像',
  },
  {
    user: '不知名后期',
    text: '能不能开源一下你的音效库啊老师',
    likes: 22,
    avatarBg: ['#44493b', '#2b2e25'],
    avatarGlyph: '后',
  },
  {
    user: '缓动曲线受害者',
    text: '同样用网上的免费包，怎么配不出你这味儿',
    likes: 16,
    avatarBg: ['#4b3e3b', '#302725'],
    avatarGlyph: '缓',
  },
  {
    user: '大橘为重',
    text: '插眼蹲音效包 👀',
    likes: 2,
    avatarBg: ['#4b4437', '#302b23'],
    avatarGlyph: '橘',
  },
  {
    user: '白噪音爱好者',
    text: '那个切镜的扫风太准了，直接撞在切点上',
    likes: 13,
    avatarBg: ['#38474c', '#232d30'],
    avatarGlyph: '白',
  },
];

const PNG_AVATAR_INDICES = new Set([2]);
COMMENTS.forEach((item, idx) => {
  const num = String(idx + 1).padStart(2, '0');
  const ext = PNG_AVATAR_INDICES.has(idx + 1) ? 'png' : 'jpg';
  item.avatar = `/video/segments/seg01/avatars/avatar-${num}.${ext}`;
});
