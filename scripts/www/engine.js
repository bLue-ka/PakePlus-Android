/*
 * 练一个 · 动作库与计算引擎
 * 纯数据 + 纯函数，不依赖 DOM，浏览器与 Node 都能直接跑。
 *
 * 数据约定：
 *   exercise: { id, name, group, equip, level, mode, avoid, cue }
 *   prescription: { exId, sets, low, high, seconds, rest }
 *   plan day: { id, name, focus, items: [prescription] }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FitEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EQUIP = [
    { id: 'body', label: '徒手' },
    { id: 'dumbbell', label: '哑铃' },
    { id: 'band', label: '弹力带' },
    { id: 'bar', label: '单杠 / 双杠' },
    { id: 'smith', label: '史密斯机' },
    { id: 'cable', label: '绳索 / 龙门架' }
  ];
  var EQUIP_LABEL = { body: '徒手', dumbbell: '哑铃', band: '弹力带', bar: '单杠', smith: '史密斯机', cable: '绳索' };

  var MUSCLES = ['胸', '背', '肩', '二头', '三头', '腿', '臀', '核心', '有氧', '全身', '灵活'];

  var LIMITS = [
    { id: 'knee', label: '膝盖' },
    { id: 'back', label: '腰背' },
    { id: 'shoulder', label: '肩膀' }
  ];

  var GOALS = [
    { id: 'fatloss', label: '减脂', desc: '高次数 + 短休息，练完补一段有氧', kcal: 0.82, protein: 2.0 },
    { id: 'muscle', label: '增肌', desc: '中等次数、充分休息，追求容量', kcal: 1.12, protein: 1.8 },
    { id: 'strength', label: '力量', desc: '低次数、长休息，动作做重做稳', kcal: 1.06, protein: 1.8 },
    { id: 'keep', label: '保持健康', desc: '均衡训练，不追极限，能长期坚持', kcal: 1.0, protein: 1.5 }
  ];
  var LEVELS = [
    { id: 1, label: '新手', desc: '几乎没练过，或停了半年以上' },
    { id: 2, label: '有基础', desc: '规律训练 3–12 个月' },
    { id: 3, label: '进阶', desc: '系统训练 1 年以上' }
  ];

  /* ------------------------------------------------------------------ *
   * 动作库
   * avoid: knee / back / shoulder，命中用户限制时不再出现在推荐里
   * ------------------------------------------------------------------ */
  var EXERCISES = [
    /* 胸 */
    { id: 'db-bench', name: '哑铃卧推', group: '胸', equip: 'dumbbell', level: 1, mode: 'reps', avoid: [], cue: '仰卧屈膝，哑铃落至胸侧，推起时不要锁死肘' },
    { id: 'floor-press', name: '哑铃地板卧推', group: '胸', equip: 'dumbbell', level: 1, mode: 'reps', avoid: [], cue: '肘部轻触地面即推起，控制下放速度' },
    { id: 'pushup', name: '标准俯卧撑', group: '胸', equip: 'body', level: 1, mode: 'reps', avoid: [], cue: '身体成一条线，胸接近地面再推起' },
    { id: 'incline-pushup', name: '上斜俯卧撑', group: '胸', equip: 'body', level: 1, mode: 'reps', avoid: [], cue: '手撑在台面或椅子上，适合新手建立推力' },
    { id: 'wide-pushup', name: '宽距俯卧撑', group: '胸', equip: 'body', level: 2, mode: 'reps', avoid: [], cue: '手距约 1.5 倍肩宽，更多刺激胸外侧' },
    { id: 'pike-pushup', name: '折刀俯卧撑', group: '胸', equip: 'body', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '臀部抬高成倒 V，头向地面下沉，偏向上胸' },
    { id: 'db-incline', name: '哑铃上斜卧推', group: '胸', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '椅背调到 30° 左右，哑铃落在上胸位置' },
    { id: 'db-fly', name: '哑铃飞鸟', group: '胸', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '肘微屈固定，弧线下落直到胸有拉伸感' },
    { id: 'band-chest', name: '弹力带站姿推胸', group: '胸', equip: 'band', level: 1, mode: 'reps', avoid: [], cue: '带子绕过背部，向前推到手臂伸直，控制回放' },
    { id: 'dips', name: '双杠臂屈伸', group: '胸', equip: 'bar', level: 3, mode: 'reps', avoid: ['shoulder'], cue: '身体略前倾，下到肩略低于肘再推起' },
    { id: 'smith-bench', name: '史密斯卧推', group: '胸', equip: 'smith', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '躺平，杠铃落到胸中下，肩胛收紧，推起不外翻' },
    { id: 'smith-incline', name: '史密斯上斜卧推', group: '胸', equip: 'smith', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '靠背 30°，杠铃对准上胸，肘略内收' },
    { id: 'smith-fly', name: '史密斯飞鸟', group: '胸', equip: 'smith', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '肘微屈固定，向中间夹到胸收紧，别用肩推' },
    { id: 'cable-down-fly', name: '绳索向下夹胸', group: '胸', equip: 'cable', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '绳把挂高处，肘微屈向斜下夹到腹前，胸口迎向双手' },

    /* 背 */
    { id: 'db-row', name: '哑铃单臂划船', group: '背', equip: 'dumbbell', level: 1, mode: 'reps', avoid: ['back'], cue: '一手撑椅，背部平直，肘贴身体向后拉' },
    { id: 'band-pulldown', name: '弹力带高位下拉', group: '背', equip: 'band', level: 1, mode: 'reps', avoid: [], cue: '跪姿固定带子，肘向下向后拉，感受背阔肌' },
    { id: 'band-row', name: '弹力带坐姿划船', group: '背', equip: 'band', level: 1, mode: 'reps', avoid: ['back'], cue: '脚蹬带子坐直，肘贴身向后，肩胛收紧' },
    { id: 'db-rdl', name: '哑铃罗马尼亚硬拉', group: '背', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['back'], cue: '背挺直，屈髋把哑铃沿腿下放，到腘绳肌有拉伸' },
    { id: 'db-pullover', name: '哑铃直臂上拉', group: '背', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '仰卧，手臂近乎伸直，把头后方向划弧' },
    { id: 'superman', name: '俯卧挺身', group: '背', equip: 'body', level: 1, mode: 'reps', avoid: ['back'], cue: '俯卧同时抬起手脚，下背发力，别甩' },
    { id: 'inverted-row', name: '反向划船', group: '背', equip: 'bar', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '身体挺直，胸口贴向横杆再缓慢下放' },
    { id: 'pullup', name: '引体向上', group: '背', equip: 'bar', level: 3, mode: 'reps', avoid: ['shoulder'], cue: '肩胛先下沉再拉，下巴过杠，控制下放' },
    { id: 'band-facepull', name: '弹力带面拉', group: '背', equip: 'band', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '带子拉向额头，肘高于手腕，后束发力' },
    { id: 'db-shrug', name: '哑铃耸肩', group: '背', equip: 'dumbbell', level: 1, mode: 'reps', avoid: [], cue: '手臂自然下垂，肩峰向耳朵方向抬，停一下再放' },
    { id: 'smith-row', name: '史密斯俯身划船', group: '背', equip: 'smith', level: 2, mode: 'reps', avoid: ['back'], cue: '屈髋约 45°，肘贴身向后拉，肩胛收紧' },
    { id: 'smith-shrug', name: '史密斯耸肩', group: '背', equip: 'smith', level: 1, mode: 'reps', avoid: [], cue: '站直握杠，肩峰向耳朵抬，别转肩' },
    { id: 'lat-pulldown', name: '宽距高位下拉', group: '背', equip: 'cable', level: 1, mode: 'reps', avoid: [], cue: '宽握，肘向下向后拉，把杠拉到锁骨附近' },
    { id: 'lat-pulldown-close', name: '窄距高位下拉', group: '背', equip: 'cable', level: 1, mode: 'reps', avoid: [], cue: '窄握把手，胸口迎向把手，感受背阔肌拉伸' },
    { id: 'pulldown-single', name: '单侧下拉', group: '背', equip: 'cable', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '单手拉，躯干稍侧倾，肘贴身体向下' },
    { id: 'straight-arm-pulldown', name: '直臂下压', group: '背', equip: 'cable', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '手臂近乎伸直，用背把横杆压到大腿前' },

    /* 肩 */
    { id: 'db-press', name: '哑铃肩上推举', group: '肩', equip: 'dumbbell', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '坐姿或站姿，哑铃从耳侧推到头顶，别耸肩' },
    { id: 'db-lateral', name: '哑铃侧平举', group: '肩', equip: 'dumbbell', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '肘微屈，向两侧抬到与肩同高，控制下放' },
    { id: 'db-rear-fly', name: '哑铃俯身飞鸟', group: '肩', equip: 'dumbbell', level: 1, mode: 'reps', avoid: ['back'], cue: '俯身背部平直，肘微屈向两侧抬，练后束' },
    { id: 'db-front-raise', name: '哑铃前平举', group: '肩', equip: 'dumbbell', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '交替向前抬到肩高，别借力甩' },
    { id: 'band-lateral', name: '弹力带侧平举', group: '肩', equip: 'band', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '脚踩带子，向两侧抬至肩高' },
    { id: 'arnold-press', name: '阿诺德推举', group: '肩', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '掌心朝内起，推起时旋到掌心向前' },
    { id: 'smith-press', name: '史密斯肩上推举', group: '肩', equip: 'smith', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '坐姿背贴靠垫，杠从下巴推到头顶，别耸肩' },
    { id: 'cable-face-pull', name: '绳索面拉', group: '肩', equip: 'cable', level: 1, mode: 'reps', avoid: [], cue: '绳把拉向额头，肘高于手腕，后束和上背发力' },
    { id: 'y-raise', name: 'Y 字举', group: '肩', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '俯身或斜板，手臂斜向上举成 Y 形，肩胛下沉' },

    /* 二头 */
    { id: 'db-curl', name: '哑铃弯举', group: '二头', equip: 'dumbbell', level: 1, mode: 'reps', avoid: [], cue: '肘固定在体侧，只让小臂动，下放慢' },
    { id: 'hammer-curl', name: '锤式弯举', group: '二头', equip: 'dumbbell', level: 1, mode: 'reps', avoid: [], cue: '掌心相对握铃，向上弯举，腕别翻' },
    { id: 'band-curl', name: '弹力带弯举', group: '二头', equip: 'band', level: 1, mode: 'reps', avoid: [], cue: '脚踩带子，肘贴身，顶峰收紧一下' },
    { id: 'chinup', name: '反手引体向上', group: '二头', equip: 'bar', level: 3, mode: 'reps', avoid: ['shoulder'], cue: '掌心朝自己，二头与背一起发力' },

    /* 三头 */
    { id: 'db-overhead-ext', name: '哑铃颈后臂屈伸', group: '三头', equip: 'dumbbell', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '双手托铃过头顶，肘朝前，小臂伸展' },
    { id: 'bench-dips', name: '凳上臂屈伸', group: '三头', equip: 'body', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '背对椅子手撑边缘，屈肘下沉再撑起' },
    { id: 'db-kickback', name: '哑铃俯身臂屈伸', group: '三头', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['back'], cue: '俯身肘抬高固定，向后伸展到手臂伸直' },
    { id: 'close-pushup', name: '窄距俯卧撑', group: '三头', equip: 'body', level: 2, mode: 'reps', avoid: ['shoulder'], cue: '双手在胸下靠拢，肘贴身，练三头' },
    { id: 'band-pushdown', name: '弹力带下压', group: '三头', equip: 'band', level: 1, mode: 'reps', avoid: [], cue: '带子挂高处，肘固定，向下压到伸直' },
    { id: 'cable-overhead-ext', name: '绳索过头臂屈伸', group: '三头', equip: 'cable', level: 1, mode: 'reps', avoid: ['shoulder'], cue: '背对绳把，肘朝前固定，小臂向前上方伸直' },
    { id: 'cable-bent-over-ext', name: '俯身绳索屈伸', group: '三头', equip: 'cable', level: 2, mode: 'reps', avoid: ['back'], cue: '俯身肘抬高固定，向后方伸直到手臂伸直' },

    /* 腿 */
    { id: 'bw-squat', name: '徒手深蹲', group: '腿', equip: 'body', level: 1, mode: 'reps', avoid: ['knee'], cue: '脚同肩宽，下蹲到大腿平行，膝盖对脚尖' },
    { id: 'goblet-squat', name: '高脚杯深蹲', group: '腿', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['knee'], cue: '抱哑铃在胸前，肘在膝内侧，蹲到大腿平行' },
    { id: 'lunge', name: '箭步蹲', group: '腿', equip: 'body', level: 1, mode: 'reps', avoid: ['knee'], cue: '前后脚分开，后膝近地，躯干直立' },
    { id: 'db-lunge', name: '哑铃箭步蹲', group: '腿', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['knee'], cue: '双手持铃，步幅大一点，前膝别内扣' },
    { id: 'bulgarian', name: '保加利亚分腿蹲', group: '腿', equip: 'dumbbell', level: 3, mode: 'reps', avoid: ['knee'], cue: '后脚搭椅，重心垂直下沉，前腿发力' },
    { id: 'stepup', name: '登台阶', group: '腿', equip: 'body', level: 1, mode: 'reps', avoid: ['knee'], cue: '整只脚踩上台阶，靠前腿发力站起' },
    { id: 'sumo-squat', name: '相扑深蹲', group: '腿', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['knee'], cue: '脚外八宽站，哑铃在体前，蹲到平行' },
    { id: 'calf-raise', name: '提踵', group: '腿', equip: 'body', level: 1, mode: 'reps', avoid: [], cue: '前脚掌踩高一点，踮到最高停一下' },
    { id: 'wall-sit', name: '靠墙静蹲', group: '腿', equip: 'body', level: 1, mode: 'time', avoid: ['knee'], cue: '背贴墙，大腿平行地面，膝盖别过脚尖' },
    { id: 'leg-curl-db', name: '哑铃单腿硬拉', group: '腿', equip: 'dumbbell', level: 2, mode: 'reps', avoid: ['back'], cue: '单腿站，屈髋俯身，另一腿向后伸，背部平直' },
    { id: 'smith-squat', name: '史密斯深蹲', group: '腿', equip: 'smith', level: 1, mode: 'reps', avoid: ['knee'], cue: '脚略前于杠，下蹲时膝盖对脚尖，蹲到大腿平行' },
    { id: 'smith-lunge', name: '史密斯箭步蹲', group: '腿', equip: 'smith', level: 2, mode: 'reps', avoid: ['knee'], cue: '杠在斜方肌上，前脚踩稳，后膝下沉近地' },
    { id: 'smith-rdl', name: '史密斯罗马尼亚硬拉', group: '腿', equip: 'smith', level: 2, mode: 'reps', avoid: ['back'], cue: '膝微屈，屈髋把杠沿腿下放，到腘绳肌拉伸' },
    { id: 'smith-calf', name: '史密斯提踵', group: '腿', equip: 'smith', level: 1, mode: 'reps', avoid: [], cue: '前脚掌踩杠下垫板，踮到最高停一秒' },
    { id: 'smith-adduction', name: '史密斯夹腿', group: '腿', equip: 'smith', level: 1, mode: 'reps', avoid: [], cue: '侧向站，杠贴近大腿内侧，双腿向中间夹紧' },

    /* 臀 */
    { id: 'hip-thrust', name: '臀桥', group: '臀', equip: 'body', level: 1, mode: 'reps', avoid: [], cue: '脚跟发力顶髋，顶端夹紧臀部停一下' },
    { id: 'db-hip-thrust', name: '哑铃臀推', group: '臀', equip: 'dumbbell', level: 2, mode: 'reps', avoid: [], cue: '肩胛撑在椅边，哑铃在髋上，顶到躯干水平' },
    { id: 'glute-kickback', name: '弹力带后踢腿', group: '臀', equip: 'band', level: 1, mode: 'reps', avoid: [], cue: '带子套脚踝，腿向后伸到臀收紧' },
    { id: 'abduction', name: '侧卧抬腿', group: '臀', equip: 'body', level: 1, mode: 'reps', avoid: [], cue: '侧卧，腿伸直向上抬，臀中肌发力' },
    { id: 'smith-hip-thrust', name: '史密斯臀推', group: '臀', equip: 'smith', level: 2, mode: 'reps', avoid: [], cue: '背靠长椅，杠在髋上垫好，顶到躯干水平' },

    /* 核心 */
    { id: 'plank', name: '平板支撑', group: '核心', equip: 'body', level: 1, mode: 'time', avoid: ['back'], cue: '肘在肩下，收紧腹部和臀部，别塌腰' },
    { id: 'side-plank', name: '侧平板支撑', group: '核心', equip: 'body', level: 2, mode: 'time', avoid: ['shoulder'], cue: '肘在肩下，身体成一条线，髋别下沉' },
    { id: 'crunch', name: '卷腹', group: '核心', equip: 'body', level: 1, mode: 'reps', avoid: ['back'], cue: '下背贴地，用腹肌把肩胛骨卷离地面' },
    { id: 'deadbug', name: '死虫', group: '核心', equip: 'body', level: 1, mode: 'reps', avoid: ['back'], cue: '对侧手脚缓慢伸直，腰始终贴地' },
    { id: 'bird-dog', name: '鸟狗式', group: '核心', equip: 'body', level: 1, mode: 'reps', avoid: ['back'], cue: '四点支撑，对侧手脚伸直，骨盆保持水平' },
    { id: 'russian-twist', name: '俄罗斯转体', group: '核心', equip: 'body', level: 2, mode: 'reps', avoid: ['back'], cue: '坐姿后仰，转体带动肩，别只甩手' },
    { id: 'leg-raise', name: '仰卧举腿', group: '核心', equip: 'body', level: 2, mode: 'reps', avoid: ['back'], cue: '下背贴地，腿放到接近地面再抬起' },
    { id: 'hanging-knee-raise', name: '悬垂举膝', group: '核心', equip: 'bar', level: 3, mode: 'reps', avoid: ['shoulder'], cue: '悬挂稳定身体，膝盖朝胸口收' },
    { id: 'hollow-hold', name: '空心支撑', group: '核心', equip: 'body', level: 2, mode: 'time', avoid: ['back'], cue: '下背压地，手脚离地，腹部持续收紧' },
    { id: 'mountain-climber', name: '登山跑', group: '核心', equip: 'body', level: 2, mode: 'time', avoid: ['knee', 'shoulder'], cue: '手撑地，交替提膝，臀别上下跳' },

    /* 有氧 / 全身 */
    { id: 'jumping-jack', name: '开合跳', group: '有氧', equip: 'body', level: 1, mode: 'time', avoid: ['knee'], cue: '落地轻一点，保持节奏' },
    { id: 'jump-rope', name: '跳绳', group: '有氧', equip: 'body', level: 1, mode: 'time', avoid: ['knee'], cue: '手腕摇绳，前脚掌落地' },
    { id: 'burpee', name: '波比跳', group: '全身', equip: 'body', level: 2, mode: 'time', avoid: ['knee', 'back', 'shoulder'], cue: '下蹲撑地→后跳→收腿→起身跳，控制呼吸' },
    { id: 'high-knees', name: '高抬腿', group: '有氧', equip: 'body', level: 1, mode: 'time', avoid: ['knee'], cue: '原地快跑，膝盖抬到髋高' },
    { id: 'walk', name: '快走', group: '有氧', equip: 'body', level: 1, mode: 'time', avoid: [], cue: '抬头挺胸，能说话但略喘的强度' },
    { id: 'farmer-carry', name: '农夫行走', group: '全身', equip: 'dumbbell', level: 1, mode: 'time', avoid: ['back'], cue: '双手持重物走直线，肩背收紧别晃' },

    /* 灵活 */
    { id: 'cat-cow', name: '猫牛式', group: '灵活', equip: 'body', level: 1, mode: 'time', avoid: [], cue: '四点支撑，随呼吸拱背和塌腰，速度慢' },
    { id: 'hip-flexor-stretch', name: '髋屈肌拉伸', group: '灵活', equip: 'body', level: 1, mode: 'time', avoid: [], cue: '单膝跪地，骨盆向前送，感受髋前侧拉伸' },
    { id: 'thoracic-rotate', name: '胸椎旋转', group: '灵活', equip: 'body', level: 1, mode: 'time', avoid: [], cue: '四点支撑，单手绕头向上打开胸口' },
    { id: 'shoulder-dislocate', name: '弹力带绕肩', group: '灵活', equip: 'band', level: 1, mode: 'time', avoid: [], cue: '双手拉带，手臂伸直从体前绕到体后' }
  ];

  var BY_ID = {};
  EXERCISES.forEach(function (e) { BY_ID[e.id] = e; });

  /* 每组默认节奏：打算给“快速生成”和“添加动作”用，用户可再改 */
  var GOAL_STYLE = {
    fatloss: { sets: 3, reps: [12, 15], rest: 45, seconds: 40 },
    muscle: { sets: 4, reps: [8, 12], rest: 90, seconds: 35 },
    strength: { sets: 4, reps: [4, 6], rest: 150, seconds: 40 },
    keep: { sets: 3, reps: [10, 12], rest: 75, seconds: 35 }
  };

  function prescription(ex, goal, level) {
    var g = GOAL_STYLE[goal] || GOAL_STYLE.keep;
    var lvl = level || 1;
    if (ex.mode === 'time') {
      var sec = ex.group === '有氧' ? 60 : g.seconds;
      return { exId: ex.id, sets: 3, low: sec, high: sec, seconds: sec, rest: Math.max(45, g.rest - 15) };
    }
    var sets = g.sets;
    if (ex.group === '核心' || ex.group === '灵活' || ex.group === '二头' || ex.group === '三头') sets -= 1;
    if (lvl === 1) sets -= 1;
    if (lvl === 3 && ex.group !== '核心') sets += 0;
    sets = Math.max(2, Math.min(6, sets));
    var low = g.reps[0], high = g.reps[1];
    if (ex.equip === 'body') { low += 2; high += 3; }
    return { exId: ex.id, sets: sets, low: low, high: high, seconds: g.seconds, rest: g.rest };
  }

  function estimateMinutes(items, profile) {
    var total = 0;
    items.forEach(function (it) {
      var ex = BY_ID[it.exId];
      if (!ex) return;
      var perSet = ex.mode === 'time' ? (it.seconds || 35) : 38;
      total += it.sets * perSet + Math.max(0, it.sets - 1) * (it.rest || 75) + 20;
    });
    return Math.round(total / 60);
  }

  function setsDone(items) {
    var n = 0;
    items.forEach(function (it) {
      it.sets.forEach(function (s) { if (s.done) n++; });
    });
    return n;
  }
  function volumeOf(items) {
    var v = 0;
    items.forEach(function (it) {
      it.sets.forEach(function (s) { if (s.done) v += (+s.weight || 0) * (+s.reps || 0); });
    });
    return Math.round(v);
  }

  function allowedExercises(profile) {
    var eq = profile.equip || profile.equipment || ['body'];
    var equip = eq.concat(['body']).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var limits = profile.limits || [];
    return EXERCISES.filter(function (e) {
      if (equip.indexOf(e.equip) < 0) return false;
      if (e.avoid.some(function (a) { return limits.indexOf(a) >= 0; })) return false;
      return true;
    });
  }

  /* 快速生成：按天数给一个常见分化，再把动作填进各天 */
  var TEMPLATES = {
    2: [
      { name: '全身 A', slots: [['胸', 1], ['背', 1], ['腿', 1], ['臀', 1], ['核心', 1]] },
      { name: '全身 B', slots: [['肩', 1], ['二头', 1], ['三头', 1], ['腿', 1], ['核心', 1], ['有氧', 1]] }
    ],
    3: [
      { name: '推 · 胸肩三头', slots: [['胸', 2], ['肩', 2], ['三头', 1]] },
      { name: '拉 · 背二头', slots: [['背', 2], ['二头', 1], ['肩', 1], ['核心', 1]] },
      { name: '腿 · 臀核心', slots: [['腿', 2], ['臀', 2], ['核心', 1]] }
    ],
    4: [
      { name: '上肢 A · 胸肩', slots: [['胸', 2], ['肩', 1], ['三头', 1], ['核心', 1]] },
      { name: '下肢 A · 腿臀', slots: [['腿', 2], ['臀', 2], ['核心', 1]] },
      { name: '上肢 B · 背二头', slots: [['背', 2], ['二头', 1], ['肩', 1], ['核心', 1]] },
      { name: '下肢 B · 腿臀', slots: [['腿', 2], ['臀', 1], ['有氧', 1], ['核心', 1]] }
    ],
    5: [
      { name: '胸 · 三头', slots: [['胸', 3], ['三头', 1], ['核心', 1]] },
      { name: '背 · 二头', slots: [['背', 3], ['二头', 1], ['核心', 1]] },
      { name: '腿 · 臀', slots: [['腿', 3], ['臀', 1], ['核心', 1]] },
      { name: '肩 · 手臂', slots: [['肩', 2], ['二头', 1], ['三头', 1], ['核心', 1]] },
      { name: '全身 · 有氧', slots: [['有氧', 2], ['核心', 2], ['灵活', 1]] }
    ]
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function generatePlan(profile, seed) {
    var rnd = mulberry32(seed || Date.now());
    var days = Math.max(2, Math.min(5, +profile.days || 3));
    var pool = allowedExercises(profile);
    var tpl = TEMPLATES[days] || TEMPLATES[3];
    var used = {};
    var out = [];

    tpl.forEach(function (day, di) {
      var items = [];
      day.slots.forEach(function (slot) {
        var group = slot[0], count = slot[1];
        var picked = 0, guard = 0;
        while (picked < count && guard++ < 40) {
          var cands = pool.filter(function (e) {
            return e.group === group && !used[e.id];
          });
          if (!cands.length) break;
          /* 优先接近水平，其次随机，避免每次一样 */
          cands.sort(function (x, y) {
            var dx = Math.abs(x.level - (profile.level || 1));
            var dy = Math.abs(y.level - (profile.level || 1));
            if (dx !== dy) return dx - dy;
            return rnd() - 0.5;
          });
          var pick = cands[Math.floor(rnd() * Math.min(2, cands.length))];
          used[pick.id] = true;
          items.push(prescription(pick, profile.goal, profile.level));
          picked++;
        }
      });
      /* 超时就砍掉最后面的动作（保底 2 个） */
      var cap = (+profile.minutes || 45) + 10;
      while (items.length > 2 && estimateMinutes(items, profile) > cap) items.pop();
      var focus = focusOf(items);
      out.push({ id: 'd' + (di + 1) + '-' + Math.floor(rnd() * 900 + 100), name: day.name, focus: focus, items: items });
    });
    return { v: 2, seed: seed, days: out };
  }

  function focusOf(items) {
    var seen = {}, order = [];
    items.forEach(function (it) {
      var ex = BY_ID[it.exId];
      if (!ex || ex.group === '灵活' || seen[ex.group]) return;
      seen[ex.group] = true; order.push(ex.group);
    });
    return order.slice(0, 3).join(' · ');
  }

  /* ---------------- 饮食 ---------------- */

  /* 按 100g 计：热量 / 蛋白质 / 碳水 / 脂肪 */
  var FOODS = [
    { id: 'f-chicken', name: '鸡胸肉', kcal: 165, p: 31, c: 0, f: 3.6 },
    { id: 'f-chicken-leg', name: '鸡腿肉（去皮）', kcal: 177, p: 24, c: 0, f: 8 },
    { id: 'f-beef', name: '瘦牛肉', kcal: 250, p: 26, c: 0, f: 15 },
    { id: 'f-pork-tender', name: '猪里脊', kcal: 143, p: 20, c: 0, f: 6 },
    { id: 'f-fish', name: '鲈鱼', kcal: 105, p: 18.6, c: 0, f: 3.4 },
    { id: 'f-salmon', name: '三文鱼', kcal: 208, p: 20, c: 0, f: 13 },
    { id: 'f-shrimp', name: '虾仁', kcal: 99, p: 24, c: 0, f: 0.3 },
    { id: 'f-egg', name: '鸡蛋', kcal: 143, p: 12.6, c: 0.7, f: 9.5 },
    { id: 'f-eggwhite', name: '鸡蛋白', kcal: 52, p: 11, c: 0.7, f: 0.2 },
    { id: 'f-tofu', name: '北豆腐', kcal: 116, p: 12, c: 3, f: 6.5 },
    { id: 'f-milk', name: '牛奶', kcal: 54, p: 3, c: 5, f: 3 },
    { id: 'f-yogurt', name: '无糖酸奶', kcal: 59, p: 10, c: 4, f: 0.4 },
    { id: 'f-whey', name: '蛋白粉', kcal: 400, p: 80, c: 8, f: 6 },
    { id: 'f-rice', name: '米饭', kcal: 116, p: 2.6, c: 25.9, f: 0.3 },
    { id: 'f-brown-rice', name: '糙米饭', kcal: 111, p: 2.6, c: 23, f: 0.9 },
    { id: 'f-oat', name: '燕麦片', kcal: 389, p: 16.9, c: 66, f: 6.9 },
    { id: 'f-bread', name: '全麦面包', kcal: 246, p: 8, c: 41, f: 4.2 },
    { id: 'f-noodle', name: '面条（煮）', kcal: 110, p: 3.5, c: 22, f: 0.5 },
    { id: 'f-sweet-potato', name: '红薯', kcal: 86, p: 1.6, c: 20, f: 0.1 },
    { id: 'f-potato', name: '土豆', kcal: 77, p: 2, c: 17, f: 0.1 },
    { id: 'f-corn', name: '玉米', kcal: 112, p: 4, c: 22, f: 1.2 },
    { id: 'f-dumpling', name: '饺子', kcal: 240, p: 9, c: 30, f: 9 },
    { id: 'f-baozi', name: '包子', kcal: 220, p: 7, c: 35, f: 6 },
    { id: 'f-fried-rice', name: '蛋炒饭', kcal: 180, p: 5, c: 26, f: 6 },
    { id: 'f-banana', name: '香蕉', kcal: 93, p: 1.4, c: 22, f: 0.2 },
    { id: 'f-apple', name: '苹果', kcal: 52, p: 0.3, c: 14, f: 0.2 },
    { id: 'f-orange', name: '橙子', kcal: 47, p: 0.9, c: 12, f: 0.1 },
    { id: 'f-blueberry', name: '蓝莓', kcal: 57, p: 0.7, c: 14, f: 0.3 },
    { id: 'f-avocado', name: '牛油果', kcal: 160, p: 2, c: 9, f: 15 },
    { id: 'f-broccoli', name: '西兰花', kcal: 34, p: 2.8, c: 7, f: 0.4 },
    { id: 'f-spinach', name: '菠菜', kcal: 23, p: 2.9, c: 3.6, f: 0.4 },
    { id: 'f-peanut', name: '花生酱', kcal: 588, p: 25, c: 20, f: 50 },
    { id: 'f-almond', name: '杏仁', kcal: 579, p: 21, c: 22, f: 50 },
    { id: 'f-soymilk', name: '豆浆（无糖）', kcal: 31, p: 3, c: 1.5, f: 1.6 },
    { id: 'f-cola', name: '可乐', kcal: 43, p: 0, c: 10.6, f: 0 },
    { id: 'f-latte', name: '拿铁（中杯）', kcal: 50, p: 3, c: 5, f: 2 }
  ];
  var FOOD_BY_ID = {};
  FOODS.forEach(function (f) { FOOD_BY_ID[f.id] = f; });

  function bmr(profile, weight) {
    var w = +weight || 70, h = +profile.height || 172, a = +profile.age || 30;
    var base = 10 * w + 6.25 * h - 5 * a;
    return Math.round(base + (profile.sex === 'female' ? -161 : 5));
  }
  function activityFactor(level) {
    return [1.375, 1.55, 1.725][Math.max(0, Math.min(2, (+level || 2) - 1))];
  }
  function nutritionTargets(profile, weight) {
    var goal = GOALS.filter(function (g) { return g.id === profile.goal; })[0] || GOALS[3];
    var w = +weight || 70;
    var tdee = bmr(profile, w) * activityFactor(profile.level);
    var cal = profile.calorie || {};
    var mode = cal.mode || 'auto';
    var kcal;
    if (mode === 'target' && +cal.target > 0) kcal = +cal.target;
    else if (mode === 'delta' && isFinite(+cal.delta)) kcal = tdee + (+cal.delta);
    else kcal = tdee * goal.kcal;
    kcal = Math.round(kcal / 10) * 10;
    kcal = Math.max(1000, Math.min(6000, kcal));
    var p = Math.round(w * goal.protein);
    var f = Math.round(Math.max(w * 0.6, kcal * 0.22 / 9));
    var c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
    return { kcal: kcal, p: p, f: f, c: c, tdee: Math.round(tdee), goal: goal.id, mode: mode, delta: Math.round(kcal - tdee) };
  }

  function dayTotals(entries) {
    var t = { kcal: 0, p: 0, c: 0, f: 0 };
    (entries || []).forEach(function (e) {
      t.kcal += +e.kcal || 0; t.p += +e.p || 0; t.c += +e.c || 0; t.f += +e.f || 0;
    });
    return { kcal: Math.round(t.kcal), p: Math.round(t.p * 10) / 10, c: Math.round(t.c * 10) / 10, f: Math.round(t.f * 10) / 10 };
  }

  return {
    EQUIP: EQUIP,
    EQUIP_LABEL: EQUIP_LABEL,
    MUSCLES: MUSCLES,
    LIMITS: LIMITS,
    GOALS: GOALS,
    LEVELS: LEVELS,
    EXERCISES: EXERCISES,
    BY_ID: BY_ID,
    FOODS: FOODS,
    FOOD_BY_ID: FOOD_BY_ID,
    TEMPLATES: TEMPLATES,
    allowedExercises: allowedExercises,
    prescription: prescription,
    estimateMinutes: estimateMinutes,
    setsDone: setsDone,
    volumeOf: volumeOf,
    generatePlan: generatePlan,
    focusOf: focusOf,
    bmr: bmr,
    activityFactor: activityFactor,
    nutritionTargets: nutritionTargets,
    dayTotals: dayTotals
  };
});
