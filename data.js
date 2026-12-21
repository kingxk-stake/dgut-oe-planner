// DGUT 光电信息科学与工程 (080705) 培养方案与公开教务规则数据

const GRADUATION_RULES = {
  electiveCreditsRequired: 20,
  electiveCountRequired: 10,
  totalCreditsPlan: 157,
  totalCreditsNotice: 161, // 培养方案正文第九条标注不低于161学分，表八/表十三汇总为157学分
  genEdCoreRequired: 6,
  extraPracticeRequired: 15,
  requiredTags: [
    { key: 'ai', label: 'AI+专业课程', minCount: 1 },
    { key: 'cross', label: '学科交叉课程', minCount: 1 },
    { key: 'bilingual', label: '双语课程', minCount: 1 }
  ]
};

const TAG_META = {
  ai: { label: 'AI+专业课', badgeClass: 'badge-ai' },
  cross: { label: '学科交叉', badgeClass: 'badge-cross' },
  bilingual: { label: '双语课', badgeClass: 'badge-bilingual' },
  industry: { label: '产教融合', badgeClass: 'badge-industry' }
};

// 全部 20 门专业选修课（共 40 学分，毕业需修满 20 学分 = 10 门）
const ELECTIVES = [
  {
    id: '0105624047',
    name: 'Python人工智能',
    credits: 2,
    lectureHours: 16,
    practiceHours: 16,
    semester: 3,
    tags: ['ai', 'cross'],
    desc: '用 Python 跑通机器学习与常见 AI 工具链，大二上最早能占掉“AI+”和“学科交叉”两项硬门槛。'
  },
  {
    id: '0105624046',
    name: 'Matlab与光学仿真',
    credits: 2,
    lectureHours: 16,
    practiceHours: 16,
    semester: 4,
    tags: ['cross'],
    desc: '数值计算与光场仿真工具实战，对后续光通信建模、考研复试及 FAE 技术方案都很加分。'
  },
  {
    id: '0105614007',
    name: '光电材料制备与表征',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 5,
    tags: [],
    desc: '偏材料合成与表征测试原理，适合计划读研深造或对半导体/光电器件材料方向感兴趣的同学。'
  },
  {
    id: '0105614024',
    name: '光谱技术及应用',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 5,
    tags: ['ai'],
    desc: '光谱测量原理与智能光谱分析应用，可作为 AI+专业课备选，大湾区光学检测仪器厂常用。'
  },
  {
    id: '0105614025',
    name: '光纤传感技术及应用',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 5,
    tags: [],
    desc: '光信号传感系统与工程监测场景，适合做方案/售前了解光传感落地案例与系统架构。'
  },
  {
    id: '0105614026',
    name: '光传输技术与应用',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 5,
    tags: ['bilingual'],
    desc: '唯一大三上双语选修课，直通高速光通信与光模块产业风口，兼顾双语毕业指标与行业认知。'
  },
  {
    id: '0105614027',
    name: '半导体微加工技术',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 5,
    tags: [],
    desc: '光刻、刻蚀等微纳制造工艺，偏晶圆制造与半导体芯片产业链方向。'
  },
  {
    id: '0105614028',
    name: '光电工程专业英语',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 5,
    tags: [],
    desc: '英文文献与器件 Datasheet 阅读训练，做产品方案、出海企业技术支持或读研看论文都实用。'
  },
  {
    id: '0105624044',
    name: 'LED技术及其应用',
    credits: 2,
    lectureHours: 24,
    practiceHours: 8,
    semester: 5,
    tags: [],
    desc: '半导体照明、驱动控制与封装应用，大湾区 LED 及显示照明产业链大厂较多。'
  },
  {
    id: '0105614005',
    name: '平板显示技术',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 6,
    tags: [],
    desc: 'LCD / OLED / Micro-LED 显示面板原理与驱动工艺，对口华星光电、京东方等显示企业。'
  },
  {
    id: '0105614022',
    name: '生物医学光子学',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 6,
    tags: ['cross'],
    desc: '光学成像与激光在医疗检测中的应用，也是光学工程/医工交叉考研热门方向。'
  },
  {
    id: '0105614023',
    name: '发光学导论',
    credits: 2,
    lectureHours: 32,
    practiceHours: 0,
    semester: 6,
    tags: [],
    desc: '发光物理机理与荧光/磷光材料基础，偏基础理论与材料科研方向。'
  },
  {
    id: '0105624013',
    name: '电路设计与仿真',
    credits: 2,
    lectureHours: 12,
    practiceHours: 20,
    semester: 6,
    tags: [],
    desc: '强实践课（20学时上机），学会用仿真与原理图工具，能看懂硬件方案不踩坑。'
  },
  {
    id: '0105624039',
    name: '嵌入式系统设计原理',
    credits: 2,
    lectureHours: 16,
    practiceHours: 16,
    semester: 6,
    tags: [],
    desc: 'ARM/MCU 软硬件协同系统设计，偏硬件研发、智能装备与端侧设备开发。'
  },
  {
    id: '0105624043',
    name: '物联网技术与大数据',
    credits: 2,
    lectureHours: 22,
    practiceHours: 10,
    semester: 6,
    tags: [],
    desc: '传感器接入、云端数据链路与业务系统联动，非常适合培养解决方案与产品架构视野。'
  },
  {
    id: '0105624053',
    name: '激光精密制造技术应用',
    credits: 2,
    lectureHours: 22,
    practiceHours: 10,
    semester: 6,
    tags: ['industry'],
    desc: '产教融合特色课，直接对接大湾区激光装备（打标/切割/焊接）一线工业场景与技术售前。'
  },
  {
    id: '0105614014',
    name: '数字图像处理',
    credits: 2,
    lectureHours: 24,
    practiceHours: 8,
    semester: 7,
    tags: [],
    desc: '图像滤波、边缘检测与视觉底层算法，是机器视觉、AI 产品与多模态应用核心基础课。'
  },
  {
    id: '0105624037',
    name: 'Linux系统开发及应用',
    credits: 2,
    lectureHours: 16,
    practiceHours: 16,
    semester: 7,
    tags: [],
    desc: '服务器与端侧部署通用 OS 基础，做 AI 模型部署、后端服务或嵌入式 Linux 都绕不开。'
  },
  {
    id: '0105624038',
    name: '模式识别与人工智能',
    credits: 2,
    lectureHours: 24,
    practiceHours: 8,
    semester: 7,
    tags: [],
    desc: '分类器、特征提取与机器学习方法论，补齐 AI 算法理解深度，适合转软与 AI 产品方向。'
  },
  {
    id: '0105624048',
    name: '集成电路工艺与设计',
    credits: 2,
    lectureHours: 22,
    practiceHours: 10,
    semester: 7,
    tags: [],
    desc: 'IC 设计流程与芯片制造基础，对口半导体工艺、芯片量产测试 ATE 等岗位。'
  }
];

