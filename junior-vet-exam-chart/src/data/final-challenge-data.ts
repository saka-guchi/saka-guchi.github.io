import type { Subject } from '../types';

export interface ChallengeSlot {
  id: string;
  section: number;
  questionNumber: string;
  partNumber?: string;
  pageNumber: number;
  label: string; // 表示用ラベル（答えは含めない！）例: "問1 [ア]"
  answerType: 'term' | 'choice' | 'multi_choice' | 'numeric' | 'open';
  correctAnswer: string;
  acceptableAnswers?: string[];
  options?: string[]; // 選択肢がある場合（Stage 1用、または共通）
  stage2Options?: string[]; // Stage 2独自の選択肢テキスト（Stage 2で選択肢が変わる場合や詳細テキスト）
  rubricItems?: string[]; // open 記述問題の自己採点要素
  stage2Prompt?: string;
  stage2CorrectAnswer?: string;
  hints?: [{ level: 1; text: string }, { level: 2; text: string }];
}

export interface ChallengeSection {
  sectionNumber: number;
  title: string;
  pageRange: string;
  leadText: string;
  slots: ChallengeSlot[];
}

// 1. 理科 (全22問)
export const FINAL_CHALLENGE_SECTIONS: ChallengeSection[] = [
  {
    sectionNumber: 1,
    title: '大問 1: 植物の根・茎の構造と葉脈の比較',
    pageRange: 'p.2',
    leadText: '植物A（双子葉類）と植物B（単子葉類）について、根や茎の断面、葉脈のつくりを顕微鏡などで観察しました。各設問に答えなさい。',
    slots: [
      {
        id: 'rika-2024-01-01-a',
        section: 1,
        questionNumber: '1',
        partNumber: 'ア',
        pageNumber: 2,
        label: '問1 [ア]',
        answerType: 'term',
        correctAnswer: '主根',
        stage2Prompt: 'エンドウの苗の中心にある太くまっすぐ伸びる根の名称を答えなさい。',
        stage2CorrectAnswer: '主根',
      },
      {
        id: 'rika-2024-01-01-b',
        section: 1,
        questionNumber: '1',
        partNumber: 'イ',
        pageNumber: 2,
        label: '問1 [イ]',
        answerType: 'term',
        correctAnswer: '側根',
        stage2Prompt: 'エンドウの中心の太い根から周囲に枝分かれしている細い根の名称を答えなさい。',
        stage2CorrectAnswer: '側根',
      },
      {
        id: 'rika-2024-01-01-c',
        section: 1,
        questionNumber: '1',
        partNumber: 'ウ',
        pageNumber: 2,
        label: '問1 [ウ]',
        answerType: 'term',
        correctAnswer: '師管',
        stage2Prompt: '茎の維管束の外側にあり、葉で作られたデンプンなどの栄養分を運ぶ管を答えなさい。',
        stage2CorrectAnswer: '師管',
      },
      {
        id: 'rika-2024-01-01-d',
        section: 1,
        questionNumber: '1',
        partNumber: 'エ',
        pageNumber: 2,
        label: '問1 [エ]',
        answerType: 'term',
        correctAnswer: '道管',
        stage2Prompt: '茎の維管束の内側にあり、根から吸い上げた水分や養分を運ぶ管を答えなさい。',
        stage2CorrectAnswer: '道管',
      },
      {
        id: 'rika-2024-01-01-e',
        section: 1,
        questionNumber: '1',
        partNumber: 'オ',
        pageNumber: 2,
        label: '問1 [オ]',
        answerType: 'term',
        correctAnswer: '維管束',
        stage2Prompt: '道管と師管が複数まとまって束になっている部分の名称を答えなさい。',
        stage2CorrectAnswer: '維管束',
      },
      {
        id: 'rika-2024-01-02',
        section: 1,
        questionNumber: '2',
        pageNumber: 2,
        label: '問2 (記述)',
        answerType: 'open',
        correctAnswer: '葉脈が平行に配置されている（平行脈）',
        rubricItems: [
          '葉脈が平行に配置されている（平行脈）と書けた',
          '双子葉類の網状脈との違いが説明できている',
        ],
        stage2Prompt: 'トウモロコシの葉に見られる、すじが根元から先端へまっすぐ平行に伸びる葉脈の特徴を答えなさい。',
        stage2CorrectAnswer: '平行脈であること',
      },
      {
        id: 'rika-2024-01-03',
        section: 1,
        questionNumber: '3',
        pageNumber: 2,
        label: '問3 (選択)',
        answerType: 'multi_choice',
        options: ['① ホウセンカ', '② ツユクサ', '③ アブラナ', '④ ススキ'],
        correctAnswer: '①、③',
        stage2Prompt: '次のうち、双子葉類に分類される植物をすべて選びなさい。',
        stage2CorrectAnswer: '①、③',
      },
      {
        id: 'rika-2024-01-04-c',
        section: 1,
        questionNumber: '4',
        partNumber: 'ウ',
        pageNumber: 2,
        label: '問4 [ウのはたらき] (記述)',
        answerType: 'open',
        correctAnswer: '光合成で作られた栄養分（糖・デンプン）を全身へ運ぶ',
        rubricItems: [
          '葉の光合成で作られたデンプン（栄養分）と書けた',
          '植物の全身へ運ぶはたらきと書けた',
        ],
        stage2Prompt: '師管が果たしている重要な役割について簡潔に説明しなさい。',
        stage2CorrectAnswer: '葉で作られた栄養分を全身へ運ぶ働き',
      },
      {
        id: 'rika-2024-01-04-d',
        section: 1,
        questionNumber: '4',
        partNumber: 'エ',
        pageNumber: 2,
        label: '問4 [エのはたらき] (記述)',
        answerType: 'open',
        correctAnswer: '根から吸い上げた水分や肥料分を全身へ運ぶ',
        rubricItems: [
          '根から吸収した水・養分と書けた',
          '茎や葉など全身へ送るはたらきと書けた',
        ],
        stage2Prompt: '道管が果たしている重要な役割について簡潔に説明しなさい。',
        stage2CorrectAnswer: '根から吸い上げた水や養分を全身へ送る働き',
      },
      {
        id: 'rika-2024-01-05',
        section: 1,
        questionNumber: '5',
        pageNumber: 2,
        label: '問5',
        answerType: 'term',
        correctAnswer: '根毛',
        stage2Prompt: '植物の根の先端近くに生えている、無数の細かい毛のような構造の名称を答えなさい。',
        stage2CorrectAnswer: '根毛',
      },
      {
        id: 'rika-2024-01-06',
        section: 1,
        questionNumber: '6',
        pageNumber: 2,
        label: '問6 (記述)',
        answerType: 'open',
        correctAnswer: '表面積を広げて、水や肥料分を効率よく吸収するため。',
        rubricItems: [
          '表面積を広げる・大きくすると書けた',
          '水や肥料（養分）を効率よく吸収・吸収しやすくすると書けた',
        ],
        stage2Prompt: '根毛が無数に生えている理由を、「表面積」「水や養分の吸収効率」の言葉を使って説明しなさい。',
        stage2CorrectAnswer: '表面積を広げることで、土中の水や肥料分をより効率よく吸収するため。',
      },
    ],
  },
  {
    sectionNumber: 2,
    title: '大問 2: 気体の発生と二酸化炭素の性質・循環',
    pageRange: 'p.3 - p.4',
    leadText: '実験室での二酸化炭素の発生と性質、および地球規模での炭素循環と環境問題についての問題です。各設問に答えなさい。',
    slots: [
      {
        id: 'rika-2024-02-01',
        section: 2,
        questionNumber: '1',
        pageNumber: 3,
        label: '問1 (選択)',
        answerType: 'multi_choice',
        options: ['ア: 助燃性がある', 'イ: 石灰水を白く濁らせる', 'ウ: 空気より軽い', 'エ: 固体をドライアイスと呼ぶ'],
        correctAnswer: 'イ、エ',
        stage2Prompt: '二酸化炭素の性質にあてはまるものをすべて選びなさい。',
        stage2CorrectAnswer: 'イ、エ',
      },
      {
        id: 'rika-2024-02-02',
        section: 2,
        questionNumber: '2',
        pageNumber: 3,
        label: '問2 (選択)',
        answerType: 'choice',
        options: ['ア: うすい塩酸＋卵の殻', 'イ: 二酸化マンガン＋オキシドール', 'ウ: 亜鉛＋うすい塩酸', 'エ: 食塩＋水'],
        correctAnswer: 'ア',
        stage2Prompt: '二酸化炭素を発生させる正しい組み合わせを選びなさい。',
        stage2CorrectAnswer: 'ア',
      },
      {
        id: 'rika-2024-02-03',
        section: 2,
        questionNumber: '3',
        pageNumber: 3,
        label: '問3',
        answerType: 'term',
        correctAnswer: '温室効果ガス',
        stage2Prompt: '地表から放射される熱を吸収して大気を保温する気体の総称を答えなさい。',
        stage2CorrectAnswer: '温室効果ガス',
      },
      {
        id: 'rika-2024-02-04',
        section: 2,
        questionNumber: '4',
        pageNumber: 3,
        label: '問4 (選択)',
        answerType: 'choice',
        options: ['ア: 酸素', 'イ: 窒素', 'ウ: メタン', 'エ: アルゴン'],
        correctAnswer: 'ウ',
        stage2Prompt: '二酸化炭素以外で強い温室効果をもつ気体を選びなさい。',
        stage2CorrectAnswer: 'ウ',
      },
      {
        id: 'rika-2024-02-05',
        section: 2,
        questionNumber: '5',
        pageNumber: 4,
        label: '問5 (記述)',
        answerType: 'open',
        correctAnswer: '大気中の二酸化炭素濃度が増加したため',
        rubricItems: [
          '二酸化炭素（CO2）の増加・濃度上昇と書けた',
          '光合成の原料が増えたことに言及できた',
        ],
        stage2Prompt: '植物の光合成量が増加した背景として、大気中の気体のどのような変化が関係しているか説明しなさい。',
        stage2CorrectAnswer: '二酸化炭素濃度が増加したため',
      },
      {
        id: 'rika-2024-02-06',
        section: 2,
        questionNumber: '6',
        pageNumber: 4,
        label: '問6 (単位: 億トン)',
        answerType: 'numeric',
        correctAnswer: '50',
        stage2Prompt: '排出量110億トン、陸上吸収35億トン、海洋吸収25億トンのとき、大気中に増加する炭素量（億トン）を求めなさい。',
        stage2CorrectAnswer: '50',
      },
      {
        id: 'rika-2024-02-07',
        section: 2,
        questionNumber: '7',
        pageNumber: 4,
        label: '問7 (選択)',
        answerType: 'choice',
        options: ['ア: アルカリ性になる', 'イ: 中性になる', 'ウ: 変化しない', 'エ: 塩分が急増する', 'オ: 現在よりも酸性になる（海洋酸性化）'],
        correctAnswer: 'オ',
        stage2Prompt: '大量の二酸化炭素が海水に溶け込むことで起こる現象（海洋酸性化）について正しいものを選びなさい。',
        stage2CorrectAnswer: 'オ',
      },
    ],
  },
  {
    sectionNumber: 3,
    title: '大問 3: 物体の浮力とガリレオ温度計',
    pageRange: 'p.5 - p.6',
    leadText: '水中の物体が受ける浮力の原理と、液体の密度変化を利用して温度を測るガリレオ温度計についての問題です。各設問に答えなさい。',
    slots: [
      {
        id: 'rika-2024-03-01',
        section: 3,
        questionNumber: '1',
        pageNumber: 5,
        label: '問1 (単位: g)',
        answerType: 'numeric',
        correctAnswer: '1000',
        stage2Prompt: '体積1000cm3の物体をすべて水に沈めたとき、物体が受ける浮力の大きさ（g）を求めなさい。',
        stage2CorrectAnswer: '1000',
      },
      {
        id: 'rika-2024-03-02',
        section: 3,
        questionNumber: '2',
        pageNumber: 5,
        label: '問2 (選択)',
        answerType: 'multi_choice',
        options: ['①: 水位が上がる', '②: 水深が深くなると浮力は大きくなる', '③: 左右の水圧差が浮力になる', '④: 下向きの水圧と上向きの水圧の差が浮力になる'],
        correctAnswer: '①、④',
        stage2Prompt: '水中の物体が受ける浮力について正しい説明をすべて選びなさい。',
        stage2CorrectAnswer: '①、④',
      },
      {
        id: 'rika-2024-03-03-num',
        section: 3,
        questionNumber: '3',
        partNumber: '番号',
        pageNumber: 6,
        label: '問3 [下線部番号] (選択)',
        answerType: 'choice',
        options: ['①', '②', '③', '④'],
        stage2Options: [
          '①: すべての球体が沈んでいるとき',
          '②: 気温は24℃以上である',
          '③: 液体の密度が下がるため',
          '④: 球体にかかる浮力が小さくなる',
        ],
        correctAnswer: '②',
        stage2Prompt: 'ガリレオ温度計の説明について、誤っているものを①〜④の中から選びなさい。',
        stage2CorrectAnswer: '②',
      },
      {
        id: 'rika-2024-03-03-text',
        section: 3,
        questionNumber: '3',
        partNumber: '文章',
        pageNumber: 6,
        label: '問3 [訂正文章] (記述)',
        answerType: 'open',
        correctAnswer: '20℃ 以下',
        rubricItems: [
          '「20℃以下」または「20度より低い」と正しく訂正できた',
          '球体の浮き沈みと温度の関係を正しく表現できた',
        ],
        stage2Prompt: 'ガリレオ温度計で、誤っている②「気温は24℃以上である」を、正しい温度表現に訂正して書きなさい。',
        stage2CorrectAnswer: '20℃ 以下',
      },
    ],
  },
];

