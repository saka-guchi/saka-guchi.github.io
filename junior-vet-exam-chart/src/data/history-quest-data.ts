// 歴史タイムライン・クエスト：統一マスターデータ（SSOT）
// ローカル歴史年表5資料（SAPIX150問対応・いちごドリル64語呂・そうちゃ式・すたぺん・中学歴史一覧）
// および REKISHI QUEST / まなれきドットコム の構成知見に基づき、正確な年号へ突合済み。

export type HistoryEraId =
  | 'yayoi_kofun'
  | 'asuka'
  | 'nara'
  | 'heian'
  | 'kamakura'
  | 'muromachi'
  | 'azuchi'
  | 'edo'
  | 'meiji'
  | 'taisho'
  | 'showa'
  | 'heisei_reiwa';

export type HistoryEraGroup = 'ancient' | 'medieval' | 'early_modern' | 'modern';

export type JapanRegionId =
  | 'hokkaido'
  | 'tohoku'
  | 'kanto'
  | 'chubu'
  | 'kinki'
  | 'chugoku'
  | 'shikoku'
  | 'kyushu';

export interface HistoryEraMeta {
  id: HistoryEraId;
  name: string;
  shortName: string;
  periodLabel: string;
  group: HistoryEraGroup;
  namingRuleGroup: 'tools' | 'capital' | 'shogunate' | 'gengo';
  chinaDynasty: string;
  worldEvents: Array<{ yearLabel: string; text: string }>;
  color: string;
}

export interface JapanRegionMeta {
  id: JapanRegionId;
  name: string;
  shortName: string;
  featureNote: string;
}

export interface HistoryEventItem {
  id: string;
  year: number;
  eraId: HistoryEraId;
  eraGroup: HistoryEraGroup;
  tier: 'basic' | 'advanced';
  title: string;
  shortTitle: string;
  person: string;
  culture: string;
  worldSync: string;
  regionId: JapanRegionId;
  placeName: string;
  goro: string;
  summary: string;
}

export interface HistoryFakeNewsItem {
  id: string;
  eventId: string;
  tier: 'basic' | 'advanced';
  isTrue: boolean;
  parts: Array<{ text: string; isWrong?: boolean }>;
  explanation: string;
}

export interface HistoryCauseItem {
  id: string;
  eventId: string;
  tier: 'basic' | 'advanced';
  question: string;
  choices: string[];
  correctIndex: number;
  chainSummary: string;
  explanation: string;
}

export const ERA_NAMING_GROUPS: Array<{
  id: 'tools' | 'capital' | 'shogunate' | 'gengo';
  title: string;
  eras: string;
  tip: string;
}> = [
  {
    id: 'tools',
    title: '① 道具・お墓の時代',
    eras: '旧石器 → 縄文 → 弥生 → 古墳',
    tip: '使っていた道具や土器、大きなお墓（古墳）が時代の名前に！',
  },
  {
    id: 'capital',
    title: '② 都の場所の時代',
    eras: '飛鳥 → 奈良 → 平安',
    tip: '天皇の都があった場所（奈良・京都）が時代の名前に！',
  },
  {
    id: 'shogunate',
    title: '③ 幕府・お城の場所の時代',
    eras: '鎌倉 → 室町 → 安土桃山 → 江戸',
    tip: '武士が政治を行った場所（鎌倉・京都室町・安土桃山・江戸）が名前に！',
  },
  {
    id: 'gengo',
    title: '④ 天皇の元号の時代',
    eras: '明治 → 大正 → 昭和 → 平成 → 令和',
    tip: '明治からは一世一元の制で、天皇の元号がそのまま時代の名前！',
  },
];

export const HISTORY_ERAS: HistoryEraMeta[] = [
  {
    id: 'yayoi_kofun',
    name: '弥生・古墳時代',
    shortName: '弥生・古墳',
    periodLabel: '紀元前〜592年',
    group: 'ancient',
    namingRuleGroup: 'tools',
    chinaDynasty: '後漢・魏・晋・南北朝',
    worldEvents: [
      { yearLabel: '1世紀', text: '中国で後漢が栄え、ローマ帝国が地中海を支配' },
      { yearLabel: '3世紀', text: '中国は三国時代（魏・呉・蜀）に' },
      { yearLabel: '4〜5世紀', text: '朝鮮半島に高句麗・百済・新羅が成立' },
    ],
    color: '#d97706',
  },
  {
    id: 'asuka',
    name: '飛鳥時代',
    shortName: '飛鳥',
    periodLabel: '593〜709年',
    group: 'ancient',
    namingRuleGroup: 'capital',
    chinaDynasty: '隋 → 唐',
    worldEvents: [
      { yearLabel: '589年', text: '隋が中国を約300年ぶりに統一' },
      { yearLabel: '618年', text: '唐が建国され、東アジアの大帝国に' },
      { yearLabel: '676年', text: '新羅が朝鮮半島を統一' },
    ],
    color: '#ea580c',
  },
  {
    id: 'nara',
    name: '奈良時代',
    shortName: '奈良',
    periodLabel: '710〜793年',
    group: 'ancient',
    namingRuleGroup: 'capital',
    chinaDynasty: '唐（最盛期）',
    worldEvents: [
      { yearLabel: '8世紀前半', text: '唐の都・長安が国際都市として最盛期を迎える' },
      { yearLabel: '755年', text: '唐で安史の乱が起こり、少しずつ衰え始める' },
    ],
    color: '#dc2626',
  },
  {
    id: 'heian',
    name: '平安時代',
    shortName: '平安',
    periodLabel: '794〜1184年',
    group: 'ancient',
    namingRuleGroup: 'capital',
    chinaDynasty: '唐 → 宋',
    worldEvents: [
      { yearLabel: '907年', text: '唐が滅び、中国は戦乱の時代に' },
      { yearLabel: '960年', text: '宋が建国され、日宋貿易で銅銭が日本へ' },
      { yearLabel: '1096年', text: 'ヨーロッパで十字軍の遠征が始まる' },
    ],
    color: '#9333ea',
  },
  {
    id: 'kamakura',
    name: '鎌倉時代',
    shortName: '鎌倉',
    periodLabel: '1185〜1333年',
    group: 'medieval',
    namingRuleGroup: 'shogunate',
    chinaDynasty: '南宋 → 元',
    worldEvents: [
      { yearLabel: '1206年', text: 'チンギス＝ハンがモンゴル帝国を建国' },
      { yearLabel: '1271年', text: 'フビライ＝ハンが国号を「元」に定める' },
      { yearLabel: '1275年', text: 'マルコ＝ポーロが元を訪れ『東方見聞録』に記す' },
    ],
    color: '#2563eb',
  },
  {
    id: 'muromachi',
    name: '室町時代',
    shortName: '室町',
    periodLabel: '1336〜1572年',
    group: 'medieval',
    namingRuleGroup: 'shogunate',
    chinaDynasty: '明',
    worldEvents: [
      { yearLabel: '1368年', text: '中国で「明」が建国される' },
      { yearLabel: '1492年', text: 'コロンブスがアメリカ大陸に到達（大航海時代）' },
      { yearLabel: '1517年', text: 'ルターによる宗教改革（ヨーロッパ）' },
    ],
    color: '#0891b2',
  },
  {
    id: 'azuchi',
    name: '安土桃山時代',
    shortName: '安土桃山',
    periodLabel: '1573〜1602年',
    group: 'early_modern',
    namingRuleGroup: 'shogunate',
    chinaDynasty: '明',
    worldEvents: [
      { yearLabel: '1588年', text: 'イギリスがスペインの無敵艦隊を破る' },
      { yearLabel: '1600年', text: 'イギリスが東インド会社を設立' },
    ],
    color: '#ca8a04',
  },
  {
    id: 'edo',
    name: '江戸時代',
    shortName: '江戸',
    periodLabel: '1603〜1867年',
    group: 'early_modern',
    namingRuleGroup: 'shogunate',
    chinaDynasty: '明 → 清',
    worldEvents: [
      { yearLabel: '1760年代', text: 'イギリスで産業革命が始まる' },
      { yearLabel: '1776年', text: 'アメリカ独立宣言' },
      { yearLabel: '1789年', text: 'フランス革命が起こる' },
      { yearLabel: '1840年', text: '中国（清）でイギリスとのアヘン戦争が起こる' },
    ],
    color: '#059669',
  },
  {
    id: 'meiji',
    name: '明治時代',
    shortName: '明治',
    periodLabel: '1868〜1912年',
    group: 'modern',
    namingRuleGroup: 'gengo',
    chinaDynasty: '清 → 中華民国',
    worldEvents: [
      { yearLabel: '1869年', text: 'スエズ運河が開通' },
      { yearLabel: '1899年', text: '中国で義和団事件が起こる' },
      { yearLabel: '1911年', text: '中国で辛亥革命が起こり、翌年中華民国が成立' },
    ],
    color: '#be123c',
  },
  {
    id: 'taisho',
    name: '大正時代',
    shortName: '大正',
    periodLabel: '1912〜1926年',
    group: 'modern',
    namingRuleGroup: 'gengo',
    chinaDynasty: '中華民国',
    worldEvents: [
      { yearLabel: '1914年', text: '第一次世界大戦が始まる（サラエボ事件）' },
      { yearLabel: '1917年', text: 'ロシア革命で社会主義政権が誕生' },
      { yearLabel: '1922年', text: 'ソビエト連邦（ソ連）が成立' },
    ],
    color: '#db2777',
  },
  {
    id: 'showa',
    name: '昭和時代',
    shortName: '昭和',
    periodLabel: '1926〜1988年',
    group: 'modern',
    namingRuleGroup: 'gengo',
    chinaDynasty: '中華民国 → 中華人民共和国',
    worldEvents: [
      { yearLabel: '1929年', text: 'アメリカ発の世界恐慌が起こる' },
      { yearLabel: '1939年', text: 'ドイツのポーランド侵攻で第二次世界大戦が開戦' },
      { yearLabel: '1949年', text: '中華人民共和国が成立（毛沢東）' },
      { yearLabel: '1973年', text: '第四次中東戦争により第一次石油危機が発生' },
    ],
    color: '#4f46e5',
  },
  {
    id: 'heisei_reiwa',
    name: '平成・令和時代',
    shortName: '平成・令和',
    periodLabel: '1989年〜現在',
    group: 'modern',
    namingRuleGroup: 'gengo',
    chinaDynasty: '中華人民共和国',
    worldEvents: [
      { yearLabel: '1989年', text: 'ベルリンの壁崩壊・マルタ会談で冷戦終結' },
      { yearLabel: '1991年', text: '湾岸戦争・ソ連解体' },
      { yearLabel: '1993年', text: 'ヨーロッパ連合（EU）が発足' },
      { yearLabel: '2001年', text: 'アメリカ同時多発テロ事件（9.11）' },
    ],
    color: '#0284c7',
  },
];

export const JAPAN_REGIONS: JapanRegionMeta[] = [
  { id: 'hokkaido', name: '北海道地方', shortName: '北海道', featureNote: 'アイヌ民族やロシアとの北方交流・開拓の歴史' },
  { id: 'tohoku', name: '東北地方', shortName: '東北', featureNote: '蝦夷との戦いや奥州藤原氏、東日本大震災など' },
  { id: 'kanto', name: '関東地方', shortName: '関東', featureNote: '鎌倉幕府・江戸幕府・明治以降の日本の政治の中心' },
  { id: 'chubu', name: '中部地方', shortName: '中部', featureNote: '戦国の合戦（桶狭間・長篠・関ヶ原）や米騒動の舞台' },
  { id: 'kinki', name: '近畿地方', shortName: '近畿', featureNote: '飛鳥・奈良・平安・室町・安土桃山の都と文化の中心' },
  { id: 'chugoku', name: '中国地方', shortName: '中国', featureNote: '壇ノ浦・下関条約・広島など西日本の要所' },
  { id: 'shikoku', name: '四国地方', shortName: '四国', featureNote: '自由民権運動（高知）や瀬戸大橋など' },
  { id: 'kyushu', name: '九州地方', shortName: '九州', featureNote: '金印・元寇・鉄砲・ザビエル・出島など外国との玄関口' },
];