// 6 条路线预设（非 DIY 均精准选满 10 门 = 20 学分，且全部满足 AI+/交叉/双语 3 项硬指标）
const ROUTE_PRESETS = [
  {
    id: 'ai_pm',
    name: 'AI 产品 / 解决方案 / 售前',
    badge: '推荐 · 软硬结合',
    tagline: '避开纯底层死卷，用“懂光电+懂AI+能落地”切入高杠杆商业与产品岗位',
    fitFor: '对 AI 应用、产品策划、客户方案演示或独立产品(OPC)更感兴趣，不想长期死磕纯物理推导或底层驱动的同学。',
    jobs: 'AI 产品经理、硬科技解决方案工程师(SA)、光电/AI 行业技术售前(FAE)、AI 应用开发',
    electives: [
      '0105624047', // Python人工智能 (S3, ai, cross)
      '0105624046', // Matlab与光学仿真 (S4, cross)
      '0105614026', // 光传输技术与应用 (S5, bilingual)
      '0105614025', // 光纤传感技术及应用 (S5)
      '0105614028', // 光电工程专业英语 (S5)
      '0105624053', // 激光精密制造技术应用 (S6, industry)
      '0105624043', // 物联网技术与大数据 (S6)
      '0105624013', // 电路设计与仿真 (S6)
      '0105624038', // 模式识别与人工智能 (S7)
      '0105614014'  // 数字图像处理 (S7)
    ]
  },
  {
    id: 'ai_vision',
    name: 'AI 视觉 / 算法 / 转软件',
    badge: '偏软 · 机器视觉',
    tagline: '聚焦图像处理、Python 与模式识别，借大湾区工业视觉与软件产业突围',
    fitFor: '愿意写代码和调模型、喜欢数学与算法逻辑，目标是软件开发或机器视觉工程/算法方向的同学。',
    jobs: '机器视觉应用工程师、AI 视觉算法(建议读研)、Python/Linux 软件开发、工业检测系统研发',
    electives: [
      '0105624047', // Python人工智能 (S3, ai, cross)
      '0105624046', // Matlab与光学仿真 (S4, cross)
      '0105614026', // 光传输技术与应用 (S5, bilingual)
      '0105614024', // 光谱技术及应用 (S5, ai)
      '0105614028', // 光电工程专业英语 (S5)
      '0105624043', // 物联网技术与大数据 (S6)
      '0105624039', // 嵌入式系统设计原理 (S6)
      '0105614014', // 数字图像处理 (S7)
      '0105624038', // 模式识别与人工智能 (S7)
      '0105624037'  // Linux系统开发及应用 (S7)
    ]
  },
  {
    id: 'optics_comm',
    name: '光模块 / 激光雷达 (本专业风口)',
    badge: '硬科技 · 错位竞争',
    tagline: '吃透 AI 算力光通信(800G/1.6T)与激光装备产业，避开纯软件红海',
    fitFor: '愿意发挥本专业光学主场优势，瞄准大湾区光通信、激光制造、车载激光雷达企业就业的同学。',
    jobs: '光模块测试/工艺工程师、激光应用工程师、光学系统调试/FAE、光电仪器研发支持',
    electives: [
      '0105624047', // Python人工智能 (S3, ai, cross)
      '0105624046', // Matlab与光学仿真 (S4, cross)
      '0105614026', // 光传输技术与应用 (S5, bilingual)
      '0105614025', // 光纤传感技术及应用 (S5)
      '0105614028', // 光电工程专业英语 (S5)
      '0105614024', // 光谱技术及应用 (S5, ai)
      '0105624044', // LED技术及其应用 (S5)
      '0105624053', // 激光精密制造技术应用 (S6, industry)
      '0105624013', // 电路设计与仿真 (S6)
      '0105614014'  // 数字图像处理 (S7)
    ]
  },
  {
    id: 'embedded_hw',
    name: '硬件 / 半导体 / 嵌入式',
    badge: '偏硬 · 实操向',
    tagline: '围绕电路、微加工、集成电路与 Linux/嵌入式，主攻硬件与芯片测试制造',
    fitFor: '喜欢焊板子、看波形、折腾硬件设备或芯片工艺，打算走硬件研发、芯片测试或显示面板的同学。',
    jobs: '硬件工程、芯片测试(ATE)/晶圆工艺、嵌入式系统开发、显示/LED 驱动研发',
    electives: [
      '0105624047', // Python人工智能 (S3, ai, cross)
      '0105614026', // 光传输技术与应用 (S5, bilingual)
      '0105614027', // 半导体微加工技术 (S5)
      '0105624044', // LED技术及其应用 (S5)
      '0105624013', // 电路设计与仿真 (S6)
      '0105624039', // 嵌入式系统设计原理 (S6)
      '0105624043', // 物联网技术与大数据 (S6)
      '0105614005', // 平板显示技术 (S6)
      '0105624037', // Linux系统开发及应用 (S7)
      '0105624048'  // 集成电路工艺与设计 (S7)
    ]
  },
  {
    id: 'grad_research',
    name: '考研深造 / 光学科研',
    badge: '升学 · 学术向',
    tagline: '补全光学材料、发光学、生物医学光子学与专业英语，稳固科研与复试面',
    fitFor: '目标保研或考研（光学工程、电子信息、仪器科学等方向），希望提升学术广度的同学。',
    jobs: '硕士深造后进入光芯片/硅光研发、科研院所、大厂核心光学/算法岗',
    electives: [
      '0105624047', // Python人工智能 (S3, ai, cross)
      '0105624046', // Matlab与光学仿真 (S4, cross)
      '0105614026', // 光传输技术与应用 (S5, bilingual)
      '0105614024', // 光谱技术及应用 (S5, ai)
      '0105614007', // 光电材料制备与表征 (S5)
      '0105614025', // 光纤传感技术及应用 (S5)
      '0105614028', // 光电工程专业英语 (S5)
      '0105614023', // 发光学导论 (S6)
      '0105614022', // 生物医学光子学 (S6, cross)
      '0105614014'  // 数字图像处理 (S7)
    ]
  },
  {
    id: 'custom',
    name: '自由 DIY 选课',
    badge: '自定义',
    tagline: '自己点击下方 20 门专业选修课自由搭配，系统实时帮你检查 20 学分与 3 项硬门槛',
    fitFor: '已有清晰个人偏好、想混搭不同方向课程的同学。',
    jobs: '自定义培养组合，随时观察学分与毕业规则变化',
    electives: null
  }
];