// 2. 算数 (全16問)
export const FINAL_CHALLENGE_SANSU_SECTIONS: ChallengeSection[] = [
  {
    sectionNumber: 1,
    title: '大問 1: 小問集合（四則計算・割合・平面立体図形・文章題）',
    pageRange: 'p.2〜5',
    leadText: '次の各問いに答えなさい。計算間違いに気をつけ、正確に数値を求めましょう。',
    slots: [
      {
        id: 'sansu-2024-01-01',
        section: 1,
        questionNumber: '(1)',
        pageNumber: 2,
        label: '(1) 四則計算',
        answerType: 'numeric',
        correctAnswer: '100',
        stage2Prompt: '123 - {45 - (6 + 54 ÷ 3) ÷ 2} + 10 を計算しなさい。',
        stage2CorrectAnswer: '100',
      },
      {
        id: 'sansu-2024-01-02',
        section: 1,
        questionNumber: '(2)',
        pageNumber: 2,
        label: '(2) 分数計算',
        answerType: 'term',
        correctAnswer: '51/140',
        stage2Prompt: '(1 + 1/2 - 1/4 - 1/5 + 1/7 - 1/10) × 1/3 を計算しなさい。',
        stage2CorrectAnswer: '51/140',
      },
      {
        id: 'sansu-2024-01-03',
        section: 1,
        questionNumber: '(3)',
        pageNumber: 2,
        label: '(3) おうぎ形と直角三角形 (cm)',
        answerType: 'numeric',
        correctAnswer: '5.7',
        stage2Prompt: '直角三角形ABCとおうぎ形C-ADで斜線①とおうぎ形②の面積が等しいとき、BDの長さを求めなさい。（円周率3.14）',
        stage2CorrectAnswer: '5.7',
      },
      {
        id: 'sansu-2024-01-04',
        section: 1,
        questionNumber: '(4)',
        pageNumber: 3,
        label: '(4) 連続する整数の和',
        answerType: 'numeric',
        correctAnswer: '56',
        stage2Prompt: '連続する4つの整数の和が230のとき、最小の整数を求めなさい。',
        stage2CorrectAnswer: '56',
      },
      {
        id: 'sansu-2024-01-05',
        section: 1,
        questionNumber: '(5)',
        pageNumber: 3,
        label: '(5) モンブランの個数',
        answerType: 'numeric',
        correctAnswer: '8',
        stage2Prompt: 'ショートケーキ350円とモンブラン420円を計14個買い、箱代100円で計5560円。モンブランの個数を求めなさい。',
        stage2CorrectAnswer: '8',
      },
      {
        id: 'sansu-2024-01-06',
        section: 1,
        questionNumber: '(6)',
        pageNumber: 3,
        label: '(6) 三角形を作る棒の選び方 (通り)',
        answerType: 'numeric',
        correctAnswer: '3',
        stage2Prompt: '1cm, 2cm, 3cm, 4cm, 5cmの5本の棒から3本選んで三角形を作る選び方は何通りありますか。',
        stage2CorrectAnswer: '3',
      },
      {
        id: 'sansu-2024-01-07',
        section: 1,
        questionNumber: '(7)',
        pageNumber: 4,
        label: '(7) ある数（過誤算）',
        answerType: 'numeric',
        correctAnswer: '54',
        stage2Prompt: 'ある数に 2/3 をかけるところを誤って割ってしまい45大きくなりました。ある数を求めなさい。',
        stage2CorrectAnswer: '54',
      },
      {
        id: 'sansu-2024-01-08',
        section: 1,
        questionNumber: '(8)',
        pageNumber: 4,
        label: '(8) 立方体傾け水深 (cm)',
        answerType: 'numeric',
        correctAnswer: '4',
        stage2Prompt: '1辺24cmの立方体を傾けて水を入れた後、水平に置いた時の水面の高さを求めなさい。',
        stage2CorrectAnswer: '4',
      },
      {
        id: 'sansu-2024-01-09',
        section: 1,
        questionNumber: '(9)',
        pageNumber: 5,
        label: '(9) 整数B',
        answerType: 'numeric',
        correctAnswer: '4',
        stage2Prompt: 'A<B<C、B-A=C-B、A×B×C=28 を満たす整数Bを求めなさい。',
        stage2CorrectAnswer: '4',
      },
      {
        id: 'sansu-2024-01-10',
        section: 1,
        questionNumber: '(10)',
        pageNumber: 5,
        label: '(10) ニュートン算ポンプ台数 (台)',
        answerType: 'numeric',
        correctAnswer: '14',
        stage2Prompt: 'ポンプ6台で65日、8台で45日。25日以内で池の水をすべて抜くのに最も少ないポンプの台数を求めなさい。',
        stage2CorrectAnswer: '14',
      },
    ],
  },
  {
    sectionNumber: 2,
    title: '大問 2: 台形上の動点と面積の変化',
    pageRange: 'p.6',
    leadText: 'AB=7cm, BC=6cm, CD=3cm、角B=角C=90度の台形ABCDがあります。点PはAを出発し秒速1cmで動きます。',
    slots: [
      {
        id: 'sansu-2024-02-01',
        section: 2,
        questionNumber: '(1)',
        pageNumber: 6,
        label: '(1) 15秒後の三角形ABP面積 (cm2)',
        answerType: 'numeric',
        correctAnswer: '21',
        stage2Prompt: '15秒後の三角形ABPの面積を求めなさい。',
        stage2CorrectAnswer: '21',
      },
      {
        id: 'sansu-2024-02-02',
        section: 2,
        questionNumber: '(2)',
        pageNumber: 6,
        label: '(2) 面積が半分になる時間 (秒後)',
        answerType: 'numeric',
        correctAnswer: '10',
        stage2Prompt: '点Pが辺BC上にあるとき、三角形ADPが台形の面積の半分になるのは何秒後ですか。',
        stage2CorrectAnswer: '10',
      },
    ],
  },
  {
    sectionNumber: 3,
    title: '大問 3: 分数の約分と既約分数の性質',
    pageRange: 'p.8',
    leadText: '251/252, 250/252, 249/252, ..., 2/252 のように250個の分数が並んでいます。',
    slots: [
      {
        id: 'sansu-2024-03-01',
        section: 3,
        questionNumber: '(1)',
        pageNumber: 8,
        label: '(1) 分子が1となる個数 (個)',
        answerType: 'numeric',
        correctAnswer: '16',
        stage2Prompt: '約分したときに分子が1となる分数は何個ありますか。',
        stage2CorrectAnswer: '16',
      },
      {
        id: 'sansu-2024-03-02',
        section: 3,
        questionNumber: '(2)',
        pageNumber: 8,
        label: '(2) 既約分数の個数 (個)',
        answerType: 'numeric',
        correctAnswer: '71',
        stage2Prompt: 'これ以上約分できない分数（既約分数）は何個ありますか。',
        stage2CorrectAnswer: '71',
      },
    ],
  },
  {
    sectionNumber: 4,
    title: '大問 4: 立方体の切断と体積',
    pageRange: 'p.10',
    leadText: '1辺12cmの立方体があります。AB, ADの中点をP, Qとします。',
    slots: [
      {
        id: 'sansu-2024-04-01',
        section: 4,
        questionNumber: '(1)',
        pageNumber: 10,
        label: '(1) 頂点Aを含む立体の体積 (cm3)',
        answerType: 'numeric',
        correctAnswer: '504',
        stage2Prompt: '3点P, Q, Fを通る平面で切ったとき、頂点Aを含む立体の体積を求めなさい。',
        stage2CorrectAnswer: '504',
      },
      {
        id: 'sansu-2024-04-02',
        section: 4,
        questionNumber: '(2)',
        pageNumber: 10,
        label: '(2) 頂点Dを含む立体の体積 (cm3)',
        answerType: 'numeric',
        correctAnswer: '840',
        stage2Prompt: 'さらに3点P, C, Gを通る平面で切ったとき、頂点Dを含む立体の体積を求めなさい。',
        stage2CorrectAnswer: '840',
      },
    ],
  },
];