export const HISTORY_EVENTS: HistoryEventItem[] = [
  // ===== 弥生・古墳 =====
  {
    id: 'ev-0057', year: 57, eraId: 'yayoi_kofun', eraGroup: 'ancient', tier: 'basic',
    title: '倭の奴国王が後漢から金印を授かる', shortTitle: '奴国王に金印',
    person: '光武帝（後漢）', culture: '弥生文化', worldSync: '中国：後漢',
    regionId: 'kyushu', placeName: '志賀島（福岡県）',
    goro: 'こな（57）光る奴国王の金印',
    summary: '福岡県・志賀島で発見された「漢委奴国王」の金印を、中国の皇帝から授かりました。',
  },
  {
    id: 'ev-0239', year: 239, eraId: 'yayoi_kofun', eraGroup: 'ancient', tier: 'basic',
    title: '邪馬台国の女王・卑弥呼が魏に使いを送る', shortTitle: '卑弥呼が魏へ使者',
    person: '卑弥呼', culture: '弥生文化', worldSync: '中国：魏（三国時代）',
    regionId: 'kyushu', placeName: '邪馬台国（九州・近畿説）',
    goro: 'ふみ（23）くる（9）卑弥呼の使い',
    summary: '卑弥呼が中国の魏に使者を送り、「親魏倭王」の称号と銅鏡を授かりました。',
  },
  {
    id: 'ev-0478', year: 478, eraId: 'yayoi_kofun', eraGroup: 'ancient', tier: 'advanced',
    title: '倭王武（雄略天皇）が中国南朝（宋）に使者を送る', shortTitle: '倭王武が宋へ使者',
    person: '倭王武（雄略天皇）', culture: '古墳文化', worldSync: '中国：南北朝（宋）',
    regionId: 'kanto', placeName: '稲荷山古墳（埼玉県）',
    goro: 'しち（47）や（8）に届くワカタケルの手紙',
    summary: '大和政権の勢力が関東から九州まで広がっていたことが埼玉・熊本の鉄剣からわかります。',
  },
  {
    id: 'ev-0538', year: 538, eraId: 'yayoi_kofun', eraGroup: 'ancient', tier: 'basic',
    title: '百済（朝鮮半島）から日本へ仏教が伝わる', shortTitle: '仏教伝来',
    person: '聖明王（百済）', culture: '古墳文化', worldSync: '朝鮮：百済・高句麗・新羅',
    regionId: 'kinki', placeName: '飛鳥（奈良県）',
    goro: 'ごみ（53）や（8）じゃないぞ大切な仏教伝来',
    summary: '朝鮮半島の百済から仏像や経典が伝わり、蘇我氏と物部氏が受け入れをめぐって対立しました。',
  },

  // ===== 飛鳥 =====
  {
    id: 'ev-0593', year: 593, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '聖徳太子が推古天皇の摂政となる', shortTitle: '聖徳太子が摂政に',
    person: '聖徳太子・推古天皇', culture: '飛鳥文化', worldSync: '中国：隋の統一直後',
    regionId: 'kinki', placeName: '飛鳥（奈良県）',
    goro: 'こくみん（593）のための政治、聖徳太子',
    summary: '日本初の女性天皇・推古天皇を助ける摂政として、天皇中心の国づくりを始めました。',
  },
  {
    id: 'ev-0603', year: 603, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '聖徳太子が冠位十二階を制定する', shortTitle: '冠位十二階',
    person: '聖徳太子', culture: '飛鳥文化', worldSync: '中国：隋',
    regionId: 'kinki', placeName: '飛鳥（奈良県）',
    goro: 'むれ（60）み（3）わける冠位十二階',
    summary: '家柄ではなく、才能や功績によって12段階の位（冠の色）を与える制度です。',
  },
  {
    id: 'ev-0604', year: 604, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '聖徳太子が十七条の憲法を制定する', shortTitle: '十七条の憲法',
    person: '聖徳太子', culture: '飛鳥文化', worldSync: '中国：隋',
    regionId: 'kinki', placeName: '飛鳥（奈良県）',
    goro: 'むれよ（604）まとまれ十七条',
    summary: '「和を以って貴しとなす」から始まる、役人の心得を示したルールです。',
  },
  {
    id: 'ev-0607', year: 607, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '小野妹子を遣隋使として隋へ派遣する', shortTitle: '遣隋使（小野妹子）',
    person: '小野妹子・聖徳太子', culture: '飛鳥文化', worldSync: '中国：隋（煬帝）',
    regionId: 'kinki', placeName: '法隆寺・飛鳥（奈良県）',
    goro: 'むれなす（607）遣隋使',
    summary: '中国の進んだ文化や制度を学ぶため、対等な立場で隋へ使者を送りました。',
  },
  {
    id: 'ev-0630', year: 630, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '犬上御田鍬が第1回遣唐使として唐へ派遣される', shortTitle: '第1回遣唐使',
    person: '犬上御田鍬', culture: '飛鳥文化', worldSync: '中国：唐の建国（618）後',
    regionId: 'kinki', placeName: '難波津（大阪府）',
    goro: 'むさし（630）も驚く初の遣唐使',
    summary: '隋に代わってできた大帝国・唐の都長安へ使者を送り、894年まで続きました。',
  },
  {
    id: 'ev-0645', year: 645, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '蘇我氏を倒し、大化の改新が始まる', shortTitle: '大化の改新',
    person: '中大兄皇子・中臣鎌足', culture: '白鳳文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '飛鳥板蓋宮（奈良県）',
    goro: 'むしご（645）の世をめざす大化の改新',
    summary: '中大兄皇子と中臣鎌足が蘇我氏を倒し、土地と民を国のもの（公地公民）にする改革を始めました。',
  },
  {
    id: 'ev-0663', year: 663, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '白村江の戦いで日本・百済連合軍が唐・新羅に大敗する', shortTitle: '白村江の戦い',
    person: '中大兄皇子（天智天皇）', culture: '白鳳文化', worldSync: '唐・新羅 vs 日本・百済',
    regionId: 'kyushu', placeName: '大宰府・水城（福岡県）',
    goro: 'ろくろくみ（663）ずに負けた白村江',
    summary: 'この敗戦後、外国の攻撃に備えて九州に防人（さきもり）や水城を置きました。',
  },
  {
    id: 'ev-0672', year: 672, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '壬申の乱で大海人皇子が勝利し天武天皇となる', shortTitle: '壬申の乱',
    person: '大海人皇子（天武天皇）', culture: '白鳳文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '吉野〜近江（奈良・滋賀）',
    goro: 'むな（67）に（2）響く壬申の乱',
    summary: '天智天皇の跡継ぎ争いで弟の大海人皇子が勝利し、天皇の力をさらに強めました。',
  },
  {
    id: 'ev-0694', year: 694, eraId: 'asuka', eraGroup: 'ancient', tier: 'advanced',
    title: '持統天皇が日本初の本格的な都・藤原京に遷都する', shortTitle: '藤原京遷都',
    person: '持統天皇', culture: '白鳳文化', worldSync: '中国：唐（長安にならう）',
    regionId: 'kinki', placeName: '橿原市（奈良県）',
    goro: 'むくよ（694）美しい藤原京',
    summary: '唐の都にならって碁盤の目のように整えられた、日本最初の本格的な都です。',
  },
  {
    id: 'ev-0701', year: 701, eraId: 'asuka', eraGroup: 'ancient', tier: 'basic',
    title: '大宝律令が制定され、律令国家が完成する', shortTitle: '大宝律令',
    person: '文武天皇・藤原不比等', culture: '白鳳文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '藤原京（奈良県）',
    goro: 'なおひとつ（701）の大宝律令',
    summary: '刑罰の「律」と政治のきまり「令」が整い、日本の律令国家のしくみが完成しました。',
  },
  {
    id: 'ev-0708', year: 708, eraId: 'asuka', eraGroup: 'ancient', tier: 'advanced',
    title: '日本で最初の流通貨幣とされる和同開珎がつくられる', shortTitle: '和同開珎',
    person: '元明天皇', culture: '白鳳文化', worldSync: '中国：唐の開元通宝にならう',
    regionId: 'kanto', placeName: '秩父（埼玉県・銅の発見）',
    goro: 'なおや（708）ピカピカ和同開珎',
    summary: '武蔵国（埼玉県）で自然銅が見つかったのを記念して、元号を和同にし貨幣を発行しました。',
  },

  // ===== 奈良 =====
  {
    id: 'ev-0710', year: 710, eraId: 'nara', eraGroup: 'ancient', tier: 'basic',
    title: '元明天皇が奈良の平城京に都を移す', shortTitle: '平城京遷都',
    person: '元明天皇', culture: '天平文化', worldSync: '中国：唐（最盛期）',
    regionId: 'kinki', placeName: '奈良市（奈良県）',
    goro: 'なんと（710）大きな平城京',
    summary: '唐の都・長安を手本にした平城京へ遷都し、ここから約80年間の奈良時代が始まります。',
  },
  {
    id: 'ev-0712', year: 712, eraId: 'nara', eraGroup: 'ancient', tier: 'basic',
    title: '現存する日本最古の歴史書『古事記』が完成する', shortTitle: '『古事記』完成',
    person: '太安万侶', culture: '天平文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '平城京（奈良県）',
    goro: 'ないじ（712）に記す古事記',
    summary: '神話から推古天皇までの歴史をまとめた、現存する日本最古の歴史書です。',
  },
  {
    id: 'ev-0720', year: 720, eraId: 'nara', eraGroup: 'ancient', tier: 'advanced',
    title: '舎人親王らによって『日本書紀』が完成する', shortTitle: '『日本書紀』完成',
    person: '舎人親王', culture: '天平文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '平城京（奈良県）',
    goro: 'な（7）に（2）を（0）書いたか日本書紀',
    summary: '漢文で書かれた公式の歴史書で、外国にも日本の歴史を示すために編さんされました。',
  },
  {
    id: 'ev-0723', year: 723, eraId: 'nara', eraGroup: 'ancient', tier: 'basic',
    title: '三世一身の法が出され、3代まで開墾地の私有を認める', shortTitle: '三世一身の法',
    person: '長屋王（朝廷）', culture: '天平文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '平城京（奈良県）',
    goro: 'な（7）に（2）さん（3）代まで三世一身',
    summary: '人口増加で口分田が足りなくなったため、新しく開墾した土地を3代まで私有OKにしました。',
  },
  {
    id: 'ev-0741', year: 741, eraId: 'nara', eraGroup: 'ancient', tier: 'basic',
    title: '聖武天皇が全国に国分寺・国分尼寺を建てる詔を出す', shortTitle: '国分寺建立の詔',
    person: '聖武天皇', culture: '天平文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '平城京・全国（奈良県）',
    goro: 'な（7）し（4）い（1）た国分寺',
    summary: 'ききんや伝染病の不安を仏教の力でしずめるため、国ごとに寺を建てさせました。',
  },
  {
    id: 'ev-0743', year: 743, eraId: 'nara', eraGroup: 'ancient', tier: 'basic',
    title: '墾田永年私財法が制定され、開墾地の永久私有を認める', shortTitle: '墾田永年私財法',
    person: '聖武天皇', culture: '天平文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '平城京（奈良県）',
    goro: 'なじみ（743）の墾田永年私財法',
    summary: '3代限定の三世一身の法では開墾が進まなかったため、永久に私有を認めました（荘園の始まり）。',
  },
  {
    id: 'ev-0752', year: 752, eraId: 'nara', eraGroup: 'ancient', tier: 'basic',
    title: '東大寺の大仏が完成し、開眼供養が行われる', shortTitle: '東大寺の大仏完成',
    person: '聖武天皇・行基', culture: '天平文化', worldSync: '中国：唐（国際色豊か）',
    regionId: 'kinki', placeName: '東大寺（奈良県）',
    goro: 'なごに（752）残す東大寺の大仏',
    summary: '民衆に人気があった僧・行基の協力で大仏が完成。インド僧を招くほど国際色豊かな式典でした。',
  },
  {
    id: 'ev-0759', year: 759, eraId: 'nara', eraGroup: 'ancient', tier: 'advanced',
    title: '唐から来日した鑑真が唐招提寺を建てる', shortTitle: '唐招提寺建立',
    person: '鑑真', culture: '天平文化', worldSync: '中国：唐（安史の乱のころ）',
    regionId: 'kinki', placeName: '奈良市（奈良県）',
    goro: 'なご（75）く（9）苦労した鑑真の唐招提寺',
    summary: '5回の失敗と失明を乗り越えて来日した唐の僧・鑑真が、仏教の正しい戒律を伝えました。',
  },

  // ===== 平安 =====
  {
    id: 'ev-0794', year: 794, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '桓武天皇が京都の平安京に都を移す', shortTitle: '平安京遷都',
    person: '桓武天皇', culture: '弘仁・貞観文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '京都市（京都府）',
    goro: 'なくよ（794）うぐいす平安京',
    summary: '奈良の仏教勢力から政治を切り離すため、桓武天皇が京都へ都を移しました。',
  },
  {
    id: 'ev-0797', year: 797, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '坂上田村麻呂が蝦夷討伐のため征夷大将軍になる', shortTitle: '坂上田村麻呂が征夷大将軍',
    person: '坂上田村麻呂', culture: '弘仁・貞観文化', worldSync: '中国：唐',
    regionId: 'tohoku', placeName: '胆沢城（岩手県）',
    goro: 'なく（79）な（7）蝦夷、田村麻呂',
    summary: '東北地方の蝦夷（えみし）を従えるため派遣され、のちに岩手県に胆沢城を築きました。',
  },
  {
    id: 'ev-0805', year: 805, eraId: 'heian', eraGroup: 'ancient', tier: 'advanced',
    title: '最澄が唐から帰国し、比叡山に天台宗を開く', shortTitle: '最澄が天台宗を開く',
    person: '最澄', culture: '弘仁・貞観文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '比叡山延暦寺（滋賀県）',
    goro: 'やれ（80）ご（5）りやく比叡山の最澄',
    summary: '最澄は比叡山延暦寺（滋賀・京都の境）を拠点に天台宗を広めました。',
  },
  {
    id: 'ev-0806', year: 806, eraId: 'heian', eraGroup: 'ancient', tier: 'advanced',
    title: '空海が唐から帰国し、高野山に真言宗を開く', shortTitle: '空海が真言宗を開く',
    person: '空海', culture: '弘仁・貞観文化', worldSync: '中国：唐',
    regionId: 'kinki', placeName: '高野山金剛峯寺（和歌山県）',
    goro: 'やれ（80）む（6）ずかしい密教、空海',
    summary: '空海は高野山金剛峯寺（和歌山県）を開き、真言宗を広めました。',
  },
  {
    id: 'ev-0866', year: 866, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '藤原良房が皇族以外で初の摂政となる', shortTitle: '藤原良房が摂政に',
    person: '藤原良房', culture: '国風文化', worldSync: '中国：唐の衰退期',
    regionId: 'kinki', placeName: '平安京（京都府）',
    goro: 'はむ（86）ろ（6）う者なし藤原良房',
    summary: '幼い天皇を助ける摂政に貴族として初めて就任し、藤原氏の摂関政治が始まりました。',
  },
  {
    id: 'ev-0894', year: 894, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '菅原道真の提案で遣唐使が停止される', shortTitle: '遣唐使の停止',
    person: '菅原道真', culture: '国風文化', worldSync: '中国：唐が衰退（907年滅亡）',
    regionId: 'kinki', placeName: '平安京（京都府）',
    goro: 'はくし（894）にもどす遣唐使',
    summary: '唐の衰退と航海の危険から遣唐使を中止。これが日本独自の「国風文化」を生むきっかけに！',
  },
  {
    id: 'ev-0935', year: 935, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '関東で平将門の乱、瀬戸内海で藤原純友の乱が起こる', shortTitle: '平将門・藤原純友の乱',
    person: '平将門・藤原純友', culture: '国風文化', worldSync: '中国：五代十国時代',
    regionId: 'kanto', placeName: '関東（茨城・千葉周辺）',
    goro: 'くみ（93）ご（5）ろ武士立つ将門の乱',
    summary: '地方で力を蓄えた武士が朝廷に反乱を起こし、武士の時代への幕開けとなりました。',
  },
  {
    id: 'ev-1016', year: 1016, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '藤原道長が摂政となり、摂関政治が全盛期を迎える', shortTitle: '藤原道長が摂政に',
    person: '藤原道長', culture: '国風文化', worldSync: '中国：宋',
    regionId: 'kinki', placeName: '平安京・宇治（京都府）',
    goro: 'とお（10）い（1）ろ（6）栄える藤原道長',
    summary: '娘を次々と天皇のきさきにし、「この世をばわが世とぞ思ふ」と望月の歌を詠みました。',
  },
  {
    id: 'ev-1051', year: 1051, eraId: 'heian', eraGroup: 'ancient', tier: 'advanced',
    title: '東北地方で前九年合戦が起こり、源氏が東国で力を伸ばす', shortTitle: '前九年合戦',
    person: '源頼義・源義家', culture: '国風文化', worldSync: '中国：宋',
    regionId: 'tohoku', placeName: '陸奥国（岩手県）',
    goro: 'とう（10）こ（5）い（1）東北・前九年',
    summary: '源頼義・義家親子が東北の豪族・安倍氏を滅ぼし、東国武士との主従関係を強めました。',
  },
  {
    id: 'ev-1086', year: 1086, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '白河上皇が院政を始める', shortTitle: '白河上皇の院政',
    person: '白河上皇', culture: '院政期文化', worldSync: '中国：宋',
    regionId: 'kinki', placeName: '平安京（京都府）',
    goro: 'いれ（10）やろ（86）う白河院政',
    summary: '天皇の位をゆずった上皇が実権をにぎる政治で、藤原氏の勢力を抑えました。',
  },
  {
    id: 'ev-1156', year: 1156, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '保元の乱が起こり、武士の力で朝廷の争いが決着する', shortTitle: '保元の乱',
    person: '平清盛・源義朝', culture: '院政期文化', worldSync: '中国：南宋',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'いいころ（1156）保元の乱',
    summary: '後白河天皇と崇徳上皇の対立に武士が参加し、武士が政治の表舞台に出るきっかけになりました。',
  },
  {
    id: 'ev-1159', year: 1159, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '平治の乱で平清盛が源義朝を破る', shortTitle: '平治の乱',
    person: '平清盛・源義朝', culture: '院政期文化', worldSync: '中国：南宋',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'いいこく（1159）平清盛の平治の乱',
    summary: '保元の乱の勝者どうし（平氏と源氏）が争い、勝利した平清盛が実権を握りました。',
  },
  {
    id: 'ev-1167', year: 1167, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '平清盛が武士として初めて太政大臣となる', shortTitle: '平清盛が太政大臣に',
    person: '平清盛', culture: '平氏文化（厳島神社）', worldSync: '中国：南宋（日宋貿易）',
    regionId: 'chugoku', placeName: '厳島神社・大輪田泊（広島・兵庫）',
    goro: 'いいむなげ（1167）の平清盛',
    summary: '武士として最高の位につき、神戸の港（大輪田泊）を整えて日宋貿易で栄えました。',
  },
  {
    id: 'ev-1185', year: 1185, eraId: 'heian', eraGroup: 'ancient', tier: 'basic',
    title: '壇ノ浦の戦いで平氏が滅亡し、源頼朝が守護・地頭を置く', shortTitle: '壇ノ浦の戦い・守護地頭',
    person: '源義経・源頼朝', culture: '鎌倉文化の幕開け', worldSync: '中国：南宋',
    regionId: 'chugoku', placeName: '壇ノ浦（山口県下関市）',
    goro: 'いいはこ（1185）つくろう鎌倉幕府',
    summary: '山口県の壇ノ浦で平氏を滅ぼし、頼朝が全国に守護・地頭を置いて事実上幕府が成立しました。',
  },

  // ===== 鎌倉 =====
  {
    id: 'ev-1192', year: 1192, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '源頼朝が征夷大将軍となり、鎌倉幕府が名実ともに成立する', shortTitle: '源頼朝が征夷大将軍',
    person: '源頼朝', culture: '鎌倉文化', worldSync: '中国：南宋',
    regionId: 'kanto', placeName: '鎌倉（神奈川県）',
    goro: 'いいくに（1192）つくろう鎌倉幕府',
    summary: '御家人との「御恩と奉公」の結びつきで、日本初の本格的な武家政権を築きました。',
  },
  {
    id: 'ev-1221', year: 1221, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '後鳥羽上皇が幕府討伐を図り敗れる（承久の乱）', shortTitle: '承久の乱',
    person: '後鳥羽上皇・北条政子', culture: '鎌倉文化', worldSync: 'モンゴル帝国拡大期',
    regionId: 'kinki', placeName: '京都・隠岐（京都・島根）',
    goro: 'ひとにふい（1221）の承久の乱',
    summary: '幕府軍が圧勝し、朝廷を監視するため京都に「六波羅探題」を置きました。',
  },
  {
    id: 'ev-1232', year: 1232, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '執権・北条泰時が日本初の武家法・御成敗式目を制定する', shortTitle: '御成敗式目',
    person: '北条泰時', culture: '鎌倉文化', worldSync: 'モンゴル帝国拡大期',
    regionId: 'kanto', placeName: '鎌倉（神奈川県）',
    goro: 'い（1）つ（2）み（3）に（2）しみる御成敗式目',
    summary: '裁判を公平に行うため、武士の道徳やルールを51か条にまとめた最初の武家法です。',
  },
  {
    id: 'ev-1274', year: 1274, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '元のフビライ＝ハンが北九州に攻めてくる（文永の役）', shortTitle: '元寇（文永の役）',
    person: '北条時宗・フビライ＝ハン', culture: '鎌倉文化', worldSync: '中国：元（1271建国）',
    regionId: 'kyushu', placeName: '博多湾（福岡県）',
    goro: 'ひとに（12）なし（74）と油断せず元寇',
    summary: '元・高麗の大軍が博多に上陸。集団戦法と「てつはう」に日本の武士は苦戦しました。',
  },
  {
    id: 'ev-1281', year: 1281, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '元が再び北九州に攻めてくる（弘安の役）', shortTitle: '元寇（弘安の役）',
    person: '北条時宗', culture: '鎌倉文化', worldSync: '中国：元',
    regionId: 'kyushu', placeName: '博多湾（福岡県）',
    goro: 'ひとに（12）はい（81）きた弘安の役',
    summary: '防塁を築いて耐え、暴風雨もあって元軍は撤退。しかし恩賞が足りず幕府は弱体化しました。',
  },
  {
    id: 'ev-1297', year: 1297, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '困窮した御家人を救うため永仁の徳政令が出される', shortTitle: '永仁の徳政令',
    person: '北条貞時', culture: '鎌倉文化', worldSync: '中国：元',
    regionId: 'kanto', placeName: '鎌倉（神奈川県）',
    goro: 'い（1）つ（2）く（9）な（7）御家人・徳政令',
    summary: '御家人の借金を帳消しにしましたが、かえって商人がお金を貸さなくなり経済が混乱しました。',
  },
  {
    id: 'ev-1333', year: 1333, eraId: 'kamakura', eraGroup: 'medieval', tier: 'basic',
    title: '足利尊氏・新田義貞らが鎌倉幕府を滅ぼす', shortTitle: '鎌倉幕府滅亡',
    person: '足利尊氏・新田義貞', culture: '鎌倉文化の終わり', worldSync: '中国：元末期',
    regionId: 'kanto', placeName: '鎌倉（神奈川県）',
    goro: 'ひとみさんざん（1333）鎌倉幕府滅亡',
    summary: '後醍醐天皇の呼びかけに武士たちが応じ、約150年続いた鎌倉幕府が滅亡しました。',
  },

  // ===== 室町 =====
  {
    id: 'ev-1334', year: 1334, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '後醍醐天皇が天皇中心の政治「建武の新政」を始める', shortTitle: '建武の新政',
    person: '後醍醐天皇', culture: '南北朝期', worldSync: '中国：元',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'いざ（13）みよ（34）建武の新政',
    summary: '公家を優遇し武士の不満を買ったため、わずか2年あまりで失敗に終わりました。',
  },
  {
    id: 'ev-1338', year: 1338, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '足利尊氏が征夷大将軍となり、室町幕府を開く', shortTitle: '室町幕府成立',
    person: '足利尊氏', culture: '北山文化の礎', worldSync: '中国：元',
    regionId: 'kinki', placeName: '京都・室町（京都府）',
    goro: 'いざみや（1338）へ足利尊氏',
    summary: '京都の北朝と奈良・吉野の南朝に分かれる南北朝時代の中、室町幕府が始まりました。',
  },
  {
    id: 'ev-1392', year: 1392, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '3代将軍・足利義満が南北朝を合一する', shortTitle: '南北朝の合一',
    person: '足利義満', culture: '北山文化（金閣）', worldSync: '中国：明（1368建国）',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'いざくに（1392）まとめる南北朝',
    summary: '約60年続いた南北朝の対立を終わらせ、室町幕府の全盛期を築きました。',
  },
  {
    id: 'ev-1404', year: 1404, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '足利義満が明との勘合貿易（日明貿易）を始める', shortTitle: '勘合貿易の開始',
    person: '足利義満', culture: '北山文化', worldSync: '中国：明（永楽帝）',
    regionId: 'kinki', placeName: '兵庫・博多（兵庫・福岡）',
    goro: 'いよいよ（1404）進む勘合貿易',
    summary: '海賊（倭寇）と区別するため「勘合」という合い札を使って明と貿易しました。',
  },
  {
    id: 'ev-1428', year: 1428, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '近江の馬借らが借金帳消しを求め「正長の土一揆」を起こす', shortTitle: '正長の土一揆',
    person: '馬借・農民', culture: '室町期', worldSync: '中国：明',
    regionId: 'kinki', placeName: '近江・京都（滋賀・京都）',
    goro: 'いよ（14）つや（28）ないぞ正長の土一揆',
    summary: '運送業者（馬借）や農民が団結して徳政を求めた、日本初の大規模な土一揆です。',
  },
  {
    id: 'ev-1467', year: 1467, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '将軍の跡継ぎ争いから「応仁の乱」が京都で起こる', shortTitle: '応仁の乱',
    person: '細川勝元・山名宗全', culture: '東山文化（銀閣）', worldSync: '中国：明',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'ひとよむなし（1467）応仁の乱',
    summary: '11年も続いた戦いで京都は焼け野原となり、実力で上の者を倒す「戦国時代」が始まりました。',
  },
  {
    id: 'ev-1485', year: 1485, eraId: 'muromachi', eraGroup: 'medieval', tier: 'advanced',
    title: '山城国（京都）の国人・農民が8年間自治を行う（山城の国一揆）', shortTitle: '山城の国一揆',
    person: '山城国の国人・農民', culture: '東山文化', worldSync: '大航海時代の幕開け',
    regionId: 'kinki', placeName: '京都府南部',
    goro: 'いよ（14）はこ（85）んだ山城国一揆',
    summary: '戦いに苦しんだ武士（国人）と農民が力を合わせ、守護大名を追い出して自治を行いました。',
  },
  {
    id: 'ev-1488', year: 1488, eraId: 'muromachi', eraGroup: 'medieval', tier: 'advanced',
    title: '加賀（石川県）で一向宗の門徒が守護を倒す（加賀の一向一揆）', shortTitle: '加賀の一向一揆',
    person: '一向宗（浄土真宗）門徒', culture: '東山文化', worldSync: '大航海時代',
    regionId: 'chubu', placeName: '加賀（石川県）',
    goro: 'いよ（14）はは（88）強い加賀の一向一揆',
    summary: '石川県で浄土真宗の信者が守護大名を倒し、約100年間も自分たちで国を治めました。',
  },
  {
    id: 'ev-1543', year: 1543, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: 'ポルトガル人が種子島に漂着し、鉄砲を伝える', shortTitle: '鉄砲伝来（種子島）',
    person: 'ポルトガル人', culture: '南蛮文化', worldSync: 'ヨーロッパ：大航海時代',
    regionId: 'kyushu', placeName: '種子島（鹿児島県）',
    goro: 'いごよさん（1543）かさむ鉄砲伝来',
    summary: '鹿児島県の種子島に伝わった鉄砲は全国に広まり、戦国の戦い方を大きく変えました。',
  },
  {
    id: 'ev-1549', year: 1549, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '宣教師フランシスコ＝ザビエルが鹿児島でキリスト教を伝える', shortTitle: 'キリスト教伝来',
    person: 'フランシスコ＝ザビエル', culture: '南蛮文化', worldSync: 'ヨーロッパ：宗教改革後',
    regionId: 'kyushu', placeName: '鹿児島市（鹿児島県）',
    goro: 'いごよく（1549）広まるキリスト教',
    summary: 'イエズス会のザビエルが鹿児島に上陸し、九州や西日本の大名を中心に広まりました。',
  },
  {
    id: 'ev-1560', year: 1560, eraId: 'muromachi', eraGroup: 'medieval', tier: 'basic',
    title: '織田信長が桶狭間の戦いで今川義元の大軍を破る', shortTitle: '桶狭間の戦い',
    person: '織田信長・今川義元', culture: '戦国期', worldSync: '中国：明',
    regionId: 'chubu', placeName: '桶狭間（愛知県）',
    goro: 'いごむれ（1560）なす信長・桶狭間',
    summary: '圧倒的に不利だった織田信長が今川義元を破り、全国統一への一歩を踏み出しました。',
  },

  // ===== 安土桃山 =====
  {
    id: 'ev-1573', year: 1573, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '織田信長が将軍・足利義昭を追放し、室町幕府が滅亡する', shortTitle: '室町幕府滅亡',
    person: '織田信長・足利義昭', culture: '桃山文化', worldSync: '中国：明',
    regionId: 'kinki', placeName: '京都・安土（京都・滋賀）',
    goro: 'いごなみ（1573）の室町幕府',
    summary: '15代将軍・足利義昭を京都から追放し、ここから安土桃山時代が始まります。',
  },
  {
    id: 'ev-1575', year: 1575, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '織田・徳川連合軍が長篠の戦いで鉄砲を使い武田勝頼を破る', shortTitle: '長篠の戦い',
    person: '織田信長・徳川家康', culture: '桃山文化', worldSync: '中国：明',
    regionId: 'chubu', placeName: '長篠（愛知県）',
    goro: 'いごなご（1575）む間もなく長篠の鉄砲隊',
    summary: '馬防柵と大量の鉄砲を組み合わせて、最強といわれた武田氏の騎馬隊を破りました。',
  },
  {
    id: 'ev-1582', year: 1582, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '明智光秀が織田信長を討つ（本能寺の変）／秀吉が太閤検地を開始', shortTitle: '本能寺の変・太閤検地',
    person: '明智光秀・織田信長・豊臣秀吉', culture: '桃山文化', worldSync: '天正遣欧使節の出発',
    regionId: 'kinki', placeName: '本能寺（京都府）',
    goro: 'いちごぱんつ（1582）本能寺の変',
    summary: '信長が京都・本能寺で倒れ、跡を継いだ豊臣秀吉が全国の土地を測る太閤検地を始めました。',
  },
  {
    id: 'ev-1588', year: 1588, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '豊臣秀吉が農民から武器を取り上げる「刀狩令」を出す', shortTitle: '刀狩令',
    person: '豊臣秀吉', culture: '桃山文化', worldSync: '英・スペイン無敵艦隊の海戦',
    regionId: 'kinki', placeName: '京都・全国（京都府）',
    goro: 'いごはや（1588）まる兵農分離・刀狩',
    summary: '一揆を防ぎ農業に専念させるため武器を集め、武士と農民の身分を分ける「兵農分離」が進みました。',
  },
  {
    id: 'ev-1590', year: 1590, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '豊臣秀吉が小田原の北条氏を滅ぼし、全国統一を果たす', shortTitle: '秀吉の全国統一',
    person: '豊臣秀吉', culture: '桃山文化', worldSync: '中国：明',
    regionId: 'kanto', placeName: '小田原（神奈川県）',
    goro: 'いごく（159）れ（0）全国統一・秀吉',
    summary: '神奈川県の小田原城を攻め落とし、約100年続いた戦国時代をついに終わらせました。',
  },
  {
    id: 'ev-1592', year: 1592, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '豊臣秀吉が明の征服をめざし朝鮮へ出兵する（文禄の役）', shortTitle: '朝鮮出兵（文禄の役）',
    person: '豊臣秀吉', culture: '桃山文化', worldSync: '明・李氏朝鮮との戦い',
    regionId: 'kyushu', placeName: '名護屋城（佐賀県）',
    goro: 'いごくに（1592）攻め込む朝鮮出兵',
    summary: '佐賀県の名護屋城を拠点に出兵（1597年慶長の役も）しましたが、秀吉の死で撤退しました。',
  },
  {
    id: 'ev-1600', year: 1600, eraId: 'azuchi', eraGroup: 'early_modern', tier: 'basic',
    title: '徳川家康が関ヶ原の戦いで石田三成を破る', shortTitle: '関ヶ原の戦い',
    person: '徳川家康・石田三成', culture: '桃山文化', worldSync: 'イギリス東インド会社設立',
    regionId: 'chubu', placeName: '関ヶ原（岐阜県）',
    goro: 'ヒーロー（16）おおぜい（00）関ヶ原',
    summary: '岐阜県関ヶ原での「天下分け目の戦い」に勝利し、徳川家康が実権を完全に握りました。',
  },

  // ===== 江戸 =====
  {
    id: 'ev-1603', year: 1603, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '徳川家康が征夷大将軍となり、江戸幕府を開く', shortTitle: '江戸幕府を開く',
    person: '徳川家康', culture: '江戸初期文化', worldSync: 'オランダ東インド会社設立直後',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'いろ（16）おさ（03）める江戸幕府',
    summary: 'ここから約260年間も平和が続く江戸時代がスタートしました。',
  },
  {
    id: 'ev-1615', year: 1615, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '大坂夏の陣で豊臣氏が滅び、武家諸法度が制定される', shortTitle: '大坂夏の陣・武家諸法度',
    person: '徳川家康・徳川秀忠', culture: '江戸初期', worldSync: '中国：明',
    regionId: 'kinki', placeName: '大坂城（大阪府）',
    goro: 'いろ（16）いこ（15）う武家諸法度',
    summary: '豊臣家を滅ぼした直後、大名たちを厳しく統制するためのルール「武家諸法度」を定めました。',
  },
  {
    id: 'ev-1635', year: 1635, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '3代将軍・徳川家光が参勤交代を制度化する', shortTitle: '参勤交代の制度化',
    person: '徳川家光', culture: '江戸初期', worldSync: '日本人の海外渡航禁止',
    regionId: 'kanto', placeName: '江戸・五街道（東京都）',
    goro: 'いろ（16）みこ（35）む参勤交代',
    summary: '大名を1年おきに江戸と領地で行き来させ、お金を使わせて幕府に反乱できないようにしました。',
  },
  {
    id: 'ev-1637', year: 1637, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '天草四郎をリーダーに「島原・天草一揆」が起こる', shortTitle: '島原・天草一揆',
    person: '天草四郎', culture: '江戸初期', worldSync: 'キリスト教弾圧強化',
    regionId: 'kyushu', placeName: '島原・天草（長崎・熊本）',
    goro: 'いろいろ（16）みな（37）島原の一揆',
    summary: '重い年貢とキリスト教弾圧に苦しんだ農民らが反乱。幕府は鎖国をさらに徹底しました。',
  },
  {
    id: 'ev-1639', year: 1639, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: 'ポルトガル船の来航を禁止し、鎖国が完成する', shortTitle: '鎖国の完成',
    person: '徳川家光', culture: '江戸初期', worldSync: '中国：明末期（翌々年出島へ）',
    regionId: 'kyushu', placeName: '長崎・出島（長崎県）',
    goro: 'いご（16）さく（39）花も見ぬ鎖国',
    summary: '以降200年以上、長崎の出島などでオランダ・清（中国）等との限られた貿易のみになりました。',
  },
  {
    id: 'ev-1669', year: 1669, eraId: 'edo', eraGroup: 'early_modern', tier: 'advanced',
    title: '蝦夷地でアイヌの指導者シャクシャインが松前藩に反乱する', shortTitle: 'シャクシャインの戦い',
    person: 'シャクシャイン', culture: 'アイヌ文化', worldSync: '中国：清',
    regionId: 'hokkaido', placeName: '蝦夷地（北海道）',
    goro: 'いろ（16）むく（69）シャクシャイン',
    summary: '松前藩との不公平な交易に反発したアイヌの人々が立ち上がった戦いです。',
  },
  {
    id: 'ev-1685', year: 1685, eraId: 'edo', eraGroup: 'early_modern', tier: 'advanced',
    title: '5代将軍・徳川綱吉が生類憐みの令を出す', shortTitle: '生類憐みの令',
    person: '徳川綱吉', culture: '元禄文化', worldSync: '中国：清（康熙帝）',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'いろ（16）やこ（85）しい生類憐み',
    summary: '犬をはじめ生き物を大切にする法令を出しましたが、行き過ぎた罰則で庶民は困りました。',
  },
  {
    id: 'ev-1716', year: 1716, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '8代将軍・徳川吉宗が「享保の改革」を始める', shortTitle: '享保の改革',
    person: '徳川吉宗', culture: '江戸中期', worldSync: '中国：清',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'ひな（17）いろいろ（16）吉宗の享保の改革',
    summary: '目安箱の設置、公事方御定書の制定、新田開発などで幕府の財政立て直しを図りました。',
  },
  {
    id: 'ev-1774', year: 1774, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '杉田玄白・前野良沢らがオランダ語の医学書『解体新書』を出版', shortTitle: '『解体新書』出版',
    person: '杉田玄白・前野良沢', culture: '化政文化（蘭学）', worldSync: 'アメリカ独立宣言(1776)直前',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'ひな（17）なし（74）で出す解体新書',
    summary: 'オランダの医学書を苦労して日本語に翻訳し、蘭学が大きく発展するきっかけになりました。',
  },
  {
    id: 'ev-1787', year: 1787, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '老中・松平定信が「寛政の改革」を始める', shortTitle: '寛政の改革',
    person: '松平定信', culture: '化政文化', worldSync: 'フランス革命(1789)直前',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'いな（17）やな（87）きびしい寛政の改革',
    summary: '田沼意次の政治を改め、きびしい質素倹約や朱子学の奨励を行いましたが、厳しすぎて不評でした。',
  },
  {
    id: 'ev-1792', year: 1792, eraId: 'edo', eraGroup: 'early_modern', tier: 'advanced',
    title: 'ロシアの使節ラクスマンが北海道・根室に来航し通商を求める', shortTitle: 'ラクスマン根室来航',
    person: 'ラクスマン', culture: '化政文化', worldSync: 'ロシアの南下政策',
    regionId: 'hokkaido', placeName: '根室（北海道）',
    goro: 'いなくに（1792）来たぞラクスマン',
    summary: '漂流民・大黒屋光太夫を送り届けて通商を求め、幕府は蝦夷地の警備を強めました。',
  },
  {
    id: 'ev-1808', year: 1808, eraId: 'edo', eraGroup: 'early_modern', tier: 'advanced',
    title: '間宮林蔵が樺太探検で間宮海峡を発見／フェートン号事件', shortTitle: '間宮海峡発見・フェートン号',
    person: '間宮林蔵', culture: '化政文化', worldSync: 'ヨーロッパ：ナポレオン戦争',
    regionId: 'hokkaido', placeName: '樺太・長崎（北海道・長崎）',
    goro: 'いは（18）れや（08）樺太は島だった',
    summary: '間宮林蔵が樺太が島であることを確かめ、同じ年にイギリス軍艦が長崎に侵入しました。',
  },
  {
    id: 'ev-1825', year: 1825, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '幕府が外国船を問答無用で追い払う「異国船打払令」を出す', shortTitle: '異国船打払令',
    person: '江戸幕府', culture: '化政文化', worldSync: '欧米列強のアジア進出',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'いや（18）にご（25）追い払え異国船',
    summary: '近づく外国船を打ち払う強硬策をとりましたが、モリソン号事件や蛮社の獄を招きました。',
  },
  {
    id: 'ev-1837', year: 1837, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '元役人の大塩平八郎が飢えた人々を救うため大坂で反乱を起こす', shortTitle: '大塩平八郎の乱',
    person: '大塩平八郎', culture: '江戸後期', worldSync: '中国：アヘン戦争(1840)直前',
    regionId: 'kinki', placeName: '大坂（大阪府）',
    goro: 'いやみな（1837）役人に大塩の乱',
    summary: '天保のききんで苦しむ民衆を救わない幕府に怒り、元役人が起こした反乱は幕府に衝撃を与えました。',
  },
  {
    id: 'ev-1841', year: 1841, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '老中・水野忠邦が「天保の改革」を始める', shortTitle: '天保の改革',
    person: '水野忠邦', culture: '江戸後期', worldSync: '中国：アヘン戦争の最中',
    regionId: 'kanto', placeName: '江戸（東京都）',
    goro: 'いや（18）よい（41）と物価下げる天保の改革',
    summary: '物価を下げるため株仲間を解散させたりぜいたくを禁止しましたが、約2年で失敗しました。',
  },
  {
    id: 'ev-1853', year: 1853, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: 'アメリカのペリーが黒船を率いて浦賀に来航する', shortTitle: 'ペリー来航（黒船）',
    person: 'ペリー', culture: '幕末', worldSync: 'アメリカ：捕鯨船の補給地探し',
    regionId: 'kanto', placeName: '浦賀（神奈川県）',
    goro: 'いやでござんす（1853）ペリー来航',
    summary: '4隻の黒船で開国を迫り、長く続いた鎖国体制が大きく揺らぎ始めました。',
  },
  {
    id: 'ev-1854', year: 1854, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: 'ペリーと日米和親条約を結び、下田・函館を開港する', shortTitle: '日米和親条約（開国）',
    person: '阿部正弘・ペリー', culture: '幕末', worldSync: 'アメリカとの国交開始',
    regionId: 'chubu', placeName: '下田・函館（静岡・北海道）',
    goro: 'いやこし（1854）の開国・日米和親条約',
    summary: '200年以上続いた鎖国が終わり、アメリカの船に薪・水・食料を補給する2港を開きました。',
  },
  {
    id: 'ev-1858', year: 1858, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '井伊直弼が日米修好通商条約を結び、安政の大獄を行う', shortTitle: '日米修好通商条約・安政の大獄',
    person: '井伊直弼・ハリス', culture: '幕末', worldSync: '欧米との不平等条約',
    regionId: 'kanto', placeName: '横浜・江戸（神奈川・東京）',
    goro: 'いやこわ（1858）修好通商条約',
    summary: '領事裁判権を認め関税自主権がない「不平等条約」を結び、反対派を厳しく処罰しました。',
  },
  {
    id: 'ev-1860', year: 1860, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '大老・井伊直弼が江戸城桜田門外で暗殺される', shortTitle: '桜田門外の変',
    person: '井伊直弼', culture: '幕末', worldSync: 'アメリカ南北戦争(1861)直前',
    regionId: 'kanto', placeName: '江戸城桜田門外（東京都）',
    goro: 'いや（18）む（6）れ（0）襲う桜田門外の変',
    summary: '安政の大獄への怒りから水戸浪士らが井伊直弼を暗殺し、幕府の威信は大きく落ちました。',
  },
  {
    id: 'ev-1862', year: 1862, eraId: 'edo', eraGroup: 'early_modern', tier: 'advanced',
    title: '薩摩藩の大名行列を横切ったイギリス人が斬られる（生麦事件）', shortTitle: '生麦事件',
    person: '島津久光', culture: '幕末', worldSync: 'イギリスとの対立激化',
    regionId: 'kanto', placeName: '生麦（神奈川県横浜市）',
    goro: 'いや（18）む（6）に（2）斬った生麦事件',
    summary: 'この事件の報復として、翌年イギリス艦隊が鹿児島を砲撃する薩英戦争が起きました。',
  },
  {
    id: 'ev-1863', year: 1863, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '生麦事件の報復でイギリスが鹿児島を砲撃する（薩英戦争）', shortTitle: '薩英戦争',
    person: '薩摩藩・イギリス艦隊', culture: '幕末', worldSync: '欧米の軍事力を体感',
    regionId: 'kyushu', placeName: '鹿児島湾（鹿児島県）',
    goro: 'いや（18）む（6）ざ（3）ん薩英戦争',
    summary: '西洋の圧倒的な軍事力を知った薩摩藩は、攘夷からイギリスとの接近へと方針を変えました。',
  },
  {
    id: 'ev-1866', year: 1866, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '坂本龍馬の仲立ちで薩摩藩と長州藩が同盟を結ぶ（薩長同盟）', shortTitle: '薩長同盟',
    person: '坂本龍馬・西郷隆盛・木戸孝允', culture: '幕末', worldSync: '幕府打倒への動き',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'いや（18）む（6）む（6）手を組む薩長同盟',
    summary: '仲が悪かった薩摩と長州が手を結び、江戸幕府を倒す大きな力となりました。',
  },
  {
    id: 'ev-1867', year: 1867, eraId: 'edo', eraGroup: 'early_modern', tier: 'basic',
    title: '徳川慶喜が大政奉還を行い、王政復古の大号令が出される', shortTitle: '大政奉還・王政復古',
    person: '徳川慶喜', culture: '幕末', worldSync: '江戸幕府の終わり',
    regionId: 'kinki', placeName: '二条城（京都府）',
    goro: 'いやむな（1867）しく大政奉還',
    summary: '15代将軍・徳川慶喜が政権を天皇に返し、260年続いた江戸幕府が幕を閉じました。',
  },

  // ===== 明治 =====
  {
    id: 'ev-1868', year: 1868, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '戊辰戦争・五箇条の御誓文が出され、明治維新が始まる', shortTitle: '明治維新・五箇条の御誓文',
    person: '西郷隆盛・勝海舟', culture: '文明開化', worldSync: '欧米に追いつく近代化開始',
    regionId: 'kanto', placeName: '東京（江戸から改称）',
    goro: 'ひとつやろうや（1868）明治維新',
    summary: '新政府の基本方針「五箇条の御誓文」が出され、江戸を東京と改めて近代化が始まりました。',
  },
  {
    id: 'ev-1869', year: 1869, eraId: 'meiji', eraGroup: 'modern', tier: 'advanced',
    title: '大名が土地と人民を天皇に返す「版籍奉還」が行われる', shortTitle: '版籍奉還',
    person: '明治政府', culture: '文明開化', worldSync: 'スエズ運河開通',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いや（18）むく（69）われる版籍奉還',
    summary: '「版」は土地、「籍」は人民。中央集権国家をつくるための第一歩でした。',
  },
  {
    id: 'ev-1871', year: 1871, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '藩を廃止して府県を置く「廃藩置県」／岩倉使節団を派遣', shortTitle: '廃藩置県・岩倉使節団',
    person: '岩倉具視・大久保利通', culture: '文明開化', worldSync: '欧米へ使節団を派遣',
    regionId: 'kanto', placeName: '東京・全国（東京都）',
    goro: 'いや（18）ない（71）藩は廃藩置県',
    summary: '全国に知事を派遣する中央集権が完成。同年、不平等条約改正と視察のため岩倉使節団が出発しました。',
  },
  {
    id: 'ev-1872', year: 1872, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '学制公布・新橋〜横浜間に鉄道開通・富岡製糸場が操業開始', shortTitle: '学制・鉄道開通・富岡製糸場',
    person: '明治政府', culture: '文明開化', worldSync: '殖産興業の推進',
    regionId: 'kanto', placeName: '新橋〜横浜・富岡（東京・神奈川・群馬）',
    goro: 'いや（18）なに（72）これ鉄道・富岡製糸場',
    summary: '小学校制度、日本初の鉄道、群馬県の官営模範工場・富岡製糸場が同じ年にスタートしました。',
  },
  {
    id: 'ev-1873', year: 1873, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '徴兵令と地租改正が実施される', shortTitle: '徴兵令・地租改正',
    person: '明治政府', culture: '文明開化', worldSync: '富国強兵の柱',
    regionId: 'kanto', placeName: '東京・全国（東京都）',
    goro: 'いやなみ（1873）地租改正・徴兵令',
    summary: '満20歳以上の男子に兵役を課し、税金は米ではなく地価の3％を現金で納める仕組みに変えました。',
  },
  {
    id: 'ev-1874', year: 1874, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '板垣退助らが民撰議院設立の建白書を提出（自由民権運動の始まり）', shortTitle: '民撰議院設立の建白書',
    person: '板垣退助', culture: '明治文化', worldSync: '議会政治への動き',
    regionId: 'shikoku', placeName: '高知県（土佐）・東京',
    goro: 'いやなよ（1874）変えたい自由民権運動',
    summary: '国民が選んだ議員による国会を開くよう政府に求め、全国に自由民権運動が広がりました。',
  },
  {
    id: 'ev-1875', year: 1875, eraId: 'meiji', eraGroup: 'modern', tier: 'advanced',
    title: 'ロシアと樺太・千島交換条約を結ぶ／朝鮮で江華島事件', shortTitle: '樺太・千島交換条約',
    person: '明治政府', culture: '明治文化', worldSync: 'ロシア・朝鮮との国境交渉',
    regionId: 'hokkaido', placeName: '千島列島・樺太（北方）',
    goro: 'いや（18）なご（75）む樺太・千島交換',
    summary: '樺太をロシア領、千島列島を日本領と決めました。同年、朝鮮で江華島事件が起こりました。',
  },
  {
    id: 'ev-1877', year: 1877, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '西郷隆盛らが政府に反乱を起こす（西南戦争）', shortTitle: '西南戦争',
    person: '西郷隆盛', culture: '明治文化', worldSync: '最後の士族反乱',
    regionId: 'kyushu', placeName: '鹿児島・熊本（九州）',
    goro: 'いやなな（1877）西南戦争',
    summary: '鹿児島で起こった最大の士族反乱ですが政府軍が勝利し、以降は言論による自由民権運動が中心に。',
  },
  {
    id: 'ev-1881', year: 1881, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '国会開設の勅諭が出され、板垣退助が自由党を結成する', shortTitle: '国会開設の勅諭・自由党',
    person: '板垣退助', culture: '明治文化', worldSync: '政党政治の芽生え',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いや（18）はい（81）10年後に国会・自由党',
    summary: '10年後の国会開設が約束され、翌1882年には大隈重信が立憲改進党を結成しました。',
  },
  {
    id: 'ev-1885', year: 1885, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '内閣制度が創設され、伊藤博文が初代内閣総理大臣になる', shortTitle: '内閣制度・初代首相伊藤博文',
    person: '伊藤博文', culture: '明治文化', worldSync: '近代国家の統治機構',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いや（18）はこ（85）んだ内閣制度',
    summary: '太政官制に代わって内閣制度が作られ、伊藤博文が日本最初の総理大臣になりました。',
  },
  {
    id: 'ev-1886', year: 1886, eraId: 'meiji', eraGroup: 'modern', tier: 'advanced',
    title: 'イギリス船ノルマントン号が沈没し日本人乗客全員が死亡', shortTitle: 'ノルマントン号事件',
    person: 'イギリス人船長', culture: '明治文化', worldSync: '領事裁判権への怒り',
    regionId: 'kinki', placeName: '紀州沖（和歌山県）',
    goro: 'いや（18）はろ（86）う怒りノルマントン号',
    summary: 'イギリス人船長が軽い罰で済んだことから、不平等条約（領事裁判権）撤廃の声が一気に高まりました。',
  },
  {
    id: 'ev-1889', year: 1889, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '大日本帝国憲法が発布される（2月11日）', shortTitle: '大日本帝国憲法発布',
    person: '伊藤博文・黒田清隆', culture: '明治文化', worldSync: 'アジア初の近代憲法',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いちはやく（1889）発布された憲法',
    summary: 'プロイセン（ドイツ）を手本に、天皇主権の憲法が発布され、翌1890年に第1回帝国議会が開かれました。',
  },
  {
    id: 'ev-1894', year: 1894, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '日清戦争が始まる／陸奥宗光が領事裁判権の撤廃に成功', shortTitle: '日清戦争・領事裁判権撤廃',
    person: '陸奥宗光', culture: '明治文化', worldSync: '朝鮮：甲午農民戦争がきっかけ',
    regionId: 'chugoku', placeName: '広島大本営・下関（広島・山口）',
    goro: 'ひとはくし（1894）の日清戦争',
    summary: '朝鮮をめぐり清と戦った日清戦争が開戦。同じ年にイギリスとの間で領事裁判権撤廃に調印しました。',
  },
  {
    id: 'ev-1895', year: 1895, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '下関条約で日清戦争に勝利するが、三国干渉で遼東半島を返還', shortTitle: '下関条約・三国干渉',
    person: '伊藤博文・李鴻章', culture: '明治文化', worldSync: 'ロシア・ドイツ・フランスの三国干渉',
    regionId: 'chugoku', placeName: '下関（山口県）',
    goro: 'いや（18）くこ（95）うなる三国干渉',
    summary: '清から多額の賠償金と台湾などを得ましたが、ロシア・ドイツ・フランスの圧力で遼東半島を返しました。',
  },
  {
    id: 'ev-1901', year: 1901, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '八幡製鉄所が操業開始／田中正造が足尾銅山鉱毒事件で直訴', shortTitle: '八幡製鉄所・足尾鉱毒事件',
    person: '田中正造', culture: '日本の産業革命', worldSync: '重工業の始まりと公害第一号',
    regionId: 'kyushu', placeName: '北九州市（福岡県）・栃木県',
    goro: 'いく（19）れい（01）鉄作る八幡製鉄所',
    summary: '日清戦争の賠償金をもとに福岡県の八幡製鉄所が稼働。同年、日本の公害第一号で田中正造が直訴しました。',
  },
  {
    id: 'ev-1902', year: 1902, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: 'ロシアの南下政策に対抗して日英同盟を結ぶ', shortTitle: '日英同盟',
    person: '桂太郎', culture: '明治文化', worldSync: 'イギリスとの同盟',
    regionId: 'kanto', placeName: '東京・ロンドン',
    goro: 'いく（19）おに（02）ロシアに日英同盟',
    summary: '東アジアに南下するロシアに対抗するため、世界の大国イギリスと同盟を結びました。',
  },
  {
    id: 'ev-1904', year: 1904, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '満州・朝鮮をめぐりロシアとの日露戦争が始まる', shortTitle: '日露戦争',
    person: '東郷平八郎・乃木希典', culture: '明治文化', worldSync: 'ロシア帝国との戦争',
    regionId: 'kyushu', placeName: '対馬海峡（日本海海戦）',
    goro: 'いくわよ（1904）日露戦争',
    summary: '日本海海戦などで勝利し、翌1905年にアメリカ仲介のポーツマス条約（賠償金なし）を結びました。',
  },
  {
    id: 'ev-1910', year: 1910, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '日本が韓国を併合し、ソウルに朝鮮総督府を置く', shortTitle: '韓国併合',
    person: '伊藤博文暗殺(1909)後', culture: '明治末期', worldSync: '朝鮮半島の植民地化',
    regionId: 'kyushu', placeName: '対馬海峡の対岸・朝鮮半島',
    goro: 'いく（19）とう（10）韓国併合',
    summary: '韓国を植民地とし、ソウルに朝鮮総督府を置いて日本の統治下に置きました。',
  },
  {
    id: 'ev-1911', year: 1911, eraId: 'meiji', eraGroup: 'modern', tier: 'basic',
    title: '小村寿太郎が関税自主権を回復し、不平等条約改正が完了', shortTitle: '関税自主権の回復',
    person: '小村寿太郎', culture: '『青鞜』創刊（平塚らいてう）', worldSync: '中国：辛亥革命',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いくいい（1911）年、関税自主権の回復',
    summary: '1894年の領事裁判権撤廃に続き、1911年に関税自主権を回復して欧米と対等な条約になりました。',
  },

  // ===== 大正 =====
  {
    id: 'ev-1914', year: 1914, eraId: 'taisho', eraGroup: 'modern', tier: 'basic',
    title: 'サラエボ事件をきっかけに第一次世界大戦が始まる', shortTitle: '第一次世界大戦',
    person: '大隈重信内閣', culture: '大正デモクラシー', worldSync: 'ヨーロッパ全域の大戦',
    regionId: 'kanto', placeName: '日本は日英同盟で参戦',
    goro: 'いくいし（1914）で世界大戦',
    summary: '日英同盟を理由に連合国側で参戦。ヨーロッパからの輸出が止まり日本は大戦景気になりました。',
  },
  {
    id: 'ev-1917', year: 1917, eraId: 'taisho', eraGroup: 'modern', tier: 'advanced',
    title: 'ロシア革命が起こり、世界初の社会主義政権が成立する', shortTitle: 'ロシア革命',
    person: 'レーニン', culture: '大正デモクラシー', worldSync: 'ロシア帝国崩壊→後のソ連',
    regionId: 'hokkaido', placeName: 'シベリア・北方（翌年出兵）',
    goro: 'いく（19）いな（17）ロシア革命',
    summary: 'ロシアで皇帝が倒れ社会主義政権が誕生。これを警戒した日本などは翌年シベリア出兵を行いました。',
  },
  {
    id: 'ev-1918', year: 1918, eraId: 'taisho', eraGroup: 'modern', tier: 'basic',
    title: '富山から米騒動が広がり、原敬が初の本格的政党内閣をつくる', shortTitle: '米騒動・原敬の政党内閣',
    person: '原敬', culture: '大正デモクラシー', worldSync: '第一次世界大戦終結',
    regionId: 'chubu', placeName: '魚津市（富山県）',
    goro: 'いくいや（1918）米が高い、米騒動',
    summary: 'シベリア出兵による米価急騰で富山から全国へ米騒動が広がり、平民宰相・原敬の内閣が誕生しました。',
  },
  {
    id: 'ev-1919', year: 1919, eraId: 'taisho', eraGroup: 'modern', tier: 'advanced',
    title: 'ベルサイユ条約調印／朝鮮で三・一独立運動、中国で五・四運動', shortTitle: 'ベルサイユ条約・三一/五四運動',
    person: 'ウィルソン（米大統領）', culture: '大正デモクラシー', worldSync: 'パリ講和会議・アジアの独立運動',
    regionId: 'kanto', placeName: 'パリ・東アジア',
    goro: 'いく（19）いく（19）パリ講和・ベルサイユ',
    summary: '第一次世界大戦の講和条約が結ばれ、民族自決の影響で朝鮮・中国で独立運動が起きました。',
  },
  {
    id: 'ev-1920', year: 1920, eraId: 'taisho', eraGroup: 'modern', tier: 'basic',
    title: '世界平和をめざす「国際連盟」が発足する（本部ジュネーブ）', shortTitle: '国際連盟の発足',
    person: 'ウィルソン・新渡戸稲造', culture: '大正デモクラシー', worldSync: 'アメリカは不参加',
    regionId: 'kanto', placeName: 'ジュネーブ（日本は常任理事国）',
    goro: 'いくにわ（1920）は世界、国際連盟',
    summary: 'アメリカ大統領ウィルソンの提唱で発足しましたが、アメリカ自身は議会の反対で不参加でした。',
  },
  {
    id: 'ev-1922', year: 1922, eraId: 'taisho', eraGroup: 'modern', tier: 'advanced',
    title: '被差別部落の解放をめざす全国水平社が結成される', shortTitle: '全国水平社結成',
    person: '西光万吉ら', culture: '大正デモクラシー', worldSync: 'ソビエト連邦成立',
    regionId: 'kinki', placeName: '京都（京都府）',
    goro: 'いく（19）ふうふ（22）平等に全国水平社',
    summary: '「人の世に熱あれ、人間に光あれ」と宣言し、差別の撤廃を求める運動が始まりました。',
  },
  {
    id: 'ev-1923', year: 1923, eraId: 'taisho', eraGroup: 'modern', tier: 'basic',
    title: '関東大震災が9月1日に起こり、東京・横浜が大きな被害を受ける', shortTitle: '関東大震災',
    person: '関東の住民', culture: '大正文化', worldSync: '9月1日は防災の日',
    regionId: 'kanto', placeName: '東京・横浜（関東南部）',
    goro: 'いくにいさん（1923）関東大震災',
    summary: '昼どきの大地震と火災で10万人以上が犠牲になりました。9月1日は「防災の日」になっています。',
  },
  {
    id: 'ev-1925', year: 1925, eraId: 'taisho', eraGroup: 'modern', tier: 'basic',
    title: '普通選挙法と治安維持法が制定され、ラジオ放送が始まる', shortTitle: '普通選挙法・治安維持法',
    person: '加藤高明', culture: '大正文化（ラジオ放送）', worldSync: '大衆社会と取り締まり',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いくにご（1925）普通選挙（25歳以上男子）',
    summary: '税金に関係なく満25歳以上の男子に選挙権が与えられましたが、同時に社会主義を取り締まる治安維持法も制定。',
  },

  // ===== 昭和 =====
  {
    id: 'ev-1929', year: 1929, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: 'アメリカ発の株価大暴落から「世界恐慌」が広がる', shortTitle: '世界恐慌',
    person: 'アメリカ・世界各国', culture: '昭和恐慌', worldSync: 'NYウォール街の暗黒の木曜日',
    regionId: 'kanto', placeName: '日本全国に不況波及',
    goro: 'いくにく（1929）も高い世界恐慌',
    summary: '世界中に不況が広がり、アメリカはニューディール政策、日独伊は海外進出へと向かいました。',
  },
  {
    id: 'ev-1931', year: 1931, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '柳条湖事件をきっかけに「満州事変」が始まる', shortTitle: '満州事変',
    person: '関東軍', culture: '昭和戦前', worldSync: '中国東北部（満州）',
    regionId: 'kanto', placeName: '満州（中国東北部）',
    goro: 'いく（19）さい（31）わいなし満州事変',
    summary: '日本軍が線路を爆破して中国軍の仕業とし、翌年「満州国」を建国しました。',
  },
  {
    id: 'ev-1932', year: 1932, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '五・一五事件で犬養毅首相が暗殺され、政党政治が終わる', shortTitle: '五・一五事件',
    person: '犬養毅', culture: '昭和戦前', worldSync: '満州国建国・リットン調査団',
    regionId: 'kanto', placeName: '東京（首相官邸）',
    goro: 'いく（19）みに（32）くい五・一五事件',
    summary: '海軍青年将校らが「話せばわかる」と訴えた犬養首相を射殺し、軍部の力が強まりました。',
  },
  {
    id: 'ev-1933', year: 1933, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '満州国が認められず、日本が国際連盟を脱退する', shortTitle: '国際連盟脱退',
    person: '松岡洋右', culture: '昭和戦前', worldSync: 'ドイツでヒトラー政権誕生',
    regionId: 'kanto', placeName: 'ジュネーブ（国際連盟総会）',
    goro: 'いく（19）さんざん（33）国際連盟脱退',
    summary: 'リットン調査団の報告に反発した日本は国際連盟を脱退し、国際的に孤立していきました。',
  },
  {
    id: 'ev-1936', year: 1936, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '二・二六事件で陸軍青年将校らが大臣らを殺害する', shortTitle: '二・二六事件',
    person: '高橋是清ら', culture: '昭和戦前', worldSync: '軍部独裁の加速',
    regionId: 'kanto', placeName: '東京（永田町周辺）',
    goro: 'いくさむ（1936）二・二六事件',
    summary: '大雪の東京で起こったクーデター未遂事件。以後、政治は完全に軍部が主導するようになりました。',
  },
  {
    id: 'ev-1937', year: 1937, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '盧溝橋事件をきっかけに「日中戦争」が始まる', shortTitle: '日中戦争',
    person: '日本軍・中国軍', culture: '戦時体制', worldSync: '中国：北京郊外',
    regionId: 'kanto', placeName: '盧溝橋（中国・北京郊外）',
    goro: 'いくみな（1937）戦地へ、日中戦争',
    summary: '翌1938年には国家総動員法が制定され、国民生活のすべてが戦争のために統制されました。',
  },
  {
    id: 'ev-1939', year: 1939, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: 'ドイツのポーランド侵攻で第二次世界大戦が始まる', shortTitle: '第二次世界大戦',
    person: 'ヒトラー（ドイツ）', culture: '戦時体制', worldSync: '独ポーランド侵攻・英仏宣戦',
    regionId: 'kanto', placeName: 'ヨーロッパ開戦',
    goro: 'いく（19）さく（39）裂く第二次世界大戦',
    summary: '翌1940年には日独伊三国同盟が結ばれ、日本国内では大政翼賛会がつくられました。',
  },
  {
    id: 'ev-1941', year: 1941, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: 'ハワイ真珠湾攻撃で太平洋戦争が始まる（日ソ中立条約も同年）', shortTitle: '太平洋戦争開始',
    person: '東条英機', culture: '戦時体制', worldSync: 'アメリカ・イギリスと開戦',
    regionId: 'kanto', placeName: 'ハワイ真珠湾・東京',
    goro: 'いく（19）よい（41）と開戦、太平洋戦争',
    summary: '12月8日の真珠湾攻撃でアメリカとの戦争が始まり、アジア・太平洋全域に戦火が広がりました。',
  },
  {
    id: 'ev-1945', year: 1945, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '広島・長崎への原爆投下、ポツダム宣言受諾で終戦／国際連合発足', shortTitle: '終戦（8月15日）・国連発足',
    person: '昭和天皇・連合国', culture: '戦後の始まり', worldSync: '国際連合（UN）発足',
    regionId: 'chugoku', placeName: '広島・長崎・沖縄',
    goro: 'いくよご（1945）戦争が終わる',
    summary: '広島（8/6）・長崎（8/9）の原爆投下を経てポツダム宣言を受諾し、8月15日に終戦しました。',
  },
  {
    id: 'ev-1946', year: 1946, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '日本国憲法が公布される（11月3日・文化の日）', shortTitle: '日本国憲法公布',
    person: '吉田茂・GHQ', culture: '戦後民主化', worldSync: 'GHQによる民主化改革',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いくよむ（1946）べき日本国憲法',
    summary: '国民主権・基本的人権の尊重・平和主義の3原則を掲げ、半年後の1947年5月3日に施行されました。',
  },
  {
    id: 'ev-1950', year: 1950, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '朝鮮戦争が起こり、日本に警察予備隊（のちの自衛隊）が設置', shortTitle: '朝鮮戦争・警察予備隊',
    person: '吉田茂', culture: '特需景気', worldSync: '東西冷戦の激化',
    regionId: 'kyushu', placeName: '朝鮮半島・日本各地',
    goro: 'いく（19）これ（50）朝鮮戦争',
    summary: '朝鮮戦争の物資調達（特需景気）で日本経済が急速に回復し、1954年に自衛隊へ発展しました。',
  },
  {
    id: 'ev-1951', year: 1951, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: 'サンフランシスコ平和条約と日米安全保障条約を結ぶ', shortTitle: 'サンフランシスコ平和条約',
    person: '吉田茂', culture: '独立回復', worldSync: 'ソ連・中国は不参加',
    regionId: 'kanto', placeName: 'サンフランシスコ・東京',
    goro: 'いく（19）こい（51）独立、平和条約',
    summary: 'GHQの占領が終わり日本の独立が回復。同時にアメリカ軍の駐留を認める日米安保条約も結びました。',
  },
  {
    id: 'ev-1955', year: 1955, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '自由民主党が結成され「55年体制」が始まる', shortTitle: '55年体制の始まり',
    person: '鳩山一郎', culture: '高度経済成長の始まり', worldSync: '東西冷戦',
    regionId: 'kanto', placeName: '東京（東京都）',
    goro: 'いく（19）ここ（55）から55年体制',
    summary: '自民党と社会党が対立し自民党の政権が1993年まで続く「55年体制」が始まりました。',
  },
  {
    id: 'ev-1956', year: 1956, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '日ソ共同宣言に調印し、日本の国際連合加盟が実現する', shortTitle: '日ソ共同宣言・国連加盟',
    person: '鳩山一郎', culture: '戦後復興', worldSync: '国際社会への本格復帰',
    regionId: 'hokkaido', placeName: '北方領土問題・NY国連本部',
    goro: 'いくころ（1956）国連加盟',
    summary: 'ソ連との国交を回復したことでソ連の拒否権がなくなり、80番目の国連加盟国となりました。',
  },
  {
    id: 'ev-1964', year: 1964, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '東海道新幹線が開通し、東京オリンピックが開催される', shortTitle: '東海道新幹線・東京五輪',
    person: '池田勇人', culture: '高度経済成長', worldSync: 'アジア初のオリンピック',
    regionId: 'kanto', placeName: '東京〜新大阪',
    goro: 'ひとくろう（1964）東京五輪',
    summary: '戦後のめざましい復興と高度経済成長を世界に示す象徴的な出来事となりました。',
  },
  {
    id: 'ev-1965', year: 1965, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '韓国との国交を正常化する「日韓基本条約」を結ぶ', shortTitle: '日韓基本条約',
    person: '佐藤栄作', culture: '高度経済成長', worldSync: 'アメリカがベトナム戦争北爆開始',
    regionId: 'kyushu', placeName: '東京・ソウル',
    goro: 'いく（19）むこ（65）う岸と日韓基本条約',
    summary: '韓国との国交が回復し、経済協力が進みました。',
  },
  {
    id: 'ev-1967', year: 1967, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '四大公害病などの深刻化を受け「公害対策基本法」が成立', shortTitle: '公害対策基本法',
    person: '佐藤栄作', culture: '高度経済成長のひずみ', worldSync: '環境保護の動き',
    regionId: 'chubu', placeName: '四日市・富山・新潟・水俣',
    goro: 'いく（19）むな（67）しい公害対策基本法',
    summary: '高度経済成長の裏で広がった公害を防ぐため制定され、1971年には環境庁も設置されました。',
  },
  {
    id: 'ev-1972', year: 1972, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '沖縄が日本に返還される／田中角栄首相が日中共同声明を発表', shortTitle: '沖縄返還・日中共同声明',
    person: '佐藤栄作・田中角栄', culture: '昭和後期', worldSync: '米中接近・日中国交正常化',
    regionId: 'kyushu', placeName: '沖縄県・北京',
    goro: 'いくなに（1972）年ぶり、沖縄復帰と日中回復',
    summary: '戦後27年間アメリカ統治下にあった沖縄が復帰し、同年秋には中国との国交も回復しました。',
  },
  {
    id: 'ev-1973', year: 1973, eraId: 'showa', eraGroup: 'modern', tier: 'basic',
    title: '第四次中東戦争により第一次石油危機（オイルショック）が起こる', shortTitle: '第一次石油危機',
    person: '田中角栄', culture: '高度経済成長の終わり', worldSync: '第四次中東戦争・原油高騰',
    regionId: 'kanto', placeName: '日本全国（物価高騰）',
    goro: 'いく（19）なみ（73）だの石油危機',
    summary: '原油価格が急上昇してトイレットペーパー買いだめ騒動などが起き、高度経済成長が終わりました。',
  },
  {
    id: 'ev-1978', year: 1978, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '福田赳夫内閣のとき、中国と日中平和友好条約を結ぶ', shortTitle: '日中平和友好条約',
    person: '福田赳夫', culture: '昭和後期', worldSync: '日中関係の強化',
    regionId: 'kanto', placeName: '北京・東京',
    goro: 'いく（19）なや（78）み解く日中平和友好条約',
    summary: '1972年の日中共同声明に続き、日中両国の平和と友好関係を条約として定めました。',
  },
  {
    id: 'ev-1985', year: 1985, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '採用や昇進で男女平等を定める「男女雇用機会均等法」が制定', shortTitle: '男女雇用機会均等法',
    person: '中曽根康弘内閣', culture: '昭和後期', worldSync: '女性の社会進出拡大',
    regionId: 'kanto', placeName: '東京・全国',
    goro: 'いく（19）はこ（85）ぶ男女雇用機会均等法',
    summary: '職場の男女差別をなくすための法律で、翌1986年に施行されました。',
  },
  {
    id: 'ev-1988', year: 1988, eraId: 'showa', eraGroup: 'modern', tier: 'advanced',
    title: '青函トンネルと瀬戸大橋が開通し、本州・北海道・四国がつながる', shortTitle: '青函トンネル・瀬戸大橋開通',
    person: '昭和の大型インフラ', culture: 'バブル期', worldSync: 'ソウルオリンピック',
    regionId: 'shikoku', placeName: '青森〜函館・岡山〜香川',
    goro: 'いく（19）はや（88）いぞ青函・瀬戸大橋',
    summary: '日本の4つの大きな島が鉄道・道路で結ばれ、交通網が大きく発展しました。',
  },

  // ===== 平成・令和 =====
  {
    id: 'ev-1989', year: 1989, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '平成元年・消費税3％導入／ベルリンの壁崩壊・マルタ会談で冷戦終結', shortTitle: '平成元年・消費税・冷戦終結',
    person: '竹下登・ブッシュ・ゴルバチョフ', culture: '平成の始まり', worldSync: 'ベルリンの壁崩壊・冷戦終結',
    regionId: 'kanto', placeName: '東京・ベルリン',
    goro: 'いく（19）はく（89）手、冷戦終結と平成',
    summary: '日本では平成が始まり消費税3％が導入。世界では東西冷戦がついに終わりを迎えました。',
  },
  {
    id: 'ev-1991', year: 1991, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '多国籍軍による湾岸戦争／ソ連が解体しロシア連邦が成立', shortTitle: '湾岸戦争・ソ連解体',
    person: 'ゴルバチョフ', culture: 'バブル崩壊', worldSync: 'ソ連解体・ロシア誕生',
    regionId: 'kanto', placeName: '中東・旧ソ連',
    goro: 'いく（19）くい（91）残す湾岸戦争・ソ連解体',
    summary: 'イラクのクウェート侵攻に対し多国籍軍が空爆。同年12月にソ連が解体しました。',
  },
  {
    id: 'ev-1993', year: 1993, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '細川護熙内閣が成立し55年体制が崩壊／ヨーロッパ連合(EU)発足', shortTitle: '55年体制崩壊・EU発足',
    person: '細川護熙', culture: '環境基本法成立', worldSync: 'EU（ヨーロッパ連合）発足',
    regionId: 'kanto', placeName: '東京・ヨーロッパ',
    goro: 'いく（19）くみ（93）直す55年体制',
    summary: '38年間続いた自民党単独政権が終わり、非自民連立の細川内閣が誕生しました。',
  },
  {
    id: 'ev-1995', year: 1995, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '阪神・淡路大震災（1月17日）が起こる', shortTitle: '阪神・淡路大震災',
    person: 'ボランティア元年', culture: '平成', worldSync: 'WTO発足',
    regionId: 'kinki', placeName: '神戸市など（兵庫県）',
    goro: 'いく（19）くご（95）う阪神・淡路大震災',
    summary: '都市直下型の大地震で大きな被害が出ましたが、全国から多くのボランティアが集まりました。',
  },
  {
    id: 'ev-1997', year: 1997, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '温暖化対策の「京都議定書」採択／消費税が5％になる', shortTitle: '京都議定書採択',
    person: '橋本龍太郎内閣', culture: '環境意識の高まり', worldSync: 'COP3（気候変動会議）',
    regionId: 'kinki', placeName: '京都市（京都府）',
    goro: 'いく（19）くな（97）温暖化、京都議定書',
    summary: '京都で開かれた国際会議で、世界で初めて温室効果ガスの削減目標が定められました。',
  },
  {
    id: 'ev-2001', year: 2001, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '21世紀スタート・1府12省庁再編／アメリカ同時多発テロ事件', shortTitle: 'アメリカ同時多発テロ(9.11)',
    person: 'ブッシュ（米大統領）', culture: '21世紀', worldSync: '9.11テロ・イラク戦争(2003)へ',
    regionId: 'kanto', placeName: '東京・ニューヨーク',
    goro: 'にせん（20）いち（01）21世紀と9.11',
    summary: '日本では省庁再編がスタート。9月11日にアメリカで同時多発テロ事件が起きました。',
  },
  {
    id: 'ev-2011', year: 2011, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '東日本大震災（3月11日）と福島第一原発事故が起こる', shortTitle: '東日本大震災（3.11）',
    person: '東北の被災地・全国', culture: '防災・再生可能エネルギー', worldSync: '世界中からの支援',
    regionId: 'tohoku', placeName: '岩手・宮城・福島（東北）',
    goro: 'にせん（20）いい（11）防災誓う東日本大震災',
    summary: '東北地方太平洋沖の大地震と巨大津波で甚大な被害が発生。防災とエネルギーの見直しが進みました。',
  },
  {
    id: 'ev-2015', year: 2015, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'advanced',
    title: '公職選挙法が改正され、選挙権年齢が「満18歳以上」に引き下げ', shortTitle: '選挙権が満18歳以上に',
    person: '安倍晋三内閣', culture: '主権者教育', worldSync: '国連でSDGs採択',
    regionId: 'kanto', placeName: '東京・全国',
    goro: 'にせん（20）いこ（15）う選挙へ18歳',
    summary: '約70年ぶりに選挙権年齢が20歳から18歳へ引き下げられ、同じ年に国連でSDGsも採択されました。',
  },
  {
    id: 'ev-2019', year: 2019, eraId: 'heisei_reiwa', eraGroup: 'modern', tier: 'basic',
    title: '令和元年（5月1日〜）／消費税10％（軽減税率導入）', shortTitle: '令和元年・消費税10％',
    person: '安倍晋三内閣', culture: '令和の始まり', worldSync: '大阪でG20サミット初開催',
    regionId: 'kinki', placeName: '東京・大阪',
    goro: 'にせん（20）いく（19）ぞ令和元年',
    summary: '5月1日に新元号「令和」がスタート。10月には消費税が10％になり、食品等の軽減税率も始まりました。',
  },
];