// 8 学期必修与默认安排（依据官方培养方案教学计划表）
const SEMESTERS = [
  {
    num: 1,
    title: '第 1 学期（大一上）',
    warning: null,
    tip: '守住高数 A-1(5分) 与 C 语言(2.5分) 基本盘，拿稳大学第一张成绩单。',
    courses: [
      { id: 'm1_math1', name: '高等数学 A-1', credits: 5, type: 'core', exam: '考试' },
      { id: 'm1_c', name: '高级程序语言设计', credits: 2.5, type: 'core', exam: '考试' },
      { id: 'm1_cad', name: '工程制图 B', credits: 2, type: 'core', exam: '考试' },
      { id: 'm1_eng1', name: '国际素养英语 A1', credits: 3, type: 'general', exam: '考试' },
      { id: 'm1_xi', name: '习近平新时代中国特色社会主义思想概论', credits: 3, type: 'politics', exam: '考试' },
      { id: 'm1_mor', name: '思想道德与法治', credits: 3, type: 'politics', exam: '考试' },
      { id: 'm1_mil_t', name: '军事理论', credits: 2, type: 'general', exam: '考查' },
      { id: 'm1_sec', name: '国家安全教育', credits: 1, type: 'general', exam: '考查' },
      { id: 'm1_lab1', name: '劳动教育 I', credits: 1, type: 'general', exam: '考查' },
      { id: 'm1_psy', name: '大学生心理健康教育', credits: 2, type: 'general', exam: '考查' },
      { id: 'm1_pe1', name: '体育 1', credits: 1, type: 'general', exam: '考查' },
      { id: 'm1_mil_p', name: '军事技能', credits: 2, type: 'practice', exam: '实践' },
      { id: 'm1_music', name: '音乐鉴赏（通识核心素养）', credits: 2, type: 'gen_el', exam: '考查' },
      { id: 'm1_pol1', name: '形势与政策-1', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 2,
    title: '第 2 学期（大一下）',
    warning: '🔥 高压预警：全校最重学期之一',
    tip: '高数 A-2(6分)+线代+大物+电路分析同框，注意保绩点并争取过英语四级。',
    courses: [
      { id: 'm2_math2', name: '高等数学 A-2', credits: 6, type: 'core', exam: '考试' },
      { id: 'm2_la', name: '线性代数', credits: 2.5, type: 'core', exam: '考试' },
      { id: 'm2_phy1', name: '大学物理 B-1', credits: 4, type: 'core', exam: '考试' },
      { id: 'm2_cir', name: '电路分析基础', credits: 3.5, type: 'core', exam: '考试' },
      { id: 'm2_cir_p', name: '电路分析基础实验', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm2_oe_p', name: '光电专业基础实践项目', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm2_ai', name: '人工智能导引 A', credits: 2, type: 'general', exam: '考查' },
      { id: 'm2_eng2', name: '国际素养英语 A2', credits: 3, type: 'general', exam: '考试' },
      { id: 'm2_his', name: '中国近现代史纲要', credits: 2, type: 'politics', exam: '考试' },
      { id: 'm2_pe2', name: '体育 2', credits: 1, type: 'general', exam: '考查' },
      { id: 'm2_pol2', name: '形势与政策-2', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 3,
    title: '第 3 学期（大二上）',
    warning: '🔥 核心分化期：模电 + 应用光学起步',
    tip: '概率论、大物 B-2、模电、应用光学四门硬课齐开，专业选修正式开放。',
    courses: [
      { id: 'm3_prob', name: '概率论与数理统计', credits: 3.5, type: 'core', exam: '考试' },
      { id: 'm3_phy2', name: '大学物理 B-2', credits: 4, type: 'core', exam: '考试' },
      { id: 'm3_ana', name: '模拟电子技术', credits: 3.5, type: 'core', exam: '考试' },
      { id: 'm3_appopt', name: '应用光学', credits: 3, type: 'major', exam: '考试' },
      { id: 'm3_intro', name: '光电信息科学与工程专业导论', credits: 0.5, type: 'general', exam: '考查' },
      { id: 'm3_marx', name: '马克思主义基本原理', credits: 3, type: 'politics', exam: '考试' },
      { id: 'm3_pe3', name: '体育 3', credits: 0.5, type: 'general', exam: '考查' },
      { id: 'm3_ana_p', name: '模拟电子技术实验', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm3_elec', name: '电工实习', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm3_lab2', name: '劳动教育 II', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm3_soc2', name: '思政课“社会实践”2', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm3_pol3', name: '形势与政策-3', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 4,
    title: '第 4 学期（大二下）',
    warning: null,
    tip: '数电 + 物理光学 + 光学系统设计，是做大创/学科竞赛、准备第一段实习的黄金窗口。',
    courses: [
      { id: 'm4_dig', name: '数字电子技术', credits: 3.5, type: 'core', exam: '考试' },
      { id: 'm4_phyopt', name: '物理光学', credits: 3, type: 'major', exam: '考试' },
      { id: 'm4_oiphys', name: '光电信息物理基础', credits: 3, type: 'major', exam: '考试' },
      { id: 'm4_mao', name: '毛泽东思想和中国特色社会主义理论体系概论', credits: 2, type: 'politics', exam: '考试' },
      { id: 'm4_ent', name: '创业基础', credits: 2, type: 'general', exam: '考查' },
      { id: 'm4_pe4', name: '体育 4', credits: 0.5, type: 'general', exam: '考查' },
      { id: 'm4_dig_p', name: '数字电子技术实验', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm4_exp1', name: '专业实验 I', credits: 2, type: 'practice', exam: '实践' },
      { id: 'm4_optsys', name: '光学系统设计', credits: 2, type: 'practice', exam: '实践' },
      { id: 'm4_etp', name: '电子工艺实习 B', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm4_pol4', name: '形势与政策-4', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 5,
    title: '第 5 学期（大三上）',
    warning: '📌 专业选修爆发期（7 门可选）',
    tip: '专业选修大量开课，注意在此时把“双语课”或第 2 门“AI+”锁稳。',
    courses: [
      { id: 'm5_mcu', name: '微机原理与单片机技术', credits: 3.5, type: 'core', exam: '考试' },
      { id: 'm5_laser', name: '激光原理与技术', credits: 3, type: 'major', exam: '考试' },
      { id: 'm5_mcu_p', name: '微机原理与单片机技术实验', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm5_exp2', name: '专业实验 II', credits: 2, type: 'practice', exam: '实践' },
      { id: 'm5_comp1', name: '光电信息综合设计 (1)', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm5_pe5', name: '体育 5', credits: 0.5, type: 'practice', exam: '考查' },
      { id: 'm5_pol5', name: '形势与政策-5', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 6,
    title: '第 6 学期（大三下）',
    warning: '📌 选修与实习筹备期（7 门可选）',
    tip: '课内总周学时开始下降，最适合配合专业选修冲刺大三暑假名企暑期实习或考研一轮。',
    courses: [
      { id: 'm6_infopt', name: '信息光学', credits: 2, type: 'major', exam: '考试' },
      { id: 'm6_oetech', name: '光电子技术', credits: 2, type: 'major', exam: '考试' },
      { id: 'm6_exp3', name: '专业实验 III', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm6_comp2', name: '光电信息综合设计 (2)', credits: 1, type: 'practice', exam: '实践' },
      { id: 'm6_soc1', name: '思政课“社会实践”1', credits: 1, type: 'politics', exam: '考查' },
      { id: 'm6_job', name: '就业指导', credits: 1, type: 'general', exam: '考查' },
      { id: 'm6_pe6', name: '体育 6', credits: 0.5, type: 'practice', exam: '考查' },
      { id: 'm6_pol6', name: '形势与政策-6', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 7,
    title: '第 7 学期（大四上）',
    warning: null,
    tip: '秋招 / 考研冲刺主场！尽量在前 6 学期凑满选修学分，大四上只保留最核心 1～2 门选修。',
    courses: [
      { id: 'm7_intern', name: '毕业实习', credits: 5, type: 'practice', exam: '实践' },
      { id: 'm7_pol_s', name: '形势与政策（总评）', credits: 2, type: 'politics', exam: '考试' },
      { id: 'm7_pol7', name: '形势与政策-7', credits: 0, type: 'politics', exam: '考试' }
    ]
  },
  {
    num: 8,
    title: '第 8 学期（大四下）',
    warning: null,
    tip: '毕业设计与毕业资格终审，核对课外 15 学分、通识 6 学分、AI+/交叉/双语全部达标。',
    courses: [
      { id: 'm8_thesis', name: '毕业设计', credits: 8, type: 'practice', exam: '实践' }
    ]
  }
];

// 课外实践 15 学分规划项（参考《东莞理工学院本科生课外实践学分管理办法》常见分类，默认可调）
const DEFAULT_EXTRA_ITEMS = [
  {
    id: 'ex_zx_course',
    category: '知行课程（安全/通识实践）',
    name: '知行学院线上/社区课程（如应急救护、素养实践课，通常约 2 分）',
    credits: 2,
    checked: true,
    note: '大一～大二尽早通过知行学院平台(zxs.dgut.edu.cn)完成，不卡毕业。'
  },
  {
    id: 'ex_comp_1',
    category: '学科竞赛 / 创新创业竞赛',
    name: '光电设计竞赛 / 挑战杯 / 互联网+ / 计算机设计大赛 / 电赛获奖（1～2 项）',
    credits: 4,
    checked: true,
    note: '高性价比主力来源，既赚 3～6 分课外学分，又直接写进求职简历。'
  },
  {
    id: 'ex_dachuang',
    category: '科研 / 大创项目',
    name: '大学生创新创业训练计划(大创)立项结题 或 参与实验室项目',
    credits: 3,
    checked: true,
    note: '大一下/大二上抱紧导师或学长大腿申报，稳拿学分与项目经历。'
  },
  {
    id: 'ex_social',
    category: '社会实践与志愿服务',
    name: '寒暑假“三下乡”社会实践 / 校内外志愿服务时长认定',
    credits: 2,
    checked: true,
    note: '大一～大二寒暑假集中完成，轻松无痛凑分。'
  },
  {
    id: 'ex_cert',
    category: '职业技能 / 语言 / 认证证书',
    name: '英语四六级 / 计算机等级 / 行业认证证书（按学校认定目录折算）',
    credits: 2,
    checked: true,
    note: '结合自身考证节奏，以学校课外实践学分系统当年认定分值为准。'
  },
  {
    id: 'ex_lecture',
    category: '文体艺术 / 学术讲座 / 社团活动',
    name: '校园学术讲座打卡、文体比赛或社团骨干综合素养活动',
    credits: 2,
    checked: true,
    note: '平时随手签到积累，用于最后补齐零头学分。'
  }
];

// 通识教育核心素养 6 学分规划（结合培养方案音乐鉴赏 2 分 + 公开通识模块信息）
const DEFAULT_GEN_ED_ITEMS = [
  {
    id: 'ge_music',
    name: '音乐鉴赏（培养方案表十一已列出，第 1 学期）',
    module: '美育 / 艺术素养（计划内）',
    credits: 2,
    checked: true
  },
  {
    id: 'ge_think',
    name: '批判与创新思维导引类课程（或对应核心素养模块课）',
    module: '批判与创新思维导引',
    credits: 2,
    checked: true
  },
  {
    id: 'ge_sci_hum',
    name: '自然科学经典导引 / 人文社科经典导引类课程',
    module: '自然科学 / 人文经典导引',
    credits: 2,
    checked: true
  }
];

// 站点与专业元信息（v1.2 支持导入任意专业 JSON 动态替换）
const SITE_META = {
  school: '东莞理工学院',
  college: '电信工程与智能化学院',
  title: 'DGUT 光电 4 年选课与毕业规划器',
  majorName: '光电信息科学与工程',
  majorCode: '080705',
  degree: '理学',
  subtitle: '光电信息科学与工程 (080705 · 理学) · 选修学分 / 硬指标体检 / 8学期全景 / 课外15分 / GPA估算',
  footerNote: '数据依据东莞理工学院电信工程与智能化学院《光电信息科学与工程(080705)》本科人才培养方案及公开教务信息整理，仅供参考；具体开课学期、课程属性与学分认定请以学校教务系统最新通知为准。',
  extraNote: '依据学校课外实践/知行学分管理常见分类预置，可用 + / - 调整分值或添加你的比赛/项目计划（具体认定分值以校内“课外实践学分系统”为准）。',
  genEdNote: '培养方案表十一第 1 学期已列《音乐鉴赏》(2 分)，其余 4 学分需在选课系统/知行学院（电脑端 zxs.dgut.edu.cn / 手机端 zxs.dgut.edu.cn/h5）补足，建议关注批判与创新思维、自然科学/人文经典模块。',
  pitfalls: [
    {
      title: '别漏掉 3 项选修硬门槛',
      text: '20 学分专业选修里，必须含 AI+专业课 ≥ 1 门（如《Python人工智能》）、学科交叉课 ≥ 1 门（如《Matlab与光学仿真》或《Python人工智能》）、双语课 ≥ 1 门（仅《光传输技术与应用》标注双语，务必留意）。'
    },
    {
      title: '总学分校核提醒',
      text: '培养方案表八/表十三汇总为 157 学分，正文第九条标注毕业最低总学分不低于 161 学分，且另需 15 个课外实践学分——请每学期在教务系统核对个人实际达标线。'
    },
    {
      title: '纯通识选修别乱凑',
      text: '按学校最新培养方案说明，不可选与本专业课程相近的通识选修课，以免学分不予认定。'
    },
    {
      title: '学位门类提醒',
      text: '本专业代码 080705（电子信息类），授予的是理学学士学位；若未来有考公/国企计划，报名时记得核对岗位要求的是“专业代码”还是“工学学位”。'
    },
    {
      title: '大四上别留太多选修',
      text: '第 7 学期（大四上）还要同时做 5 学分《毕业实习》并跑秋招/考研，强烈建议在第 5、6 学期提前修满大部分选修学分。'
    }
  ]
};

// v1.2 默认完整配置对象（用于模板导出、恢复默认与 JSON 校验基准）
const DEFAULT_CONFIG = {
  version: '1.2',
  meta: SITE_META,
  graduationRules: GRADUATION_RULES,
  tagMeta: TAG_META,
  electives: ELECTIVES,
  routePresets: ROUTE_PRESETS,
  semesters: SEMESTERS,
  defaultExtraItems: DEFAULT_EXTRA_ITEMS,
  defaultGenEdItems: DEFAULT_GEN_ED_ITEMS
};