// 3. 社会 (全25問)
export const FINAL_CHALLENGE_SHAKAI_SECTIONS: ChallengeSection[] = [
  {
    sectionNumber: 1,
    title: '大問 1: 地理（北海道の自然・産業・都市と人口統計）',
    pageRange: 'p.2〜3',
    leadText: 'カイトさんとヒロキさんの会話文および統計資料を読んで、以下の問いに答えなさい。',
    slots: [
      {
        id: 'shakai-2024-01-01',
        section: 1,
        questionNumber: '問1',
        pageNumber: 2,
        label: '問1 [道南の中心都市] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: ['ア: 旭川市', 'イ: 釧路市', 'ウ: 帯広市', 'エ: 函館市'],
        correctAnswer: 'エ',
        stage2Prompt: '北海道の道南地方に位置し、五稜郭や朝市で有名な中心都市を記号で選びなさい。',
        stage2CorrectAnswer: 'エ',
      },
      {
        id: 'shakai-2024-01-02',
        section: 1,
        questionNumber: '問2',
        pageNumber: 2,
        label: '問2 [地名の由来となった人々] (記述)',
        answerType: 'open',
        correctAnswer: '明治時代に北海道の開拓のために移住してきた。',
        rubricItems: [
          '明治時代と書けた',
          '開拓のために移住してきたと書けた',
        ],
        stage2Prompt: '北海道の地名の由来となった屯田兵や移住者について、時期と目的を簡潔に説明しなさい。',
        stage2CorrectAnswer: '明治時代に北海道の開拓のために移住してきた。',
      },
      {
        id: 'shakai-2024-01-03',
        section: 1,
        questionNumber: '問3',
        pageNumber: 2,
        label: '問3 [久留米の都道府県名]',
        answerType: 'term',
        correctAnswer: '福岡県',
        stage2Prompt: '久留米市がある都道府県名を答えなさい。',
        stage2CorrectAnswer: '福岡県',
      },
      {
        id: 'shakai-2024-01-04',
        section: 1,
        questionNumber: '問4',
        pageNumber: 3,
        label: '問4 [岩手県の米収穫量] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: ['ア: 長野県', 'イ: 新潟県', 'ウ: 福島県', 'エ: 岩手県'],
        correctAnswer: 'エ',
        stage2Prompt: '北海道に次いで日本で2番目に面積が広い岩手県にあてはまる記号を選びなさい。',
        stage2CorrectAnswer: 'エ',
      },
      {
        id: 'shakai-2024-01-05',
        section: 1,
        questionNumber: '問5',
        pageNumber: 3,
        label: '問5 [イカの漁獲量割合] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 東京都・大阪府・愛知県',
          'イ: 広島県・岡山県・愛媛県',
          'ウ: 青森県・北海道・長崎県',
          'エ: 高知県・宮崎県・鹿児島県',
        ],
        correctAnswer: 'ウ',
        stage2Prompt: 'イカの水揚げ上位港（八戸港・函館港など）を擁する上位3道県にあてはまる組み合わせを記号で選びなさい。',
        stage2CorrectAnswer: 'ウ',
      },
      {
        id: 'shakai-2024-01-06',
        section: 1,
        questionNumber: '問6',
        pageNumber: 3,
        label: '問6 [北広島市の人口密度]',
        answerType: 'term',
        correctAnswer: '487人/km2',
        stage2Prompt: '人口約58,000人、面積約119km2の北広島市の人口密度を求めなさい。',
        stage2CorrectAnswer: '487人/km2',
      },
      {
        id: 'shakai-2024-01-07',
        section: 1,
        questionNumber: '問7',
        pageNumber: 3,
        label: '問7 [ニセコ町の観光] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 夕張メロンの産地として知られる炭鉱発祥の町',
          'イ: ラベンダー畑が広がる内陸盆地の観光都市',
          'ウ: 羊蹄山のふもとに広がり、上質なパウダースノーで外国人観光客が急増している町',
          'エ: 日本最北端の宗谷岬がある水産業と酪農の町',
        ],
        correctAnswer: 'ウ',
        stage2Prompt: '世界中からスキーヤーが集まるニセコ町の説明として最も適切なものを記号で選びなさい。',
        stage2CorrectAnswer: 'ウ',
      },
    ],
  },
  {
    sectionNumber: 2,
    title: '大問 2: 歴史（日本刀の変遷と通史・政治・社会）',
    pageRange: 'p.4〜6',
    leadText: '日本刀に関する会話文を読んで、古代から現代に至る歴史の問いに答えなさい。',
    slots: [
      {
        id: 'shakai-2024-02-01',
        section: 2,
        questionNumber: '問1',
        pageNumber: 4,
        label: '問1 [江田船山古墳の場所] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: ['ア: 福岡県', 'イ: 佐賀県', 'ウ: 宮崎県', 'エ: 熊本県'],
        correctAnswer: 'エ',
        stage2Prompt: 'ワカタケル大王銘文鉄刀が出土した江田船山古墳がある県を記号で選びなさい。',
        stage2CorrectAnswer: 'エ',
      },
      {
        id: 'shakai-2024-02-02',
        section: 2,
        questionNumber: '問2',
        pageNumber: 5,
        label: '問2 [聖武天皇の遷都順] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 恭仁京 → 難波宮 → 紫香楽宮 → 平城京',
          'イ: 難波宮 → 恭仁京 → 平城京 → 紫香楽宮',
          'ウ: 紫香楽宮 → 恭仁京 → 難波宮 → 平城京',
          'エ: 平城京 → 紫香楽宮 → 難波宮 → 恭仁京',
        ],
        correctAnswer: 'ア',
        stage2Prompt: '聖武天皇が社会不安の中で転々と移した都の順番として正しいものを記号で選びなさい。',
        stage2CorrectAnswer: 'ア',
      },
      {
        id: 'shakai-2024-02-03',
        section: 2,
        questionNumber: '問3',
        pageNumber: 5,
        label: '問3 [枕草子の作者]',
        answerType: 'term',
        correctAnswer: '清少納言',
        stage2Prompt: '『枕草子』を著した平安時代の文学者を答えなさい。',
        stage2CorrectAnswer: '清少納言',
      },
      {
        id: 'shakai-2024-02-04',
        section: 2,
        questionNumber: '問4',
        pageNumber: 5,
        label: '問4 [江戸時代の絵画] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 見返り美人図（菱川師宣）',
          'イ: 東海道五十三次（歌川広重）',
          'ウ: 風神雷神図屏風（俵屋宗達）',
          'エ: 富嶽三十六景（葛飾北斎）',
        ],
        correctAnswer: 'エ',
        stage2Prompt: '江戸時代後期（化政文化）に葛飾北斎が各地からの富士山を描いた浮世絵版画シリーズを記号で選びなさい。',
        stage2CorrectAnswer: 'エ',
      },
      {
        id: 'shakai-2024-02-05',
        section: 2,
        questionNumber: '問5',
        pageNumber: 5,
        label: '問5 [初代内閣総理大臣]',
        answerType: 'term',
        correctAnswer: '伊藤博文',
        stage2Prompt: '長州藩出身で初代内閣総理大臣となった人物を答えなさい。',
        stage2CorrectAnswer: '伊藤博文',
      },
      {
        id: 'shakai-2024-02-06',
        section: 2,
        questionNumber: '問6',
        pageNumber: 5,
        label: '問6 [1940年軍事同盟国]',
        answerType: 'term',
        correctAnswer: 'イタリア、ドイツ',
        stage2Prompt: '日独伊三国同盟を結んだ相手の2カ国を答えなさい。',
        stage2CorrectAnswer: 'イタリア、ドイツ',
      },
      {
        id: 'shakai-2024-02-07',
        section: 2,
        questionNumber: '問7',
        pageNumber: 6,
        label: '問7 [GHQ戦後改革の誤り] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 地主から農地を買い上げ小作人に安く売り渡した農地改革',
          'イ: 満20歳以上のすべての男女に選挙権を与えた選挙法改正',
          'ウ: 戦時体制を強化するために政党を解散して結成した大政翼賛会',
          'エ: 労働組合の結成やストライキの権利を保障した労働三法の制定',
        ],
        correctAnswer: 'ウ',
        stage2Prompt: '第二次世界大戦後のGHQによる日本の民主化改革について、誤っているものを記号で選びなさい。',
        stage2CorrectAnswer: 'ウ',
      },
      {
        id: 'shakai-2024-02-08',
        section: 2,
        questionNumber: '問8',
        pageNumber: 6,
        label: '問8 [刀剣の年代順並べ替え]',
        answerType: 'term',
        correctAnswer: 'イ → ア → ウ → エ',
        stage2Prompt: '日本刀や武器に関連する出来事【ア: 壇ノ浦の戦い、イ: 七支刀の伝来、ウ: 日明貿易（勘合貿易）、エ: 姉川の戦い】を古い時代から順に並び替え、記号を「→」で結んで答えなさい。',
        stage2CorrectAnswer: 'イ → ア → ウ → エ',
      },
      {
        id: 'shakai-2024-02-09-who',
        section: 2,
        questionNumber: '問9',
        partNumber: '人物',
        pageNumber: 6,
        label: '問9 [刀狩令を出した人物]',
        answerType: 'term',
        correctAnswer: '豊臣秀吉',
        stage2Prompt: '刀狩令を出した人物を答えなさい。',
        stage2CorrectAnswer: '豊臣秀吉',
      },
      {
        id: 'shakai-2024-02-09-why',
        section: 2,
        questionNumber: '問9',
        partNumber: '意図',
        pageNumber: 6,
        label: '問9 [大仏のくぎの一文を加えた意図] (記述)',
        answerType: 'open',
        correctAnswer: '「刀を差し出す」という行為が「仏のためになりご利益がある」ものだと農民たちに理解してもらうことで、武器を没収することへの反発を抑えようとした。',
        rubricItems: [
          '大仏建立や仏のご利益という名目を農民に納得させたこと',
          '武器没収・武装解除への反発や抵抗を抑えるためと書けたこと',
        ],
        stage2Prompt: '刀狩令で大仏のくぎにすると明記した秀吉の狙いを説明しなさい。',
        stage2CorrectAnswer: '農民の信仰心を利用して、武器を没収されることへの反発を和らげるため。',
      },
    ],
  },
  {
    sectionNumber: 3,
    title: '大問 3: 公民・現代社会（博物館の運営・文化行政・憲法）',
    pageRange: 'p.8〜9',
    leadText: '博物館・美術館の役割と課題に関する文章を読んで、問いに答えなさい。',
    slots: [
      {
        id: 'shakai-2024-03-01',
        section: 3,
        questionNumber: '問1',
        pageNumber: 8,
        label: '問1 [文化庁移転先] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: ['ア: 大阪府', 'イ: 兵庫県', 'ウ: 京都府', 'エ: 奈良県'],
        correctAnswer: 'ウ',
        stage2Prompt: '国の機関として初めて中央省庁の本格的な地方移転が行われ、文化庁が移転した都市（府）を記号で選びなさい。',
        stage2CorrectAnswer: 'ウ',
      },
      {
        id: 'shakai-2024-03-02',
        section: 3,
        questionNumber: '問2',
        pageNumber: 8,
        label: '問2 [浮世絵師と小説家] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 葛飾北斎 — 夏目漱石',
          'イ: 歌川広重 — 樋口一葉',
          'ウ: 喜多川歌麿 — 芥川龍之介',
          'エ: 菱川師宣 — 森鴎外',
        ],
        correctAnswer: 'ア',
        stage2Prompt: '江戸時代の浮世絵師と明治時代の小説家の組み合わせとして正しいものを記号で選びなさい。',
        stage2CorrectAnswer: 'ア',
      },
      {
        id: 'shakai-2024-03-03',
        section: 3,
        questionNumber: '問3',
        pageNumber: 9,
        label: '問3 [違憲審査の権限]',
        answerType: 'term',
        correctAnswer: '違憲立法審査権',
        stage2Prompt: '裁判所がもつ、法律が憲法に違反していないかを判断する権限を答えなさい。',
        stage2CorrectAnswer: '違憲立法審査権',
      },
      {
        id: 'shakai-2024-03-04',
        section: 3,
        questionNumber: '問4',
        pageNumber: 9,
        label: '問4 [日本国憲法施行年月日]',
        answerType: 'term',
        correctAnswer: '1947年5月3日',
        stage2Prompt: '日本国憲法が施行された年月日を西暦で答えなさい。',
        stage2CorrectAnswer: '1947年5月3日',
      },
      {
        id: 'shakai-2024-03-05',
        section: 3,
        questionNumber: '問5',
        pageNumber: 9,
        label: '問5 [クラウドファンディングの意味] (選択)',
        answerType: 'choice',
        options: ['ア', 'イ', 'ウ', 'エ'],
        stage2Options: [
          'ア: 銀行から長期にわたって低金利で融資を受ける手法',
          'イ: インターネットを通じて不特定多数の人から少額ずつ資金を募る仕組み',
          'ウ: 国や地方自治体から交付される返済不要の補助金制度',
          'エ: 自社の株式を新規公開して証券市場から直接資金を調達する方法',
        ],
        correctAnswer: 'イ',
        stage2Prompt: '文化財の修復や博物館の展示資金を調達するために活用されている「クラウドファンディング」の説明として最も適当なものを記号で選びなさい。',
        stage2CorrectAnswer: 'イ',
      },
      {
        id: 'shakai-2024-03-06',
        section: 3,
        questionNumber: '問6',
        pageNumber: 9,
        label: '問6 [世界遺産を登録する国連機関]',
        answerType: 'term',
        correctAnswer: 'ユネスコ',
        stage2Prompt: '世界遺産登録を行う国連教育科学文化機関の略称を答えなさい。',
        stage2CorrectAnswer: 'ユネスコ',
      },
      {
        id: 'shakai-2024-03-07-v1',
        section: 3,
        questionNumber: '問7',
        partNumber: '視点1',
        pageNumber: 9,
        label: '問7 [視点1: 収益増加策] (記述)',
        answerType: 'open',
        correctAnswer: 'ミュージアムグッズの種類を増やして売り上げを増やす。企業にスポンサーになってもらう。',
        rubricItems: [
          'グッズ販売の拡充や新商品開発と書けた',
          '企業協賛（スポンサー）や寄付・命名権の導入と書けた',
        ],
        stage2Prompt: '入館料を上げる以外で博物館の収益を増やす方策を説明しなさい。',
        stage2CorrectAnswer: 'ミュージアムグッズの充実や企業スポンサーの獲得。',
      },
      {
        id: 'shakai-2024-03-07-v2',
        section: 3,
        questionNumber: '問7',
        partNumber: '視点2',
        pageNumber: 9,
        label: '問7 [視点2: 地域住民の日常利用] (記述)',
        answerType: 'open',
        correctAnswer: '入館料を下げ、地域住民のフリースペースを設ける。',
        rubricItems: [
          '無料ゾーンや住民割引の導入と書けた',
          'カフェや日常的なフリースペース・憩いの場の設置と書けた',
        ],
        stage2Prompt: '地域住民が日常的に利用しやすくするための工夫を説明しなさい。',
        stage2CorrectAnswer: '気軽に入れるフリースペースやカフェを併設する。',
      },
    ],
  },
];