// ============================================================
// 案E：歴史ニュース・ウソ発見ツッコミ（厳選30問）
// ============================================================
export const HISTORY_FAKE_NEWS: HistoryFakeNewsItem[] = [
  {
    id: 'fn-01', eventId: 'ev-0239', tier: 'basic', isTrue: true,
    parts: [
      { text: '弥生時代', isWrong: false }, { text: 'に、邪馬台国の女王・' },
      { text: '卑弥呼', isWrong: false }, { text: 'が中国の魏に使いを送り' },
      { text: '親魏倭王', isWrong: false }, { text: 'の称号を授かった。' },
    ],
    explanation: 'ぜんぶ本当！239年、卑弥呼は魏から親魏倭王の称号と銅鏡を授かりました。',
  },
  {
    id: 'fn-02', eventId: 'ev-0604', tier: 'basic', isTrue: false,
    parts: [
      { text: '奈良時代', isWrong: true }, { text: 'に、' },
      { text: '聖徳太子', isWrong: false }, { text: 'が役人の心得である' },
      { text: '十七条の憲法', isWrong: false }, { text: 'を定めた。' },
    ],
    explanation: 'ウソは「奈良時代」！聖徳太子が活躍したのは飛鳥時代（604年）だよ。',
  },
  {
    id: 'fn-03', eventId: 'ev-0645', tier: 'basic', isTrue: false,
    parts: [
      { text: '飛鳥時代', isWrong: false }, { text: 'に、' },
      { text: '聖武天皇', isWrong: true }, { text: 'と中臣鎌足が蘇我氏を倒し、' },
      { text: '大化の改新', isWrong: false }, { text: 'を始めた。' },
    ],
    explanation: 'ウソは「聖武天皇」！蘇我氏を倒したのは中大兄皇子（後の天智天皇）だよ。',
  },
  {
    id: 'fn-04', eventId: 'ev-0710', tier: 'basic', isTrue: true,
    parts: [
      { text: '奈良時代', isWrong: false }, { text: 'のはじまりに、' },
      { text: '元明天皇', isWrong: false }, { text: 'が唐の都・長安にならった' },
      { text: '平城京', isWrong: false }, { text: 'に都を移した。' },
    ],
    explanation: 'ぜんぶ本当！710年「なんと大きな平城京」から奈良時代が始まるよ。',
  },
  {
    id: 'fn-05', eventId: 'ev-0743', tier: 'basic', isTrue: false,
    parts: [
      { text: '平安時代', isWrong: true }, { text: 'に、開墾した土地の永久私有を認める' },
      { text: '墾田永年私財法', isWrong: false }, { text: 'が' },
      { text: '聖武天皇', isWrong: false }, { text: 'のもとで出された。' },
    ],
    explanation: 'ウソは「平安時代」！墾田永年私財法（743年）は奈良時代だよ。',
  },
  {
    id: 'fn-06', eventId: 'ev-0794', tier: 'basic', isTrue: false,
    parts: [
      { text: '平安時代', isWrong: false }, { text: 'に、' },
      { text: '天武天皇', isWrong: true }, { text: 'が京都の' },
      { text: '平安京', isWrong: false }, { text: 'に都を移した。' },
    ],
    explanation: 'ウソは「天武天皇」！平安京（794年）へ都を移したのは桓武天皇だよ。',
  },
  {
    id: 'fn-07', eventId: 'ev-0894', tier: 'basic', isTrue: true,
    parts: [
      { text: '平安時代', isWrong: false }, { text: 'に、' },
      { text: '菅原道真', isWrong: false }, { text: 'の提案によって' },
      { text: '遣唐使', isWrong: false }, { text: 'が停止された。' },
    ],
    explanation: 'ぜんぶ本当！894年「白紙にもどす遣唐使」の後、日本独自の国風文化が栄えたよ。',
  },
  {
    id: 'fn-08', eventId: 'ev-1016', tier: 'basic', isTrue: false,
    parts: [
      { text: '鎌倉時代', isWrong: true }, { text: 'に、' },
      { text: '藤原道長', isWrong: false }, { text: 'が摂政となって' },
      { text: '摂関政治', isWrong: false }, { text: 'の全盛期を築いた。' },
    ],
    explanation: 'ウソは「鎌倉時代」！藤原道長（1016年）は貴族が栄えた平安時代だよ。',
  },
  {
    id: 'fn-09', eventId: 'ev-1167', tier: 'basic', isTrue: false,
    parts: [
      { text: '平安時代', isWrong: false }, { text: 'の終わりに、' },
      { text: '源頼朝', isWrong: true }, { text: 'が武士として初めて' },
      { text: '太政大臣', isWrong: false }, { text: 'になった。' },
    ],
    explanation: 'ウソは「源頼朝」！武士初の太政大臣（1167年）は日宋貿易を進めた平清盛だよ。',
  },
  {
    id: 'fn-10', eventId: 'ev-1221', tier: 'basic', isTrue: false,
    parts: [
      { text: '室町時代', isWrong: true }, { text: 'に、' },
      { text: '後鳥羽上皇', isWrong: false }, { text: 'が幕府に反乱を起こした' },
      { text: '承久の乱', isWrong: false }, { text: 'で幕府が圧勝した。' },
    ],
    explanation: 'ウソは「室町時代」！承久の乱（1221年）は北条政子らが活躍した鎌倉時代だよ。',
  },
  {
    id: 'fn-11', eventId: 'ev-1232', tier: 'basic', isTrue: true,
    parts: [
      { text: '鎌倉時代', isWrong: false }, { text: 'に、3代執権の' },
      { text: '北条泰時', isWrong: false }, { text: 'が日本初の武家法である' },
      { text: '御成敗式目', isWrong: false }, { text: 'を定めた。' },
    ],
    explanation: 'ぜんぶ本当！1232年、武士の裁判の基準として51か条の御成敗式目が作られたよ。',
  },
  {
    id: 'fn-12', eventId: 'ev-1274', tier: 'basic', isTrue: false,
    parts: [
      { text: '鎌倉時代', isWrong: false }, { text: 'に、' },
      { text: '足利義満', isWrong: true }, { text: 'のとき元の大軍が九州へ攻めてきた（' },
      { text: '文永の役', isWrong: false }, { text: '）。' },
    ],
    explanation: 'ウソは「足利義満」！元寇（1274年・1281年）で戦ったのは鎌倉幕府の執権・北条時宗だよ。',
  },
  {
    id: 'fn-13', eventId: 'ev-1404', tier: 'basic', isTrue: false,
    parts: [
      { text: '鎌倉時代', isWrong: true }, { text: 'に、' },
      { text: '足利義満', isWrong: false }, { text: 'が明との' },
      { text: '勘合貿易', isWrong: false }, { text: 'を始めた。' },
    ],
    explanation: 'ウソは「鎌倉時代」！足利義満（1404年）は金閣を建てた室町時代の3代将軍だよ。',
  },
  {
    id: 'fn-14', eventId: 'ev-1467', tier: 'basic', isTrue: true,
    parts: [
      { text: '室町時代', isWrong: false }, { text: 'に、' },
      { text: '細川勝元と山名宗全', isWrong: false }, { text: 'らが京都で争った' },
      { text: '応仁の乱', isWrong: false }, { text: 'から戦国時代が始まった。' },
    ],
    explanation: 'ぜんぶ本当！1467年「人の世むなし応仁の乱」は11年間も続いたよ。',
  },
  {
    id: 'fn-15', eventId: 'ev-1549', tier: 'basic', isTrue: false,
    parts: [
      { text: '江戸時代', isWrong: true }, { text: 'に、スペイン人宣教師' },
      { text: 'フランシスコ＝ザビエル', isWrong: false }, { text: 'が鹿児島に来て' },
      { text: 'キリスト教', isWrong: false }, { text: 'を伝えた。' },
    ],
    explanation: 'ウソは「江戸時代」！ザビエル来日（1549年）は室町時代後半（戦国時代）だよ。',
  },
  {
    id: 'fn-16', eventId: 'ev-1575', tier: 'basic', isTrue: false,
    parts: [
      { text: '鎌倉時代', isWrong: true }, { text: 'に、' },
      { text: '織田信長', isWrong: false }, { text: 'が' },
      { text: '長篠の戦い', isWrong: false }, { text: 'で武田勝頼の騎馬隊を破った。' },
    ],
    explanation: 'ウソは「鎌倉時代」！長篠の戦い（1575年）は安土桃山時代だよ。',
  },
  {
    id: 'fn-17', eventId: 'ev-1588', tier: 'basic', isTrue: false,
    parts: [
      { text: '安土桃山時代', isWrong: false }, { text: 'に、' },
      { text: '徳川家康', isWrong: true }, { text: 'が農民から武器を取り上げる' },
      { text: '刀狩令', isWrong: false }, { text: 'を出した。' },
    ],
    explanation: 'ウソは「徳川家康」！刀狩令（1588年）と太閤検地を行ったのは豊臣秀吉だよ。',
  },
  {
    id: 'fn-18', eventId: 'ev-1635', tier: 'basic', isTrue: true,
    parts: [
      { text: '江戸時代', isWrong: false }, { text: 'に、3代将軍の' },
      { text: '徳川家光', isWrong: false }, { text: 'が' },
      { text: '参勤交代', isWrong: false }, { text: 'を制度化した。' },
    ],
    explanation: 'ぜんぶ本当！1635年、徳川家光が大名の力を弱めるため参勤交代を義務づけたよ。',
  },
  {
    id: 'fn-19', eventId: 'ev-1716', tier: 'basic', isTrue: false,
    parts: [
      { text: '江戸時代', isWrong: false }, { text: 'に、' },
      { text: '松平定信', isWrong: true }, { text: 'が目安箱を置き、' },
      { text: '享保の改革', isWrong: false }, { text: 'を進めた。' },
    ],
    explanation: 'ウソは「松平定信」！享保の改革（1716年）は8代将軍・徳川吉宗。松平定信は寛政の改革（1787年）だよ。',
  },
  {
    id: 'fn-20', eventId: 'ev-1774', tier: 'basic', isTrue: true,
    parts: [
      { text: '江戸時代', isWrong: false }, { text: 'に、' },
      { text: '杉田玄白', isWrong: false }, { text: 'らがオランダ語の医学書を訳した' },
      { text: '『解体新書』', isWrong: false }, { text: 'を出版した。' },
    ],
    explanation: 'ぜんぶ本当！1774年『解体新書』の出版で蘭学が大きく発展したよ。',
  },
  {
    id: 'fn-21', eventId: 'ev-1858', tier: 'basic', isTrue: false,
    parts: [
      { text: '明治時代', isWrong: true }, { text: 'に、大老の' },
      { text: '井伊直弼', isWrong: false }, { text: 'がハリスと' },
      { text: '日米修好通商条約', isWrong: false }, { text: 'を結んだ。' },
    ],
    explanation: 'ウソは「明治時代」！日米修好通商条約（1858年）は江戸時代の終わり（幕末）だよ。',
  },
  {
    id: 'fn-22', eventId: 'ev-1866', tier: 'basic', isTrue: false,
    parts: [
      { text: '江戸時代', isWrong: false }, { text: 'の終わりに、' },
      { text: '大久保利通', isWrong: true }, { text: 'の仲立ちで薩摩藩と長州藩の' },
      { text: '薩長同盟', isWrong: false }, { text: 'が結ばれた。' },
    ],
    explanation: 'ウソは「大久保利通」！薩長同盟（1866年）を仲立ちしたのは坂本龍馬だよ。',
  },
  {
    id: 'fn-23', eventId: 'ev-1881', tier: 'basic', isTrue: false,
    parts: [
      { text: '明治時代', isWrong: false }, { text: 'に、' },
      { text: '伊藤博文', isWrong: true }, { text: 'が' },
      { text: '自由党', isWrong: false }, { text: 'を結成した。' },
    ],
    explanation: 'ウソは「伊藤博文」！自由党（1881年）を結成したのは板垣退助。伊藤博文は初代内閣総理大臣（1885年）だよ。',
  },
  {
    id: 'fn-24', eventId: 'ev-1894', tier: 'basic', isTrue: false,
    parts: [
      { text: '明治時代', isWrong: false }, { text: 'に、' },
      { text: '小村寿太郎', isWrong: true }, { text: 'がイギリスとの間で' },
      { text: '領事裁判権の撤廃', isWrong: false }, { text: 'に成功した。' },
    ],
    explanation: 'ウソは「小村寿太郎」！1894年に領事裁判権を撤廃したのは陸奥宗光。小村寿太郎は1911年の関税自主権回復だよ。',
  },
  {
    id: 'fn-25', eventId: 'ev-1918', tier: 'basic', isTrue: true,
    parts: [
      { text: '大正時代', isWrong: false }, { text: 'に、米騒動のあと' },
      { text: '原敬', isWrong: false }, { text: 'が日本初の本格的な' },
      { text: '政党内閣', isWrong: false }, { text: 'をつくった。' },
    ],
    explanation: 'ぜんぶ本当！1918年、平民宰相と呼ばれた原敬の本格的政党内閣が誕生したよ。',
  },
  {
    id: 'fn-26', eventId: 'ev-1925', tier: 'basic', isTrue: false,
    parts: [
      { text: '昭和時代', isWrong: true }, { text: 'に、' },
      { text: '加藤高明', isWrong: false }, { text: '内閣のもとで' },
      { text: '普通選挙法と治安維持法', isWrong: false }, { text: 'が制定された。' },
    ],
    explanation: 'ウソは「昭和時代」！1925年はまだ大正時代（昭和元年は1926年末から）だよ。',
  },
  {
    id: 'fn-27', eventId: 'ev-1932', tier: 'advanced', isTrue: false,
    parts: [
      { text: '昭和時代', isWrong: false }, { text: 'に、' },
      { text: '吉田茂', isWrong: true }, { text: '首相が海軍青年将校らに暗殺された（' },
      { text: '五・一五事件', isWrong: false }, { text: '）。' },
    ],
    explanation: 'ウソは「吉田茂」！五・一五事件（1932年）で暗殺されたのは犬養毅首相だよ。',
  },
  {
    id: 'fn-28', eventId: 'ev-1951', tier: 'basic', isTrue: true,
    parts: [
      { text: '昭和時代', isWrong: false }, { text: 'に、' },
      { text: '吉田茂', isWrong: false }, { text: '首相が' },
      { text: 'サンフランシスコ平和条約', isWrong: false }, { text: 'に調印して日本の独立を回復した。' },
    ],
    explanation: 'ぜんぶ本当！1951年、同時に日米安全保障条約も結ばれたよ。',
  },
  {
    id: 'fn-29', eventId: 'ev-1972', tier: 'basic', isTrue: false,
    parts: [
      { text: '平成時代', isWrong: true }, { text: 'に、' },
      { text: '田中角栄', isWrong: false }, { text: '首相が中国を訪れて' },
      { text: '日中共同声明', isWrong: false }, { text: 'を発表した。' },
    ],
    explanation: 'ウソは「平成時代」！日中共同声明と沖縄返還は1972年（昭和時代）だよ。',
  },
  {
    id: 'fn-30', eventId: 'ev-1997', tier: 'advanced', isTrue: true,
    parts: [
      { text: '平成時代', isWrong: false }, { text: 'に、京都で開かれたCOP3で温暖化対策の' },
      { text: '京都議定書', isWrong: false }, { text: 'が採択され、' },
      { text: '温室効果ガス', isWrong: false }, { text: 'の削減目標が定められた。' },
    ],
    explanation: 'ぜんぶ本当！1997年に京都議定書が採択されたよ。',
  },
];