import { FINAL_CHALLENGE_2024_KOKUGO_SECTIONS } from './final-challenge-2024-kokugo';
export { FINAL_CHALLENGE_2024_KOKUGO_SECTIONS } from './final-challenge-2024-kokugo';

// 教科別データマップ (2024年度)
export const FINAL_CHALLENGE_DATA_BY_SUBJECT: Record<
  Subject,
  {
    subjectLabel: string;
    icon: string;
    sections: ChallengeSection[];
    totalPages: number;
    timeLimitMinutes: number;
  }
> = {
  rika: {
    subjectLabel: '理科',
    icon: '🧪',
    sections: FINAL_CHALLENGE_SECTIONS,
    totalPages: 7,
    timeLimitMinutes: 30,
  },
  sansu: {
    subjectLabel: '算数',
    icon: '📐',
    sections: FINAL_CHALLENGE_SANSU_SECTIONS,
    totalPages: 10,
    timeLimitMinutes: 50,
  },
  shakai: {
    subjectLabel: '社会',
    icon: '🗾',
    sections: FINAL_CHALLENGE_SHAKAI_SECTIONS,
    totalPages: 9,
    timeLimitMinutes: 30,
  },
  kokugo: {
    subjectLabel: '国語',
    icon: '📖',
    sections: FINAL_CHALLENGE_2024_KOKUGO_SECTIONS,
    totalPages: 13,
    timeLimitMinutes: 50,
  },
};

// 2022年度データの再エクスポート
export {
  FINAL_CHALLENGE_2022_RIKA_SECTIONS,
  FINAL_CHALLENGE_2022_SANSU_SECTIONS,
  FINAL_CHALLENGE_2022_SHAKAI_SECTIONS,
  FINAL_CHALLENGE_2022_KOKUGO_SECTIONS,
  FINAL_CHALLENGE_2022_DATA_BY_SUBJECT,
} from './final-challenge-2022-data';

import { FINAL_CHALLENGE_2022_DATA_BY_SUBJECT } from './final-challenge-2022-data';

export const TOTAL_PAGES = 7;

// 2023年度データの再エクスポート
export {
  FINAL_CHALLENGE_2023_RIKA_SECTIONS,
  FINAL_CHALLENGE_2023_SANSU_SECTIONS,
  FINAL_CHALLENGE_2023_SHAKAI_SECTIONS,
  FINAL_CHALLENGE_2023_DATA_BY_SUBJECT,
} from './final-challenge-2023-data';

import { FINAL_CHALLENGE_2023_DATA_BY_SUBJECT } from './final-challenge-2023-data';

// 2025年度・2026年度データの再エクスポート
export {
  FINAL_CHALLENGE_2025_RIKA_SECTIONS,
  FINAL_CHALLENGE_2025_SANSU_SECTIONS,
  FINAL_CHALLENGE_2025_SHAKAI_SECTIONS,
  FINAL_CHALLENGE_2025_KOKUGO_SECTIONS,
  FINAL_CHALLENGE_2025_DATA_BY_SUBJECT,
} from "./final-challenge-2025-data";