// ============================================================
// 案F：なぜ起きた？きっかけ推理（厳選30問）
// ============================================================
export const HISTORY_CAUSES: HistoryCauseItem[] = [
  {
    id: 'cs-01', eventId: 'ev-0645', tier: 'basic',
    question: 'なぜ「大化の改新（645年）」が始まったの？',
    choices: [
      '豪族の蘇我氏が天皇をしのぐ力をもち、それを倒して天皇中心の国をつくろうとしたから',
      '元の軍隊が九州に攻めてきて、武士をまとめる必要があったから',
      'アメリカのペリーが黒船で開国を求めてきたから',
    ],
    correctIndex: 0,
    chainSummary: '蘇我氏の横暴 → 645 乙巳の変・大化の改新 → 701 大宝律令',
    explanation: '中大兄皇子と中臣鎌足が蘇我氏を倒し、公地公民による天皇中心の国づくりへ進んだよ。',
  },
  {
    id: 'cs-02', eventId: 'ev-0663', tier: 'basic',
    question: '「白村江の戦い（663年）」に大敗したあと、日本は何をしたの？',
    choices: [
      '唐や新羅の攻撃に備えて、九州に防人（さきもり）や水城を置いた',
      'ポルトガル船の来航を禁止して鎖国を完成させた',
      '京都の平安京に都を移して仏教勢力を遠ざけた',
    ],
    correctIndex: 0,
    chainSummary: '663 白村江の戦いで大敗 → 九州に水城・防人を設置',
    explanation: '外国からの侵攻を恐れた天智天皇が、大宰府の守りを固めるため水城と防人を置いたよ。',
  },
  {
    id: 'cs-03', eventId: 'ev-0743', tier: 'basic',
    question: 'なぜ「墾田永年私財法（743年）」が作られたの？',
    choices: [
      '3代限定（三世一身の法）だと農民が田んぼを開墾するやる気を出さなかったから',
      '武士たちが土地をめぐって全国で戦いを始めたから',
      '外国から安いお米が大量に輸入されて困ったから',
    ],
    correctIndex: 0,
    chainSummary: '723 三世一身の法（不発） → 743 墾田永年私財法 → 荘園の広がり',
    explanation: '「ずっと自分のもの」にすることで開墾を進めましたが、貴族や寺の荘園が増える結果になったよ。',
  },
  {
    id: 'cs-04', eventId: 'ev-0752', tier: 'basic',
    question: 'なぜ聖武天皇は全国に国分寺を建て、東大寺の大仏（752年）を造ったの？',
    choices: [
      '伝染病やききん、反乱などの不安を、仏教の力でしずめようとしたから',
      '外国からの観光客をたくさん呼んで貿易で儲けるため',
      '武士の勢力を抑えて幕府を倒すための資金を集めるため',
    ],
    correctIndex: 0,
    chainSummary: '伝染病・ききん → 741 国分寺建立の詔 → 752 東大寺の大仏完成',
    explanation: '仏教の力で国を守る「鎮護国家」の考えから、行基の協力を得て大仏を造ったよ。',
  },
  {
    id: 'cs-05', eventId: 'ev-0794', tier: 'basic',
    question: 'なぜ桓武天皇は平城京から京都の「平安京（794年）」へ都を移したの？',
    choices: [
      '奈良の大きな寺（仏教勢力）が政治に口出しするのを断ち切るため',
      '東北の蝦夷から逃げるため、なるべく西へ移動したかったから',
      '九州の博多に近づけて南宋との貿易を盛んにするため',
    ],
    correctIndex: 0,
    chainSummary: '奈良の仏教勢力の政治介入 → 794 平安京遷都',
    explanation: '政治を新しく立て直すため、奈良の寺から離れた京都へ都を移したよ。',
  },
  {
    id: 'cs-06', eventId: 'ev-0894', tier: 'basic',
    question: '「遣唐使の停止（894年）」によって、日本の文化はどう変わったの？',
    choices: [
      '唐の影響が弱まり、かな文字や寝殿造など日本独自の「国風文化」が栄えた',
      'ヨーロッパから鉄砲やキリスト教が伝わる「南蛮文化」が始まった',
      'オランダ語の医学書を訳す「蘭学」が一気に広まった',
    ],
    correctIndex: 0,
    chainSummary: '唐の衰退 → 894 遣唐使の停止 → 国風文化（かな文字・源氏物語）',
    explanation: '唐との行き来が止まったことで、日本の風土に合ったかな文字や和歌が発展したよ。',
  },
  {
    id: 'cs-07', eventId: 'ev-1086', tier: 'basic',
    question: 'なぜ白河上皇は「院政（1086年）」を始めたの？',
    choices: [
      '摂関政治で強くなりすぎた藤原氏の力を抑え、天皇家が実権を取り戻すため',
      '鎌倉幕府の源頼朝を倒して武士の政治を終わらせるため',
      '明との勘合貿易の利益を独り占めするため',
    ],
    correctIndex: 0,
    chainSummary: '藤原氏の摂関政治 → 1086 白河上皇の院政 → 武士（平氏・源氏）の登用',
    explanation: '天皇を退いた上皇が政治を主導し、護衛として武士を重用したことで武士の力も伸びたよ。',
  },
  {
    id: 'cs-08', eventId: 'ev-1221', tier: 'basic',
    question: '「承久の乱（1221年）」で圧勝した鎌倉幕府が、京都に置いた役所は何のため？',
    choices: [
      '朝廷や西国の武士を監視するため（六波羅探題）',
      '外国からの船と貿易を行うため（長崎奉行）',
      '東北の蝦夷を討伐するための拠点にするため（胆沢城）',
    ],
    correctIndex: 0,
    chainSummary: '1221 承久の乱（幕府圧勝） → 京都に六波羅探題を設置',
    explanation: '朝廷の力が大きく落ち、幕府の支配が西日本にも完全に広がったよ。',
  },
  {
    id: 'cs-09', eventId: 'ev-1297', tier: 'basic',
    question: 'なぜ鎌倉幕府は「永仁の徳政令（1297年）」を出したの？',
    choices: [
      '元寇で戦ったのに恩賞がもらえず、借金で苦しむ御家人を救うため',
      '戦国大名どうしの戦いを止めさせて全国統一を進めるため',
      'ペリー来航に備えて大砲を作るお金を集めるため',
    ],
    correctIndex: 0,
    chainSummary: '1274・1281 元寇（恩賞不足） → 御家人困窮 → 1297 永仁の徳政令 → 幕府衰退',
    explanation: '御家人の借金を帳消しにしましたが経済が混乱し、幕府への信頼はかえって落ちたよ。',
  },
  {
    id: 'cs-10', eventId: 'ev-1404', tier: 'basic',
    question: 'なぜ足利義満の「勘合貿易（1404年）」では「勘合（合い札）」を使ったの？',
    choices: [
      '正式な貿易船と、海賊（倭寇）を見分けるため',
      'キリスト教の宣教師が日本に入り込むのを防ぐため',
      '大名たちが江戸へ参勤交代する時の通行証にするため',
    ],
    correctIndex: 0,
    chainSummary: '倭寇（海賊）の活動 → 1404 勘合貿易（明との正式貿易）',
    explanation: '明の皇帝から渡された合い札（勘合）を照合することで、正式な貿易船だと証明したよ。',
  },
  {
    id: 'cs-11', eventId: 'ev-1467', tier: 'basic',
    question: '「応仁の乱（1467年）」が11年も続いたことで、日本はどう変わったの？',
    choices: [
      '幕府の力が衰え、実力で上の者を倒す「下克上」の戦国時代が始まった',
      '天皇中心の「建武の新政」がスタートした',
      '江戸幕府が開かれて260年の平和が始まった',
    ],
    correctIndex: 0,
    chainSummary: '将軍の跡継ぎ争い → 1467 応仁の乱 → 戦国時代（下克上）',
    explanation: '京都が焼け野原になり、各地で戦国大名が実力で領地を奪い合う時代になったよ。',
  },
  {
    id: 'cs-12', eventId: 'ev-1588', tier: 'basic',
    question: 'なぜ豊臣秀吉は「刀狩令（1588年）」を出したの？',
    choices: [
      '農民の一揆を防ぎ、農業に専念させて武士と農民の身分を分けるため',
      '鉄砲を作る鉄が足りなくなったので刀を溶かして鉄砲にするため',
      'ヨーロッパへ日本の刀を輸出して儲けるため',
    ],
    correctIndex: 0,
    chainSummary: '1582 太閤検地 ＋ 1588 刀狩令 → 兵農分離の完成',
    explanation: '武器を没収して一揆を封じ、武士と農民の区別（兵農分離）をはっきりさせたよ。',
  },
  {
    id: 'cs-13', eventId: 'ev-1635', tier: 'basic',
    question: 'なぜ徳川家光は「参勤交代（1635年）」を大名に義務づけたの？',
    choices: [
      '往復の旅費でお金を使わせ、幕府に反乱する力を弱めるため',
      '全国の街道を観光地にして外国人に紹介するため',
      '大名たちに農業を手伝わせてお米の収穫量を増やすため',
    ],
    correctIndex: 0,
    chainSummary: '1615 武家諸法度 → 1635 参勤交代制度化 → 幕府の安定＆街道・宿場町の発展',
    explanation: '大名の財政を圧迫する狙いでしたが、結果的に五街道や宿場町も大きく発展したよ。',
  },
  {
    id: 'cs-14', eventId: 'ev-1639', tier: 'basic',
    question: '江戸幕府が「鎖国（1639年）」を完成させた一番大きな理由は？',
    choices: [
      'キリスト教の広がりと、キリスト教を通じた外国の侵略を恐れたから',
      '日本の船が小さすぎて外海に出られなかったから',
      'オランダとの戦争に負けて貿易を禁止されたから',
    ],
    correctIndex: 0,
    chainSummary: '1637 島原・天草一揆 → 1639 ポルトガル船来航禁止（鎖国完成）',
    explanation: '島原・天草一揆でキリスト教徒の団結力を恐れた幕府は、ポルトガル船を禁止して鎖国を完成させたよ。',
  },
  {
    id: 'cs-15', eventId: 'ev-1837', tier: 'basic',
    question: 'なぜ元役人の大塩平八郎が「大塩平八郎の乱（1837年）」を起こしたの？',
    choices: [
      '天保の大飢饉で飢える人々を助けず、米を買い占める役人や商人に怒ったから',
      'ペリーの黒船が大阪湾に侵入してきたのを追い払うため',
      '天皇の政治を取り戻すために薩摩藩と手を組んだから',
    ],
    correctIndex: 0,
    chainSummary: '天保のききん → 1837 大塩平八郎の乱 → 1841 天保の改革',
    explanation: '幕府の元役人が反乱を起こしたことで、江戸幕府の支配力の弱まりが全国に知れ渡ったよ。',
  },
  {
    id: 'cs-16', eventId: 'ev-1853', tier: 'basic',
    question: 'なぜアメリカはペリー（1853年）を日本へ派遣して開国を求めたの？',
    choices: [
      '太平洋での捕鯨船や中国貿易の船のために、水や石炭を補給する港が必要だったから',
      '日本の忍者やサムライをアメリカ軍にスカウトするため',
      '日本のお米を大量にアメリカへ輸入するため',
    ],
    correctIndex: 0,
    chainSummary: '1853 ペリー来航 → 1854 日米和親条約（開国） → 1858 日米修好通商条約',
    explanation: '蒸気船の燃料（石炭）や水の補給基地として日本の港（下田・函館）を開かせたよ。',
  },
  {
    id: 'cs-17', eventId: 'ev-1860', tier: 'basic',
    question: 'なぜ大老・井伊直弼は「桜田門外の変（1860年）」で暗殺されたの？',
    choices: [
      '天皇の許可なく不平等条約を結び、反対派を安政の大獄で厳しく処罰したから',
      '薩摩藩と長州藩の薩長同盟を勝手に結んだから',
      '大政奉還を行って江戸幕府を終わらせたから',
    ],
    correctIndex: 0,
    chainSummary: '1858 修好通商条約・安政の大獄 → 1860 桜田門外の変',
    explanation: '強引な政治に反発した水戸藩などの浪士が井伊直弼を襲い、幕府の力は一気に衰えたよ。',
  },
  {
    id: 'cs-18', eventId: 'ev-1863', tier: 'basic',
    question: 'なぜ「薩英戦争（1863年）」が起きたの？',
    choices: [
      '生麦事件（イギリス人殺傷）の仕返しで、イギリス艦隊が鹿児島を砲撃したから',
      'ペリーが黒船で浦賀に来て開国を迫ったから',
      '桜田門外の変で井伊直弼が暗殺されたから',
    ],
    correctIndex: 0,
    chainSummary: '1862 生麦事件 → 1863 薩英戦争 → 薩摩藩がイギリスと接近',
    explanation: '生麦事件の報復で起きた薩英戦争を通じ、薩摩藩は西洋の近代兵器の強さを実感したよ。',
  },
  {
    id: 'cs-19', eventId: 'ev-1873', tier: 'basic',
    question: 'なぜ明治政府は「地租改正（1873年）」で税金を米から現金に変えたの？',
    choices: [
      'お米の収穫量や値段に左右されず、政府の毎年の収入を安定させるため',
      '農民たちがみんなお米を食べなくなってしまったから',
      'イギリスとの不平等条約で現金払いが義務づけられたから',
    ],
    correctIndex: 0,
    chainSummary: '1871 廃藩置県 → 1873 地租改正（地価の3％を現金納付）',
    explanation: '豊作・不作に左右されない安定した財源を確保し、鉄道や工場などの近代化を進めたよ。',
  },
  {
    id: 'cs-20', eventId: 'ev-1874', tier: 'basic',
    question: 'なぜ板垣退助らは「民撰議院設立の建白書（1874年）」を出したの？',
    choices: [
      '薩摩・長州出身者だけの「藩閥政治」を批判し、国民が選んだ国会を開くため',
      '江戸幕府をもう一度復活させて将軍を置くため',
      '日本国憲法を新しく作り直して平和主義を入れるため',
    ],
    correctIndex: 0,
    chainSummary: '1874 民撰議院設立の建白書 → 自由民権運動 → 1889 憲法・1890 帝国議会',
    explanation: '少数の藩出身者による政治を改めようと始まった自由民権運動が、国会開設につながったよ。',
  },
  {
    id: 'cs-21', eventId: 'ev-1886', tier: 'basic',
    question: 'なぜ「領事裁判権（治外法権）をなくそう！」という声が一気に高まったの？',
    choices: [
      'イギリス船ノルマントン号が沈没し、日本人乗客だけ全員亡くなったのに船長が軽い罰だったから',
      'ロシアが南下政策を進めて朝鮮に近づいてきたから',
      '八幡製鉄所の操業が始まって工業が発達したから',
    ],
    correctIndex: 0,
    chainSummary: '1886 ノルマントン号事件 → 世論沸騰 → 1894 陸奥宗光が領事裁判権撤廃',
    explanation: '不平等条約のひどさを国民が痛感し、1894年の領事裁判権撤廃へとつながったよ。',
  },
  {
    id: 'cs-22', eventId: 'ev-1895', tier: 'basic',
    question: '日清戦争の「下関条約（1895年）」で得た遼東半島を、なぜ日本は返したの？',
    choices: [
      'ロシア・ドイツ・フランスの3国から返還を強く迫られたから（三国干渉）',
      '土地が荒れていて農業ができなかったから',
      '国際連盟の決議で返還が命じられたから',
    ],
    correctIndex: 0,
    chainSummary: '1895 下関条約 → 三国干渉 → 対ロシア感情悪化 → 1904 日露戦争',
    explanation: 'ロシアの南下政策が背景にあり、これが10年後の日露戦争への大きな伏線になったよ。',
  },
  {
    id: 'cs-23', eventId: 'ev-1902', tier: 'basic',
    question: 'なぜ日本はイギリスと「日英同盟（1902年）」を結んだの？',
    choices: [
      '満州や朝鮮へ勢力を伸ばすロシアの南下政策に対抗するため',
      'アメリカのペリー艦隊を追い払うため',
      '第一次世界大戦後にドイツと手を組むため',
    ],
    correctIndex: 0,
    chainSummary: 'ロシアの南下 → 1902 日英同盟 → 1904 日露戦争',
    explanation: '日本とイギリスの利害が一致して同盟が成立し、日露戦争を有利に進める後ろ盾になったよ。',
  },
  {
    id: 'cs-24', eventId: 'ev-1918', tier: 'basic',
    question: 'なぜ「米騒動（1918年）」が富山県から全国へ広がったの？',
    choices: [
      'シベリア出兵を見込んだ商人の買い占めで、米の値段が急上昇したから',
      '関東大震災で東京の米倉が焼けてしまったから',
      '世界恐慌でアメリカの株価が大暴落したから',
    ],
    correctIndex: 0,
    chainSummary: '1918 シベリア出兵 → 米価急騰・米騒動 → 原敬の本格的政党内閣',
    explanation: '生活に苦しんだ人々の怒りが全国に広がり、寺内内閣が倒れて原敬内閣が誕生したよ。',
  },
  {
    id: 'cs-25', eventId: 'ev-1925', tier: 'advanced',
    question: '「普通選挙法（1925年）」と同時に「治安維持法」が作られた理由は？',
    choices: [
      '選挙権が広がることで、社会主義などの反政府運動が広がるのを防ぐため',
      '関東大震災の復興資金を税金で集めるため',
      '外国からの輸入品に関税をかけるため',
    ],
    correctIndex: 0,
    chainSummary: '1925 普通選挙法（アメ） ＋ 治安維持法（ムチ）',
    explanation: '権利を広げる一方で、天皇制や資本主義に反対する動きを厳しく取り締まったよ。',
  },
  {
    id: 'cs-26', eventId: 'ev-1933', tier: 'basic',
    question: 'なぜ日本は「国際連盟を脱退（1933年）」したの？',
    choices: [
      '満州国を認めず日本軍の撤退を求めるリットン調査団の報告が採択されたから',
      'アメリカが国際連盟に加盟して日本を追い出したから',
      '第二次世界大戦に負けて解散させられたから',
    ],
    correctIndex: 0,
    chainSummary: '1931 満州事変 → 1932 満州国建国 → 1933 国際連盟脱退',
    explanation: '賛成42対反対1（日本のみ）で報告が採択されると、松岡洋右代表らが退場して脱退したよ。',
  },
  {
    id: 'cs-27', eventId: 'ev-1956', tier: 'basic',
    question: '「日ソ共同宣言（1956年）」を結んだことで、日本にとってどんな大きな成果があった？',
    choices: [
      'ソ連との国交が回復し、日本の国際連合（国連）への加盟が実現した',
      '沖縄と小笠原諸島が日本に返還された',
      '中国との国交が回復してパンダが日本に来た',
    ],
    correctIndex: 0,
    chainSummary: '1956 日ソ共同宣言 → ソ連の拒否権解除 → 日本の国連加盟',
    explanation: '常任理事国であるソ連と国交を回復したことで、念願の国際連合加盟を果たしたよ。',
  },
  {
    id: 'cs-28', eventId: 'ev-1973', tier: 'basic',
    question: 'なぜ「第一次石油危機（1973年）」が起こり、高度経済成長が終わったの？',
    choices: [
      '第四次中東戦争でアラブ産油国が石油の輸出を減らし、原油価格が急上昇したから',
      '日本で大規模な地震が起きて発電所がすべて止まったから',
      '消費税が初めて導入されて買い控えが起きたから',
    ],
    correctIndex: 0,
    chainSummary: '1973 第四次中東戦争 → 第一次石油危機 → 高度経済成長の終わり・省エネ技術へ',
    explanation: '石油に頼っていた日本経済は大打撃を受けましたが、その後省エネ技術が世界トップレベルに成長したよ。',
  },
  {
    id: 'cs-29', eventId: 'ev-1993', tier: 'advanced',
    question: '1993年に「55年体制」が終わったのはなぜ？',
    choices: [
      '自民党が分裂して総選挙で過半数を割り、非自民連立の細川護熙内閣が誕生したから',
      'ベルリンの壁が崩壊して冷戦が終わったから',
      '消費税が10％に引き上げられて選挙に負けたから',
    ],
    correctIndex: 0,
    chainSummary: '1955 自民党結成（55年体制） → 1993 細川内閣成立（55年体制崩壊）',
    explanation: '1955年から38年間続いた自民党単独政権が終わり、連立政権の時代に入ったよ。',
  },
  {
    id: 'cs-30', eventId: 'ev-2015', tier: 'advanced',
    question: '2015年の公職選挙法改正で「満18歳以上」に選挙権が引き下げられた理由は？',
    choices: [
      '若い世代の意見を政治に反映させ、世界標準（18歳選挙権）に合わせるため',
      '高校を卒業すると全員が公務員になる制度ができたから',
      '人口が増えて投票所が足りなくなったから',
    ],
    correctIndex: 0,
    chainSummary: '1925 25歳男子 → 1945 20歳男女 → 2015 18歳男女（選挙権の拡大）',
    explanation: '少子高齢化の中で若い人の声も政治に届けるため、約70年ぶりに年齢が引き下げられたよ。',
  },
];

export const HISTORY_EVENT_MAP: Record<string, HistoryEventItem> = Object.fromEntries(
  HISTORY_EVENTS.map(e => [e.id, e])
);

export const HISTORY_ERA_MAP: Record<HistoryEraId, HistoryEraMeta> = Object.fromEntries(
  HISTORY_ERAS.map(e => [e.id, e])
) as Record<HistoryEraId, HistoryEraMeta>;