export {
  FINAL_CHALLENGE_2026_RIKA_SECTIONS,
  FINAL_CHALLENGE_2026_SANSU_SECTIONS,
  FINAL_CHALLENGE_2026_SHAKAI_SECTIONS,
  FINAL_CHALLENGE_2026_KOKUGO_SECTIONS,
  FINAL_CHALLENGE_2026_DATA_BY_SUBJECT,
} from "./final-challenge-2026-data";

import { FINAL_CHALLENGE_2025_DATA_BY_SUBJECT } from "./final-challenge-2025-data";
import { FINAL_CHALLENGE_2026_DATA_BY_SUBJECT } from "./final-challenge-2026-data";
import { FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2026-1a";
import { FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2026-1b";
import { FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2026-1c";
import { FINAL_CHALLENGE_KANTOGAKUIN_2025_1A_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2025-1a";
import { FINAL_CHALLENGE_KANTOGAKUIN_2025_1B_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2025-1b";
import { FINAL_CHALLENGE_KANTOGAKUIN_2025_1C_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2025-1c";
import { FINAL_CHALLENGE_KANTOGAKUIN_2024_1A_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2024-1a";
import { FINAL_CHALLENGE_KANTOGAKUIN_2024_1B_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2024-1b";
import { FINAL_CHALLENGE_KANTOGAKUIN_2024_1C_DATA_BY_SUBJECT } from "./final-challenge-kantogakuin-2024-1c";

export {
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_SANSU_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_SHAKAI_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_RIKA_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_KOKUGO_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_DATA_BY_SUBJECT,
} from "./final-challenge-kantogakuin-2026-1a";

export {
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_SANSU_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_KOKUGO_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_DATA_BY_SUBJECT,
} from "./final-challenge-kantogakuin-2026-1b";

export {
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_SANSU_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_SHAKAI_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_RIKA_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_KOKUGO_SECTIONS,
  FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_DATA_BY_SUBJECT,
} from "./final-challenge-kantogakuin-2026-1c";

export type ExamSchoolId = 'yasuda' | 'kantogakuin';
export type SchoolId = ExamSchoolId;
export type YasudaExamYear = 2026 | 2025 | 2024 | 2023 | 2022;
export type KantoGakuinExamKey =
  | 'kantogakuin-2026-1a'
  | 'kantogakuin-2026-1b'
  | 'kantogakuin-2026-1c'
  | 'kantogakuin-2025-1a'
  | 'kantogakuin-2025-1b'
  | 'kantogakuin-2025-1c'
  | 'kantogakuin-2024-1a'
  | 'kantogakuin-2024-1b'
  | 'kantogakuin-2024-1c';
export type ExamYear = YasudaExamYear | KantoGakuinExamKey;

export interface SubjectChallengeData {
  subjectLabel: string;
  icon: string;
  sections: ChallengeSection[];
  totalPages: number;
  timeLimitMinutes: number;
}

export interface ExamMeta {
  key: ExamYear;
  schoolId: ExamSchoolId;
  schoolName: string;
  shortSchoolName: string;
  yearNumber: number;
  sessionLabel: string;
  displayLabel: string;
  shortLabel: string;
  availableSubjects: Subject[];
}

export const EXAM_SCHOOLS: {
  id: ExamSchoolId;
  name: string;
  shortName: string;
  years: ExamYear[];
}[] = [
  {
    id: 'yasuda',
    name: '安田学園中学校',
    shortName: '安田学園',
    years: [2026, 2025, 2024, 2023, 2022],
  },
  {
    id: 'kantogakuin',
    name: '関東学院中学校',
    shortName: '関東学院',
    years: [
      'kantogakuin-2026-1a',
      'kantogakuin-2026-1b',
      'kantogakuin-2026-1c',
      'kantogakuin-2025-1a',
      'kantogakuin-2025-1b',
      'kantogakuin-2025-1c',
      'kantogakuin-2024-1a',
      'kantogakuin-2024-1b',
      'kantogakuin-2024-1c',
    ],
  },
];

export const EXAM_META_BY_KEY: Record<ExamYear, ExamMeta> = {
  2026: {
    key: 2026,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2026,
    sessionLabel: '',
    displayLabel: '2026年度',
    shortLabel: '2026年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  2025: {
    key: 2025,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2025,
    sessionLabel: '',
    displayLabel: '2025年度',
    shortLabel: '2025年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  2024: {
    key: 2024,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2024,
    sessionLabel: '',
    displayLabel: '2024年度',
    shortLabel: '2024年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  2023: {
    key: 2023,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2023,
    sessionLabel: '',
    displayLabel: '2023年度',
    shortLabel: '2023年度',
    availableSubjects: ['rika', 'sansu', 'shakai'],
  },
  2022: {
    key: 2022,
    schoolId: 'yasuda',
    schoolName: '安田学園中学校',
    shortSchoolName: '安田学園',
    yearNumber: 2022,
    sessionLabel: '',
    displayLabel: '2022年度',
    shortLabel: '2022年度',
    availableSubjects: ['rika', 'sansu', 'shakai', 'kokugo'],
  },
  'kantogakuin-2026-1a': {
    key: 'kantogakuin-2026-1a',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2026,
    sessionLabel: '一期A',
    displayLabel: '2026年度 一期A',
    shortLabel: '2026 一期A',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2026-1b': {
    key: 'kantogakuin-2026-1b',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2026,
    sessionLabel: '一期B',
    displayLabel: '2026年度 一期B',
    shortLabel: '2026 一期B',
    availableSubjects: ['sansu', 'kokugo'],
  },
  'kantogakuin-2026-1c': {
    key: 'kantogakuin-2026-1c',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2026,
    sessionLabel: '一期C',
    displayLabel: '2026年度 一期C',
    shortLabel: '2026 一期C',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2025-1a': {
    key: 'kantogakuin-2025-1a',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2025,
    sessionLabel: '一期A',
    displayLabel: '2025年度 一期A',
    shortLabel: '2025 一期A',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2025-1b': {
    key: 'kantogakuin-2025-1b',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2025,
    sessionLabel: '一期B',
    displayLabel: '2025年度 一期B',
    shortLabel: '2025 一期B',
    availableSubjects: ['sansu', 'kokugo'],
  },
  'kantogakuin-2025-1c': {
    key: 'kantogakuin-2025-1c',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2025,
    sessionLabel: '一期C',
    displayLabel: '2025年度 一期C',
    shortLabel: '2025 一期C',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2024-1a': {
    key: 'kantogakuin-2024-1a',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2024,
    sessionLabel: '一期A',
    displayLabel: '2024年度 一期A',
    shortLabel: '2024 一期A',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
  'kantogakuin-2024-1b': {
    key: 'kantogakuin-2024-1b',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2024,
    sessionLabel: '一期B',
    displayLabel: '2024年度 一期B',
    shortLabel: '2024 一期B',
    availableSubjects: ['sansu', 'kokugo'],
  },
  'kantogakuin-2024-1c': {
    key: 'kantogakuin-2024-1c',
    schoolId: 'kantogakuin',
    schoolName: '関東学院中学校',
    shortSchoolName: '関東学院',
    yearNumber: 2024,
    sessionLabel: '一期C',
    displayLabel: '2024年度 一期C',
    shortLabel: '2024 一期C',
    availableSubjects: ['sansu', 'shakai', 'rika', 'kokugo'],
  },
};

export function getExamMeta(year: ExamYear): ExamMeta {
  return EXAM_META_BY_KEY[year] || EXAM_META_BY_KEY[2024];
}

export function parseExamYearParam(raw: string | null): ExamYear {
  if (!raw) return 2024;
  if (raw in EXAM_META_BY_KEY) {
    const num = Number(raw);
    if (!Number.isNaN(num) && num in EXAM_META_BY_KEY) {
      return num as YasudaExamYear;
    }
    return raw as KantoGakuinExamKey;
  }
  return 2024;
}

export function formatExamId(year: ExamYear, subject: Subject): string {
  if (typeof year === 'string') {
    return `${year}-${subject}`;
  }
  return `yasuda-${year}-${subject}`;
}

export function formatExamIdLabel(examId: string): string {
  for (const meta of Object.values(EXAM_META_BY_KEY)) {
    if (typeof meta.key === 'string' && examId.includes(meta.key)) {
      return `${meta.shortSchoolName} ${meta.displayLabel}`;
    }
  }
  const match = examId.match(/202\d/);
  return match ? `${match[0]}年度` : '2024年度';
}

export const SUPPORTED_EXAM_YEARS: ExamYear[] = [
  2026,
  2025,
  2024,
  2023,
  2022,
  'kantogakuin-2026-1a',
  'kantogakuin-2026-1b',
  'kantogakuin-2026-1c',
  'kantogakuin-2025-1a',
  'kantogakuin-2025-1b',
  'kantogakuin-2025-1c',
  'kantogakuin-2024-1a',
  'kantogakuin-2024-1b',
  'kantogakuin-2024-1c',
];

export const FINAL_CHALLENGE_DATA_BY_YEAR_AND_SUBJECT: Record<
  ExamYear,
  Partial<Record<Subject, SubjectChallengeData>>
> = {
  2026: FINAL_CHALLENGE_2026_DATA_BY_SUBJECT,
  2025: FINAL_CHALLENGE_2025_DATA_BY_SUBJECT,
  2024: FINAL_CHALLENGE_DATA_BY_SUBJECT,
  2023: FINAL_CHALLENGE_2023_DATA_BY_SUBJECT,
  2022: FINAL_CHALLENGE_2022_DATA_BY_SUBJECT,
  'kantogakuin-2026-1a': FINAL_CHALLENGE_KANTOGAKUIN_2026_1A_DATA_BY_SUBJECT,
  'kantogakuin-2026-1b': FINAL_CHALLENGE_KANTOGAKUIN_2026_1B_DATA_BY_SUBJECT,
  'kantogakuin-2026-1c': FINAL_CHALLENGE_KANTOGAKUIN_2026_1C_DATA_BY_SUBJECT,
  'kantogakuin-2025-1a': FINAL_CHALLENGE_KANTOGAKUIN_2025_1A_DATA_BY_SUBJECT,
  'kantogakuin-2025-1b': FINAL_CHALLENGE_KANTOGAKUIN_2025_1B_DATA_BY_SUBJECT,
  'kantogakuin-2025-1c': FINAL_CHALLENGE_KANTOGAKUIN_2025_1C_DATA_BY_SUBJECT,
  'kantogakuin-2024-1a': FINAL_CHALLENGE_KANTOGAKUIN_2024_1A_DATA_BY_SUBJECT,
  'kantogakuin-2024-1b': FINAL_CHALLENGE_KANTOGAKUIN_2024_1B_DATA_BY_SUBJECT,
  'kantogakuin-2024-1c': FINAL_CHALLENGE_KANTOGAKUIN_2024_1C_DATA_BY_SUBJECT,
};

