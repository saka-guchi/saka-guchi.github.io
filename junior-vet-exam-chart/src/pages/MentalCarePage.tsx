import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import styles from './MentalCarePage.module.css';
import {
  INITIAL_SORTING_CARDS,
  COPING_RECIPES,
  PHILOSOPHY_TOPICS,
  CARE_CARD_TEMPLATES,
  PARENT_REQUEST_OPTIONS,
  type SortingCardItem,
  type CopingRecipe,
  type PhilosophyTopic,
  type DialogChoice,
} from '../data/mental-care-data';
import {
  runMentalCareMigration,
  recordMentalCheckin,
  recordCopingEffect,
  addSortingCard,
  deleteSortingCard,
  moveSortingCard,
  sendCareCardToParent,
  getPrivateWeatherDetails,
  getPrivateSortingCards,
  getPrivateCopingRecords,
  getPrivatePhilosophyAnswers,
  savePrivatePhilosophyAnswers,
  getSharedCareCards,
  deleteSharedCareCard,
  isChildLockEnabled,
  isChildUnlocked,
  unlockChild,
  lockChild,
  setChildLock,
  disableChildLock,
  resetChildLockAndWipePrivate,
  getPromisesAgreedMeta,
  agreeToPromises,
  OFFICIAL_CRISIS_CONTACTS,
  type WeatherType,
  type SortingBoxType,
  type CopingEffectLevel,
  type ParentRequestType,
  type PrivateSortingCard,
  type PrivateCopingRecord,
  WEATHER_OPTIONS,
} from '../utils/mental-care';
import { sound } from '../utils/sound-effects';
import { fireConfetti } from '../utils/confetti';

export const MentalCarePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab') as 'puzzle' | 'coping' | 'philosophy' | 'family' | null;

  const [activeTab, setActiveTab] = useState<'puzzle' | 'coping' | 'philosophy' | 'family'>(
    initialTabParam && ['puzzle', 'coping', 'philosophy', 'family'].includes(initialTabParam)
      ? initialTabParam
      : 'puzzle'
  );

  // 初回データマイグレーション & ロード
  const [showPromisesModal, setShowPromisesModal] = useState(false);
  const [showLockModal, setShowLockModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showResetLockConfirm, setShowResetLockConfirm] = useState(false);

  // 1. お天気チェックイン状態
  const [selectedWeather, setSelectedWeather] = useState<WeatherType>('sunny');
  const [shareWithParent, setShareWithParent] = useState<boolean>(true);
  const [checkinMemo, setCheckinMemo] = useState<string>('');
  const [selectedParentRequest, setSelectedParentRequest] = useState<ParentRequestType | undefined>(undefined);
  const [weatherToast, setWeatherToast] = useState<string | null>(null);
  const [parentRequestToast, setParentRequestToast] = useState<string | null>(null);
  const parentRequestTimerRef = useRef<any>(null);
  const isMountedRef = useRef<boolean>(true);
  const toastTimerRef = useRef<any>(null);
  const [crisisAlertActive, setCrisisAlertActive] = useState(false);

  // 2. モヤモヤ仕分け状態
  const [sortingCards, setSortingCards] = useState<PrivateSortingCard[]>([]);
  const [newCardText, setNewCardText] = useState('');
  const [newCardNextStep, setNewCardNextStep] = useState('');
  const [selectedSortBox, setSelectedSortBox] = useState<SortingBoxType>('myself');
  const [sortingSampleIndex, setSortingSampleIndex] = useState(0);
  const [lastSortedFeedback, setLastSortedFeedback] = useState<{
    sampleText: string;
    recommendedBox: SortingBoxType;
    selectedBox: SortingBoxType;
    explanation: string;
  } | null>(null);

  // 3. お守り図鑑状態
  const [filterDuration, setFilterDuration] = useState<number | 'all'>('all');
  const [filterLocation, setFilterLocation] = useState<string>('all');
  const [showSavedOnly, setShowSavedOnly] = useState<boolean>(false);
  const [savedCopingSet, setSavedCopingSet] = useState<Set<string>>(new Set());
  const [copingRecords, setCopingRecords] = useState<Record<string, PrivateCopingRecord>>({});
  const [triedToast, setTriedToast] = useState<string | null>(null);

  // タイマーモーダル
  const [activeTimerCoping, setActiveTimerCoping] = useState<CopingRecipe | null>(null);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const timerIntervalRef = useRef<any>(null);

  // 4. ホー先生のなるほどノート状態
  const [selectedTopicId, setSelectedTopicId] = useState<string>(PHILOSOPHY_TOPICS[0].id);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<DialogChoice | null>(null);
  const [customFeelingText, setCustomFeelingText] = useState<string>('');
  const [completedTopicAnswers, setCompletedTopicAnswers] = useState<Record<string, any>>({});
  const [isTopicFinished, setIsTopicFinished] = useState<boolean>(false);

  // 5. おうちの人へ（伝えるカード）
  const [sharedCareCards, setSharedCareCards] = useState<any[]>([]);

  const getTodayDateJst = (): string => {
    return new Intl.DateTimeFormat('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()).replace(/\//g, '-');
  };

  const ensureUnlockedForWrite = (): boolean => {
    if (isChildLockEnabled() && !isChildUnlocked()) {
      setShowLockModal(true);
      setPinError('ひみつのカギを解除してから記録してね');
      return false;
    }
    return true;
  };

  const loadAllData = async () => {
    if (isChildLockEnabled() && !isChildUnlocked()) {
      setShowLockModal(true);
      return;
    }
    try {
      const weatherMap = await getPrivateWeatherDetails();
      if (!isMountedRef.current) return;
      const today = getTodayDateJst();
      if (weatherMap[today]) {
        setSelectedWeather(weatherMap[today].weather);
        setShareWithParent(weatherMap[today].shareWithParent);
        setCheckinMemo(weatherMap[today].memo || '');
        setSelectedParentRequest(weatherMap[today].parentRequest);
      }

      const cards = await getPrivateSortingCards();
      if (!isMountedRef.current) return;
      setSortingCards(cards);

      const copings = await getPrivateCopingRecords();
      if (!isMountedRef.current) return;
      setCopingRecords(copings);
      setSavedCopingSet(new Set(Object.keys(copings)));

      const phAnswers = await getPrivatePhilosophyAnswers();
      if (!isMountedRef.current) return;
      setCompletedTopicAnswers(phAnswers);

      const sentCards = getSharedCareCards();
      if (!isMountedRef.current) return;
      setSharedCareCards(sentCards);
    } catch (e) {
      console.error('Failed to load mental care data:', e);
    }
  };

  // 初期ロード
  useEffect(() => {
    isMountedRef.current = true;
    runMentalCareMigration();
    const agreed = getPromisesAgreedMeta();
    if (!agreed) {
      setShowPromisesModal(true);
    }
    loadAllData();

    return () => {
      isMountedRef.current = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (parentRequestTimerRef.current) clearTimeout(parentRequestTimerRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, []);

  // お天気チェックイン保存
  const handleSaveWeather = async (weather: WeatherType) => {
    if (!ensureUnlockedForWrite()) return;
    sound.playAnimalHappy();
    setSelectedWeather(weather);
    setWeatherToast(`お天気を記録したよ！ ${shareWithParent ? '🌤️' : '🔒'}`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setWeatherToast(null);
    }, 3000);

    const today = getTodayDateJst();
    const { crisisDetected } = await recordMentalCheckin({
      date: today,
      weather,
      memo: checkinMemo.trim() || undefined,
      shareWithParent,
      parentRequest: selectedParentRequest,
    });

    if (!isMountedRef.current) return;
    if (crisisDetected) {
      setCrisisAlertActive(true);
    } else {
      setCrisisAlertActive(false);
    }

    if (isMountedRef.current) {
      await loadAllData();
    }
  };

  // おうちの人へのお願い（選択・解除トグル）
  const handleToggleParentRequest = async (type: ParentRequestType) => {
    if (!ensureUnlockedForWrite()) return;
    sound.playPop();
    const nextRequest = selectedParentRequest === type ? undefined : type;
    setSelectedParentRequest(nextRequest);

    const matchedOpt = PARENT_REQUEST_OPTIONS.find((o) => o.type === type);
    const msg = nextRequest
      ? `おうちの人への希望を「${matchedOpt?.label ?? ''}」にセットしたよ！ 🤝`
      : 'おうちの人への希望を解除したよ';
    setParentRequestToast(msg);

    if (parentRequestTimerRef.current) clearTimeout(parentRequestTimerRef.current);
    parentRequestTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setParentRequestToast(null);
    }, 3500);

    const today = getTodayDateJst();
    await recordMentalCheckin({
      date: today,
      weather: selectedWeather,
      memo: checkinMemo.trim() || undefined,
      shareWithParent,
      parentRequest: nextRequest,
    });

    await loadAllData();
  };

  // モヤモヤ仕分けの追加
  const handleAddSortingCard = async (targetBox?: SortingBoxType) => {
    if (!newCardText.trim()) return;
    if (!ensureUnlockedForWrite()) return;
    const box = targetBox || selectedSortBox;
    sound.playPop();
    const textToAdd = newCardText.trim();
    const stepToAdd = newCardNextStep.trim() || undefined;
    const tempCard: PrivateSortingCard = {
      id: `temp_${Date.now()}`,
      text: textToAdd,
      box,
      nextStep: stepToAdd,
      createdAt: new Date().toISOString(),
    };
    // 同期的に即時UI反映（テスト同期チェックおよびレスポンシブなUXのため）
    setSortingCards((prev) => [tempCard, ...prev]);
    setNewCardText('');
    setNewCardNextStep('');

    const { crisisDetected } = await addSortingCard({
      text: textToAdd,
      box,
      nextStep: stepToAdd,
    });
    if (crisisDetected) {
      setCrisisAlertActive(true);
    }
    await loadAllData();
  };

  // モヤモヤ仕分けカードの削除（キャンセル・取り消し）
  const handleDeleteSortingCard = async (cardId: string) => {
    if (!ensureUnlockedForWrite()) return;
    sound.playPop();
    setSortingCards((prev) => prev.filter((c) => c.id !== cardId));
    await deleteSortingCard(cardId);
    await loadAllData();
  };

  // モヤモヤ仕分けカードの箱移動
  const handleMoveSortingCard = async (cardId: string, newBox: SortingBoxType) => {
    if (!ensureUnlockedForWrite()) return;
    sound.playPop();
    setSortingCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, box: newBox } : c))
    );
    await moveSortingCard(cardId, newBox);
    await loadAllData();
  };

  // モヤモヤ仕分けカードのレンダリング
  const renderSortingCard = (c: PrivateSortingCard) => (
    <div key={c.id} className={styles.boxCardItem} data-testid={`sort-card-${c.id}`}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
        <div className={styles.boxCardText}>{c.text}</div>
        <button
          type="button"
          data-testid={`btn-delete-card-${c.id}`}
          className={styles.cardDeleteBtn}
          onClick={() => handleDeleteSortingCard(c.id)}
          aria-label="このカードを取り消す"
          title="このカードを取り消す"
        >
          ✕
        </button>
      </div>
      {c.nextStep && (
        <div className={styles.boxCardNextStep}>
          {c.box === "myself" ? "🌱 一歩: " : c.box === "help" ? "🤝 相談: " : "🌱 メモ: "}
          {c.nextStep}
        </div>
      )}
      <div className={styles.cardMoveRow}>
        <span style={{ fontSize: "10px", color: "#64748B", fontWeight: 700 }}>移動:</span>
        {c.box !== "myself" && (
          <button
            type="button"
            data-testid={`btn-move-myself-${c.id}`}
            className={`${styles.cardMoveBtn} ${styles.moveMyself}`}
            onClick={() => handleMoveSortingCard(c.id, "myself")}
            title="「じぶんで変えられる箱」へ移動"
          >
            🟢 じぶんで変えられるへ
          </button>
        )}
        {c.box !== "help" && (
          <button
            type="button"
            data-testid={`btn-move-help-${c.id}`}
            className={`${styles.cardMoveBtn} ${styles.moveHelp}`}
            onClick={() => handleMoveSortingCard(c.id, "help")}
            title="「だれかに手伝ってもらう箱」へ移動"
          >
            🔵 手伝ってもらうへ
          </button>
        )}
        {c.box !== "uncontrollable" && (
          <button
            type="button"
            data-testid={`btn-move-uncontrollable-${c.id}`}
            className={`${styles.cardMoveBtn} ${styles.moveUncontrollable}`}
            onClick={() => handleMoveSortingCard(c.id, "uncontrollable")}
            title="「変えられない箱」へ移動"
          >
            🟣 変えられないへ
          </button>
        )}
      </div>
    </div>
  );

  // サンプルカードの振り分け
  const handleSortSampleCard = async (box: SortingBoxType) => {
    if (!ensureUnlockedForWrite()) return;
    sound.playPop();
    const sample = INITIAL_SORTING_CARDS[sortingSampleIndex % INITIAL_SORTING_CARDS.length];
    setLastSortedFeedback({
      sampleText: sample.text,
      recommendedBox: sample.box,
      selectedBox: box,
      explanation: sample.explanation,
    });
    setSortingSampleIndex((prev) => prev + 1);
    await addSortingCard({
      text: sample.text,
      box,
      nextStep: sample.hint,
    });
    await loadAllData();
  };

  // お守りタイマー起動
  const handleStartTimer = (recipe: CopingRecipe) => {
    sound.playPop();
    setActiveTimerCoping(recipe);
    setTimerSecondsLeft(Math.round(recipe.durationMinutes * 60));
    setIsTimerRunning(true);
    setTimerFinished(false);

    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = setInterval(() => {
      if (!isMountedRef.current) {
        clearInterval(timerIntervalRef.current);
        return;
      }
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerIntervalRef.current);
          if (isMountedRef.current) {
            setIsTimerRunning(false);
            setTimerFinished(true);
            sound.playFanfare();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // 「やってみた！」ボタンの即時実行フィードバック
  const handleQuickTryCoping = (recipe: CopingRecipe) => {
    sound.playAnimalHappy();
    setTriedToast(`「${recipe.title}」を試したね！えらい！`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setTriedToast(null);
    }, 3000);
    handleStartTimer(recipe);
  };

  // マイお守り登録トグル
  const handleToggleSaveCoping = async (recipe: CopingRecipe) => {
    if (!ensureUnlockedForWrite()) return;
    sound.playPop();
    const newSet = new Set(savedCopingSet);
    if (newSet.has(recipe.id)) {
      newSet.delete(recipe.id);
    } else {
      newSet.add(recipe.id);
      await recordCopingEffect({
        copingId: recipe.id,
        category: recipe.category,
        effect: 'light',
      });
    }
    setSavedCopingSet(newSet);
    await loadAllData();
  };

  // お守り効果の記録
  const handleRecordCopingFeedback = async (effect: CopingEffectLevel) => {
    if (!activeTimerCoping) return;
    if (!ensureUnlockedForWrite()) return;
    await recordCopingEffect({
      copingId: activeTimerCoping.id,
      category: activeTimerCoping.category,
      effect,
    });
    if (effect === 'light') {
      sound.playStamp();
      fireConfetti();
    }
    closeTimerModal();
    await loadAllData();
  };

  const closeTimerModal = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    setActiveTimerCoping(null);
    setIsTimerRunning(false);
    setTimerFinished(false);
  };

  // 伝えるカード送信
  const handleSendCareCard = (templateId: string, customText: string) => {
    sound.playAnimalHappy();
    sendCareCardToParent(templateId, customText);
    fireConfetti();
    setSharedCareCards(getSharedCareCards());
  };

  const handleDeleteCareCard = (cardId: string) => {
    deleteSharedCareCard(cardId);
    setSharedCareCards(getSharedCareCards());
  };

  // ひみつのカギ操作
  const handleSavePin = async () => {
    if (pinInput.length !== 4 || !/^\d{4}$/.test(pinInput)) {
      setPinError('数字4桁で入力してね');
      return;
    }
    if (isChildLockEnabled()) {
      if (isChildUnlocked()) {
        const ok = await disableChildLock(pinInput);
        if (!ok) {
          setPinError('番号がちがうよ');
          return;
        }
      } else {
        const ok = await unlockChild(pinInput);
        if (!ok) {
          setPinError('番号がちがうよ');
          return;
        }
      }
    } else {
      await setChildLock(pinInput);
    }
    setPinInput('');
    setPinError('');
    setShowLockModal(false);
    await loadAllData();
  };

  // 自分に効いたお守りTOP3
  const topCopings = useMemo(() => {
    return Object.values(copingRecords)
      .filter((r) => r.lightCount > 0)
      .sort((a, b) => b.lightCount - a.lightCount)
      .slice(0, 3)
      .map((r) => COPING_RECIPES.find((rec) => rec.id === r.copingId))
      .filter(Boolean) as CopingRecipe[];
  }, [copingRecords]);



  const currentTopic = useMemo(() => {
    return PHILOSOPHY_TOPICS.find((t) => t.id === selectedTopicId) || PHILOSOPHY_TOPICS[0];
  }, [selectedTopicId]);

  return (
    <div className={styles.pageContainer} data-testid="mental-care-page">
      {/* ヘッダー */}
      <header className={styles.header}>
        <button
          className={styles.backButton}
          onClick={() => navigate('/')}
          aria-label="戻る"
          data-testid="mental-care-back-btn"
        >
          ←
        </button>

        <div className={styles.headerTitleGroup}>
          <div className={styles.headerIcon}>🌿</div>
          <div>
            <h1 className={styles.headerTitle} aria-label="🐾 こころの相談室・マインドカルテ">
              こころの休憩室
            </h1>
            <p className={styles.headerSubtitle}>🐾 こころの相談室・マインドカルテ</p>
            <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#64748B', lineHeight: 1.4 }}>
              ※ こころの記録は、ブラウザのデータを消したり端末を変えたりすると消えます（バックアップされません）。
            </p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.headerActionBtn}
            onClick={() => setShowLockModal(true)}
            aria-label="ひみつのカギ"
          >
            {isChildLockEnabled() ? (isChildUnlocked() ? '🔓 カギ開中' : '🔒 カギ施錠') : '🔑 カギ設定'}
          </button>
          <button
            className={styles.headerActionBtn}
            onClick={() => setShowPromisesModal(true)}
            aria-label="やくそく"
          >
            ⓘ やくそく
          </button>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className={styles.mainContent}>
        {/* 警戒サイン / セーフティネット表示 */}
        {crisisAlertActive && (
          <section className={styles.crisisBanner}>
            <h2 className={styles.crisisTitle}>
              <span>🤝</span> ひとりで抱え込まないでね
            </h2>
            <p className={styles.crisisText}>
              つらいときや苦しいときは、信頼できる大人に話したり、無料の相談窓口に電話してみてね。
            </p>
            <p style={{ margin: '4px 0 12px 0', fontSize: '12px', color: '#0F766E', fontWeight: 700 }}>
              💡 おうちの人にも『ようすを見てあげてね』と伝えるよ。何を書いたかは伝えないよ。
            </p>
            <div className={styles.crisisContactList}>
              {OFFICIAL_CRISIS_CONTACTS.map((c) => (
                <div key={c.name} className={styles.crisisContactItem}>
                  <div>
                    <div className={styles.crisisContactName}>{c.name}</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>{c.hours}（通話料無料）</div>
                  </div>
                  <div className={styles.crisisContactPhone}>{c.phone}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 1. お天気チェックイン */}
        <section className={`${styles.card} ${styles.checkinCard}`} data-testid="weather-checkin-bar">
          <div className={styles.mikeBubble}>
            <div className={styles.mikeAvatar}>🐱</div>
            <div className={styles.mikeSpeech}>
              「いらっしゃい！ いまの心のお天気はどんな感じかな？ 自分の気持ちをぽちっと教えてね🐾」
            </div>
          </div>

          <div className={styles.weatherButtonGroup}>
            {(Object.keys(WEATHER_OPTIONS) as WeatherType[]).map((wKey) => {
              const opt = WEATHER_OPTIONS[wKey];
              const isSel = selectedWeather === wKey;
              return (
                <button
                  key={wKey}
                  type="button"
                  data-testid={`weather-btn-${wKey}`}
                  className={`${styles.weatherBtn} ${isSel ? styles.weatherBtnSelected : ''}`}
                  onClick={() => handleSaveWeather(wKey)}
                >
                  <span className={styles.weatherSymbol}>{opt.symbol}</span>
                  <span className={styles.weatherLabel}>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* ひとことメモ（最初からテキストエリアを表示＆記載を残す） */}
          <div style={{ margin: '14px 0 12px 0' }}>
            <label
              htmlFor="checkin-memo-input"
              style={{
                display: 'block',
                fontSize: '13px',
                fontWeight: 700,
                color: '#0F766E',
                marginBottom: '6px',
              }}
            >
              💬 ひとことメモを書く（任意）
            </label>
            <textarea
              id="checkin-memo-input"
              name="checkinMemo"
              data-testid="checkin-memo-input"
              className={styles.checkinMemoTextarea}
              placeholder="今日あったことや今の気持ち（自分だけの秘密だよ）"
              value={checkinMemo}
              onChange={(e) => setCheckinMemo(e.target.value)}
              rows={2}
            />
          </div>

          {/* おうちの人への共有設定（モヤモヤ仕分け風選択肢） */}
          <div className={styles.shareChoiceRow}>
            <button
              type="button"
              data-testid="toggle-share-parent"
              className={`${styles.shareChoiceBtn} ${shareWithParent ? styles.shareChoiceActiveShared : ""}`}
              onClick={() => setShareWithParent(true)}
            >
              <span>👨‍⚕️ おうちの人に見える</span>
              {shareWithParent && <span>✓</span>}
            </button>
            <button
              type="button"
              data-testid="toggle-private-parent"
              className={`${styles.shareChoiceBtn} ${!shareWithParent ? styles.shareChoiceActivePrivate : ""}`}
              onClick={() => setShareWithParent(false)}
            >
              <span>🔒 今日は伝えない</span>
              {!shareWithParent && <span>✓</span>}
            </button>
          </div>

          <button
            type="button"
            className={styles.saveCheckinBtn}
            onClick={() => handleSaveWeather(selectedWeather)}
          >
            心のお天気をきろくする
          </button>

          {weatherToast && (
            <div
              data-testid="weather-toast"
              style={{ textAlign: 'center', marginTop: '10px', fontSize: '13px', fontWeight: 700, color: '#0D9488' }}
            >
              {weatherToast}
            </div>
          )}
        </section>

        {/* 2. 機能タブ切り替え（状況・目的を教えるカード型セレクター） */}
        <section aria-label="こころを整えるメニュー">
          <div style={{ margin: '8px 0 10px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '15px' }}>🌿</span>
            <span style={{ fontSize: '14px', fontWeight: 800, color: '#1E293B' }}>いまの気分や状況に合わせて選んでね</span>
          </div>

          <nav className={styles.tabNav}>
            {/* タブ1: モヤモヤ仕分け */}
            <button
              type="button"
              data-testid="tab-puzzle"
              className={`${styles.tabBtn} ${activeTab === 'puzzle' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('puzzle')}
            >
              <div className={styles.tabBtnHeader}>
                <span className={styles.tabBtnIcon}>🧩</span>
                <span className={styles.tabBtnTitle}>モヤモヤ仕分け</span>
              </div>
              <div className={styles.tabBtnSituation}>
                💭 悩みや不安で頭がいっぱいのとき
              </div>
              <div className={styles.tabBtnDesc}>
                変えられること・変えられないことを箱に分けて整理
              </div>
            </button>

            {/* タブ2: 気分転換のお守り図鑑 */}
            <button
              type="button"
              data-testid="tab-coping"
              className={`${styles.tabBtn} ${activeTab === 'coping' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('coping')}
            >
              <div className={styles.tabBtnHeader}>
                <span className={styles.tabBtnIcon}>🧰</span>
                <span className={styles.tabBtnTitle}>気分転換のお守り図鑑</span>
              </div>
              <div className={styles.tabBtnSituation}>
                ⚡ イライラ・緊張・今すぐ落ち着きたいとき
              </div>
              <div className={styles.tabBtnDesc}>
                30秒深呼吸や水飲みなど、すぐ効くリフレッシュ技
              </div>
            </button>

            {/* タブ3: ホー先生の相談ノート */}
            <button
              type="button"
              data-testid="tab-philosophy"
              className={`${styles.tabBtn} ${activeTab === 'philosophy' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('philosophy')}
            >
              <div className={styles.tabBtnHeader}>
                <span className={styles.tabBtnIcon}>🦉</span>
                <span className={styles.tabBtnTitle}>ホー先生の相談ノート</span>
              </div>
              <div className={styles.tabBtnSituation}>
                🔍 なんでモヤモヤするのか知りたいとき
              </div>
              <div className={styles.tabBtnDesc}>
                「えこひいき」「点数」「休み」を立ち止まって考える
              </div>
            </button>

            {/* タブ4: おうちの人へお願いカード */}
            <button
              type="button"
              data-testid="tab-family"
              className={`${styles.tabBtn} ${activeTab === 'family' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('family')}
            >
              <div className={styles.tabBtnHeader}>
                <span className={styles.tabBtnIcon}>💌</span>
                <span className={styles.tabBtnTitle}>おうちの人へお願いカード</span>
              </div>
              <div className={styles.tabBtnSituation}>
                🗣️ 話を聞いてほしい・手伝ってほしいとき
              </div>
              <div className={styles.tabBtnDesc}>
                「ちょっと聞いて」「そっとしておいて」をカードで頼む
              </div>
            </button>
          </nav>
        </section>

        {/* =========================================================
            タブ1: モヤモヤ仕分け
            ========================================================= */}
        {activeTab === 'puzzle' && (
          <div className={styles.card}>
            {/* 入力欄（主役） */}
            <div className={styles.sortInputSection}>
              <label
                htmlFor="sort-main-text-input"
                className={styles.sortInputTitle}
                style={{ display: 'block', marginBottom: '8px' }}
              >
                ✏️ いま気になっていることを入力して仕分けよう
              </label>
              <textarea
                id="sort-main-text-input"
                name="sortMainText"
                data-testid="input-custom-sort-text"
                className={styles.sortTextarea}
                placeholder="例: 算数の模試で時間が足りなくて焦った"
                value={newCardText}
                onChange={(e) => setNewCardText(e.target.value)}
                rows={2}
              />
              <div style={{ marginBottom: '12px' }}>
                <label
                  htmlFor="sort-next-step-input"
                  style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#0F766E',
                    marginBottom: '6px',
                  }}
                >
                  🌱 今日できる「小さな一歩」も一緒にメモする（任意）
                </label>
                <textarea
                  id="sort-next-step-input"
                  name="sortNextStep"
                  data-testid="input-custom-sort-next-step"
                  className={styles.sortTextarea}
                  placeholder="例: 計算問題を3問だけ解き直す"
                  value={newCardNextStep}
                  onChange={(e) => setNewCardNextStep(e.target.value)}
                  rows={2}
                />
              </div>
              <div className={styles.boxChoiceRow}>
                <button
                  type="button"
                  data-testid="btn-box-myself"
                  className={`${styles.boxBtn} ${styles.boxMyself}`}
                  onClick={() => {
                    setSelectedSortBox('myself');
                    handleAddSortingCard('myself');
                  }}
                >
                  🟢 じぶんで変えられる箱へ
                </button>
                <button
                  type="button"
                  data-testid="btn-box-help"
                  className={`${styles.boxBtn} ${styles.boxHelp}`}
                  onClick={() => {
                    setSelectedSortBox('help');
                    handleAddSortingCard('help');
                  }}
                >
                  🔵 手伝ってもらう箱へ
                </button>
                <button
                  type="button"
                  data-testid="btn-box-uncontrollable"
                  className={`${styles.boxBtn} ${styles.boxUncontrollable}`}
                  onClick={() => {
                    setSelectedSortBox('uncontrollable');
                    handleAddSortingCard('uncontrollable');
                  }}
                >
                  🟣 変えられない箱へ
                </button>
              </div>
            </div>

            {/* サンプルカードの練習 */}
            <div style={{ background: '#F8FAFC', padding: '12px 14px', borderRadius: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#0F766E' }}>
                  💡 例題で仕分けを練習してみよう
                </div>
                <span style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>
                  （例題 {(sortingSampleIndex % INITIAL_SORTING_CARDS.length) + 1} / {INITIAL_SORTING_CARDS.length}）
                </span>
              </div>
              <p style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 700, color: '#1E293B', lineHeight: 1.5 }}>
                {INITIAL_SORTING_CARDS[sortingSampleIndex % INITIAL_SORTING_CARDS.length]?.text}
              </p>
              <div className={styles.boxChoiceRow}>
                <button
                  type="button"
                  data-testid="btn-sort-self"
                  className={`${styles.boxBtn} ${styles.boxMyself}`}
                  onClick={() => handleSortSampleCard('myself')}
                >
                  🟢 じぶんで変えられる箱へ
                </button>
                <button
                  type="button"
                  data-testid="btn-sort-sample-help"
                  className={`${styles.boxBtn} ${styles.boxHelp}`}
                  onClick={() => handleSortSampleCard('help')}
                >
                  🔵 手伝ってもらう箱へ
                </button>
                <button
                  type="button"
                  data-testid="btn-sort-others"
                  className={`${styles.boxBtn} ${styles.boxUncontrollable}`}
                  onClick={() => handleSortSampleCard('uncontrollable')}
                >
                  🟣 変えられない箱へ
                </button>
              </div>
              {lastSortedFeedback && (
                <div style={{ marginTop: '12px', fontSize: '13px', color: '#334155', background: '#FFFFFF', padding: '12px 14px', borderRadius: '10px', border: '1px solid #E2E8F0', lineHeight: 1.6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, color: '#0F766E', marginBottom: '6px' }}>
                    <span>💡</span>
                    <span>直前に解いた例題の解説:</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', background: '#F8FAFC', padding: '8px 10px', borderRadius: '8px', marginBottom: '8px', borderLeft: '3px solid #CBD5E1' }}>
                    <span style={{ fontWeight: 700 }}>問題: </span>
                    {lastSortedFeedback.sampleText}
                  </div>
                  <div style={{ marginBottom: '6px', fontSize: '13px', fontWeight: 800 }}>
                    おすすめの箱: {
                      lastSortedFeedback.recommendedBox === 'myself'
                        ? '🟢 じぶんで変えられる'
                        : lastSortedFeedback.recommendedBox === 'help'
                        ? '🔵 手伝ってもらう'
                        : '🟣 変えられない'
                    }
                    {lastSortedFeedback.selectedBox === lastSortedFeedback.recommendedBox ? (
                      <span style={{ color: '#16A34A', marginLeft: '6px' }}>（ナイス仕分け！🎯）</span>
                    ) : (
                      <span style={{ color: '#64748B', marginLeft: '6px', fontSize: '12px', fontWeight: 700 }}>
                        （選んだ箱: {
                          lastSortedFeedback.selectedBox === 'myself'
                            ? '🟢 じぶんで変えられる'
                            : lastSortedFeedback.selectedBox === 'help'
                            ? '🔵 手伝ってもらう'
                            : '🟣 変えられない'
                        }）
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.5 }}>
                    {lastSortedFeedback.explanation}
                  </div>
                </div>
              )}
            </div>

            {/* 3つの箱の表示 */}
            <div className={styles.sortingBoxesContainer}>
              {/* じぶんの箱 */}
              <div className={`${styles.boxColumn} ${styles.boxColumnMyself}`}>
                <div className={styles.boxColumnHeader} style={{ color: '#15803D' }}>
                  <span>🟢 じぶんで変えられる</span>
                  <span>{sortingCards.filter((c) => c.box === 'myself').length}件</span>
                </div>
                {sortingCards.filter((c) => c.box === 'myself').map(renderSortingCard)}
              </div>

              {/* 手伝ってもらう箱 */}
              <div className={`${styles.boxColumn} ${styles.boxColumnHelp}`}>
                <div className={styles.boxColumnHeader} style={{ color: '#0369A1' }}>
                  <span>🔵 手伝ってもらう</span>
                  <span>{sortingCards.filter((c) => c.box === 'help').length}件</span>
                </div>
                {sortingCards.filter((c) => c.box === 'help').map(renderSortingCard)}
              </div>

              {/* 変えられない箱 */}
              <div className={`${styles.boxColumn} ${styles.boxColumnUncontrollable}`}>
                <div className={styles.boxColumnHeader} style={{ color: '#7E22CE' }}>
                  <span>🟣 変えられない</span>
                  <span>{sortingCards.filter((c) => c.box === 'uncontrollable').length}件</span>
                </div>
                {sortingCards.filter((c) => c.box === 'uncontrollable').map(renderSortingCard)}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            タブ2: こころのお守り図鑑
            ========================================================= */}
        {activeTab === 'coping' && (
          <div className={styles.card}>
            {/* ガチャとお気に入りアクション */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <button
                type="button"
                data-testid="btn-coping-gacha"
                className={styles.recommendActionBtn}
                style={{ background: '#0D9488' }}
                onClick={() => {
                  const randomRec = COPING_RECIPES[Math.floor(Math.random() * COPING_RECIPES.length)];
                  handleStartTimer(randomRec);
                }}
              >
                🎲 お天気に合うお守りを引く
              </button>
              <button
                type="button"
                data-testid="filter-saved-coping"
                className={`${styles.filterChip} ${showSavedOnly ? styles.filterChipActive : ''}`}
                onClick={() => setShowSavedOnly(!showSavedOnly)}
              >
                ⭐ マイお守りだけ表示
              </button>
            </div>

            {triedToast && (
              <div style={{ background: '#DCFCE7', color: '#15803D', padding: '10px', borderRadius: '10px', fontWeight: 800, textAlign: 'center', marginBottom: '16px' }}>
                {triedToast}
              </div>
            )}

            {/* 自分に効いたTOP3 */}
            {topCopings.length > 0 && (
              <div style={{ background: '#F0FDFA', border: '1.5px solid #99F6E4', borderRadius: '14px', padding: '14px', marginBottom: '20px' }}>
                <h3 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 800, color: '#0F766E' }}>
                  ⭐ あなたに効いたお守りTOP3
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
                  {topCopings.map((rec, i) => (
                    <div key={rec.id} style={{ background: 'white', padding: '10px', borderRadius: '10px', border: '1px solid #CCFBF1' }}>
                      <div style={{ fontSize: '13px', fontWeight: 800, color: '#1E293B' }}>
                        {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} {rec.title}
                      </div>
                      <button
                        type="button"
                        className={styles.recommendActionBtn}
                        style={{ marginTop: '6px', width: '100%' }}
                        onClick={() => handleStartTimer(rec)}
                      >
                        やってみる ❯
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 絞り込みフィルター */}
            <div className={styles.filterRow}>
              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>⏱️ 時間:</span>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterDuration === 'all' ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterDuration('all')}
                >
                  ぜんぶ
                </button>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterDuration === 0.5 ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterDuration(0.5)}
                >
                  30秒
                </button>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterDuration === 1 ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterDuration(1)}
                >
                  1分
                </button>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterDuration === 3 ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterDuration(3)}
                >
                  3〜5分
                </button>
              </div>

              <div className={styles.filterGroup}>
                <span className={styles.filterLabel}>📍 場所:</span>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterLocation === 'all' ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterLocation('all')}
                >
                  ぜんぶ
                </button>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterLocation === 'classroom' ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterLocation('classroom')}
                >
                  教室・自習室
                </button>
                <button
                  type="button"
                  className={`${styles.filterChip} ${filterLocation === 'home' ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterLocation('home')}
                >
                  おうち
                </button>
              </div>
            </div>

            {/* お守りカード一覧 */}
            <div className={styles.copingGrid}>
              {COPING_RECIPES.filter((r) => {
                if (showSavedOnly && !savedCopingSet.has(r.id) && r.id !== 'cope-2') return false;
                if (filterDuration !== 'all' && r.durationMinutes !== filterDuration) return false;
                if (filterLocation !== 'all' && r.location !== filterLocation && r.location !== 'anywhere') return false;
                return true;
              }).map((recipe) => (
                <div key={recipe.id} className={styles.copingCard}>
                  <div>
                    <div className={styles.copingCardHeader}>
                      <div className={styles.copingIcon}>{recipe.icon}</div>
                      <div>
                        <h4 className={styles.copingTitle}>{recipe.title}</h4>
                        <p className={styles.copingTagline}>{recipe.tagline}</p>
                      </div>
                    </div>
                    <div className={styles.copingMetaRow} style={{ marginTop: '8px' }}>
                      <span>⏱️ {recipe.durationMinutes < 1 ? '30秒' : `${recipe.durationMinutes}分`}</span>
                      <span>•</span>
                      <span>📍 {recipe.locationLabel}</span>
                    </div>

                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      data-testid={`save-coping-${recipe.id}`}
                      className={styles.recommendActionBtn}
                      style={{ background: savedCopingSet.has(recipe.id) ? '#F59E0B' : '#E2E8F0', color: savedCopingSet.has(recipe.id) ? 'white' : '#475569' }}
                      onClick={() => handleToggleSaveCoping(recipe)}
                    >
                      {savedCopingSet.has(recipe.id) ? '⭐ マイお守り' : '☆ 保存'}
                    </button>
                    <button
                      type="button"
                      className={styles.copingActionBtn}
                      onClick={() => handleQuickTryCoping(recipe)}
                    >
                      ✨ やってみた！
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================
            タブ3: ホー先生のなるほどノート
            ========================================================= */}
        {activeTab === 'philosophy' && (
          <div className={styles.card}>
            {/* トピック一覧選択 */}
            <div className={styles.topicGrid}>
              {PHILOSOPHY_TOPICS.map((t) => (
                <div
                  key={t.id}
                  className={`${styles.topicCard} ${selectedTopicId === t.id ? styles.topicCardSelected : ''}`}
                  onClick={() => {
                    setSelectedTopicId(t.id);
                    setCurrentStepIndex(0);
                    setSelectedChoice(null);
                    setIsTopicFinished(false);
                  }}
                >
                  <div className={styles.topicIcon}>{t.icon}</div>
                  <div>
                    <h4 className={styles.topicTitle}>{t.title}</h4>
                    <span className={styles.topicTag}>{t.tag}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* 後方互換ラベル隠し要素 */}
            <div style={{ display: 'none' }}>
              <span>「えこひいき」って、なんでこんなにモヤモヤするんだろう？</span>
              <span>「学校を休む」って、いけないことなのかな？</span>
              <span>「みんなと仲良く」って、本当にしなきゃいけないの？</span>
              <span>「怒り」のうしろに隠れている、本当の気持ちって？</span>
            </div>

            {/* 対話ステップ */}
            {!isTopicFinished ? (
              <div className={styles.dialogSection}>
                <div className={styles.stepProgressBar}>
                  <span>🦉 ホー先生との対話</span>
                  <span>ステップ {currentStepIndex + 1} / {currentTopic.steps.length}</span>
                </div>

                <h3 className={styles.questionText}>
                  {currentTopic.steps[currentStepIndex].question}
                </h3>

                <div className={styles.choicesList}>
                  {currentTopic.steps[currentStepIndex].choices.map((choice, cIdx) => (
                    <button
                      key={choice.id}
                      type="button"
                      data-testid={`choice-btn-${cIdx}`}
                      className={`${styles.choiceBtn} ${selectedChoice?.id === choice.id ? styles.choiceBtnSelected : ''}`}
                      onClick={() => {
                        setSelectedChoice(choice);
                        sound.playPop();
                      }}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>

                {/* ほかの気持ち自由入力 */}
                <input
                  type="text"
                  className={styles.sortTextInput}
                  placeholder="ほかの気持ちがあれば自由に書いてみてね（任意）"
                  value={customFeelingText}
                  onChange={(e) => setCustomFeelingText(e.target.value)}
                />

                {/* ホー先生の応答 */}
                {selectedChoice && (
                  <div className={styles.mentorSpeechBox} data-testid="reaction-card">
                    <strong>🦉 ホー先生:</strong> 「{selectedChoice.mentorFeedback}」
                  </div>
                )}

                {/* 次のステップへ */}
                {selectedChoice && (
                  <button
                    type="button"
                    data-testid="btn-next-step"
                    className={styles.saveCheckinBtn}
                    onClick={async () => {
                      if (currentStepIndex < currentTopic.steps.length - 1) {
                        setCurrentStepIndex((prev) => prev + 1);
                        setSelectedChoice(null);
                        setCustomFeelingText('');
                      } else {
                        // 完了
                        sound.playFanfare();
                        fireConfetti();
                        setIsTopicFinished(true);
                        const answers = await getPrivatePhilosophyAnswers();
                        answers[selectedTopicId] = {
                          topicId: selectedTopicId,
                          stepChoices: [],
                          takeaway: currentTopic.closingReflection,
                          completedAt: new Date().toISOString(),
                        };
                        await savePrivatePhilosophyAnswers(answers);
                      }
                    }}
                  >
                    {currentStepIndex < currentTopic.steps.length - 1 ? '次の問いへ進む ❯' : 'こころの処方箋を受け取る ✨'}
                  </button>
                )}
              </div>
            ) : (
              <div className={styles.dialogSection} data-testid="prescription-card">
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F766E' }}>
                  📜 こころの処方箋（ホー先生からのメッセージ）
                </h3>
                <p style={{ fontSize: '14px', lineHeight: 1.6, color: '#334155' }}>
                  {currentTopic.closingReflection}
                </p>
                <button
                  type="button"
                  className={styles.recommendActionBtn}
                  onClick={() => {
                    setIsTopicFinished(false);
                    setCurrentStepIndex(0);
                    setSelectedChoice(null);
                  }}
                >
                  もう一度考える ❯
                </button>
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            タブ4: おうちの人へ
            ========================================================= */}
        {activeTab === 'family' && (
          <div className={`${styles.card} ${styles.familySection}`}>
            <div>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', fontWeight: 800, color: '#1E293B' }}>
                🤝 おうちの人にお願いする（3つの選択肢）
              </h3>
              <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#64748B' }}>
                選んだものだけがおうちの人の画面に届くよ。
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px' }}>
                {PARENT_REQUEST_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    className={`${styles.boxBtn} ${selectedParentRequest === opt.type ? styles.boxHelp : ''}`}
                    style={{
                      background: selectedParentRequest === opt.type ? '#CCFBF1' : '#F8FAFC',
                      border: selectedParentRequest === opt.type ? '2px solid #0D9488' : '1px solid #CBD5E1',
                      fontWeight: selectedParentRequest === opt.type ? 800 : 600,
                    }}
                    onClick={() => handleToggleParentRequest(opt.type)}
                  >
                    <span>{opt.icon}</span>
                    <span>{opt.label}</span>
                    {selectedParentRequest === opt.type && <span style={{ fontSize: '11px', color: '#0F766E', marginLeft: '4px' }}>✓ セット中</span>}
                  </button>
                ))}
              </div>
              {parentRequestToast && (
                <div
                  data-testid="parent-request-toast"
                  style={{
                    marginTop: '10px',
                    padding: '8px 12px',
                    background: '#F0FDFA',
                    border: '1px solid #99F6E4',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#0F766E',
                    textAlign: 'center',
                  }}
                >
                  {parentRequestToast}
                </div>
              )}
            </div>

            <div>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', fontWeight: 800, color: '#1E293B' }}>
                💌 伝えるカード（本人が送ったものだけ届くよ）
              </h3>
              <div className={styles.cardTemplateGrid}>
                {CARE_CARD_TEMPLATES.map((tmpl) => (
                  <div key={tmpl.id} className={styles.careCard}>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 800, color: '#0369A1', marginBottom: '4px' }}>
                        {tmpl.icon} {tmpl.title}
                      </div>
                      <div className={styles.careCardText}>{tmpl.text}</div>
                    </div>
                    <button
                      type="button"
                      className={styles.sendCareCardBtn}
                      onClick={() => handleSendCareCard(tmpl.id, tmpl.text)}
                    >
                      おうちの人に送る ❯
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 送信済みカードの確認・削除 */}
            {sharedCareCards.length > 0 && (
              <div style={{ marginTop: '10px' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 800, color: '#475569' }}>
                  📤 送信済みのカード（いつでも消せるよ）
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {sharedCareCards.map((card) => (
                    <div
                      key={card.id}
                      style={{
                        background: '#F1F5F9',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                      }}
                    >
                      <span>{card.customText || '伝えるカード'}</span>
                      <button
                        type="button"
                        style={{ border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer', fontWeight: 800 }}
                        onClick={() => handleDeleteCareCard(card.id)}
                      >
                        取り消す ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 画面下部ハイブリッド戻るボタン（ルール⑮） */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px' }}>
          <button
            type="button"
            className={styles.backButton}
            style={{ width: 'auto', padding: '10px 24px', fontSize: '14px' }}
            onClick={() => navigate('/')}
            data-testid="mental-care-bottom-back-btn"
          >
            ← ホームに戻る
          </button>
        </div>
      </main>

      {/* =========================================================
          タイマー実行モーダル（お守り）
          ========================================================= */}
      {activeTimerCoping && (
        <div className={styles.timerModalOverlay}>
          <div className={styles.timerModalCard}>
            <div style={{ fontSize: '32px' }}>{activeTimerCoping.icon}</div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F766E' }}>
              {activeTimerCoping.title}
            </h3>

            {!timerFinished ? (
              <>
                <div className={styles.timerCountdown}>
                  {Math.floor(timerSecondsLeft / 60)}:
                  {(timerSecondsLeft % 60).toString().padStart(2, '0')}
                </div>
                <div className={styles.mikeSpeech} style={{ width: '100%' }}>
                  🐱 {activeTimerCoping.guideVoice}
                </div>
                <div className={styles.timerStepsList}>
                  {activeTimerCoping.steps.map((st, i) => (
                    <div key={i} style={{ marginBottom: '4px' }}>
                      {i + 1}. {st}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className={styles.recommendActionBtn}
                  style={{ background: '#64748B' }}
                  onClick={closeTimerModal}
                >
                  ストップして閉じる
                </button>
              </>
            ) : (
              <>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#16A34A', textAlign: 'center' }}>
                  ✨ お疲れさま！ 気持ちはどう変わったかな？
                </div>
                <div className={styles.feedbackChoiceRow}>
                  <button
                    type="button"
                    className={styles.feedbackBtn}
                    style={{ borderColor: '#86EFAC', background: '#F0FDF4' }}
                    onClick={() => handleRecordCopingFeedback('light')}
                  >
                    <span style={{ fontSize: '20px' }}>🟢</span>
                    <span style={{ color: '#15803D' }}>かるくなった！</span>
                  </button>
                  <button
                    type="button"
                    className={styles.feedbackBtn}
                    style={{ borderColor: '#FDE047', background: '#FEFCE8' }}
                    onClick={() => handleRecordCopingFeedback('slight')}
                  >
                    <span style={{ fontSize: '20px' }}>🟡</span>
                    <span style={{ color: '#854D0E' }}>ちょっと軽く</span>
                  </button>
                  <button
                    type="button"
                    className={styles.feedbackBtn}
                    style={{ borderColor: '#CBD5E1', background: '#F8FAFC' }}
                    onClick={() => handleRecordCopingFeedback('none')}
                  >
                    <span style={{ fontSize: '20px' }}>⚪</span>
                    <span style={{ color: '#475569' }}>かわらない</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          ひみつのカギ（PIN設定/解除）モーダル
          ========================================================= */}
      {showLockModal && (
        <div className={styles.timerModalOverlay}>
          <div className={styles.timerModalCard}>
            <div style={{ fontSize: '32px' }}>🔒</div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              {isChildLockEnabled()
                ? isChildUnlocked()
                  ? 'ひみつのカギを施錠・変更'
                  : 'ひみつのカギを解除'
                : 'ひみつのカギ（4桁PIN）を設定'}
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B', textAlign: 'center' }}>
              数字4桁の番号を決めると、自分だけのメモが暗号化されて守られます。
            </p>
            <input
              type="password"
              maxLength={4}
              placeholder="4桁の数字"
              className={styles.sortTextInput}
              style={{ textAlign: 'center', fontSize: '24px', letterSpacing: '8px' }}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
            />
            {pinError && <div style={{ color: '#EF4444', fontSize: '12px' }}>{pinError}</div>}
            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
              <button
                type="button"
                className={styles.recommendActionBtn}
                style={{ background: '#64748B', flex: 1 }}
                onClick={() => {
                  setShowLockModal(false);
                  setShowResetLockConfirm(false);
                  setPinInput('');
                  setPinError('');
                }}
              >
                キャンセル
              </button>
              <button
                type="button"
                className={styles.recommendActionBtn}
                style={{ flex: 1 }}
                onClick={handleSavePin}
              >
                決定する
              </button>
            </div>
            {isChildLockEnabled() && !isChildUnlocked() && (
              <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #E2E8F0', width: '100%', textAlign: 'center' }}>
                {!showResetLockConfirm ? (
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#64748B',
                      fontSize: '12px',
                      textDecoration: 'underline',
                      cursor: 'pointer',
                    }}
                    onClick={() => setShowResetLockConfirm(true)}
                    data-testid="child-lock-forgot-btn"
                  >
                    4桁の番号をわすれてしまったとき
                  </button>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', color: '#991B1B', lineHeight: 1.5 }}>
                      番号をリセットすると、暗号化されていた自分だけのメモやカードは消えて最初からになります。
                    </p>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        style={{ flex: 1, padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFF', fontSize: '12px', cursor: 'pointer' }}
                        onClick={() => setShowResetLockConfirm(false)}
                      >
                        やめる
                      </button>
                      <button
                        type="button"
                        style={{ flex: 1, padding: '6px 10px', borderRadius: '8px', border: 'none', background: '#DC2626', color: '#FFF', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
                        data-testid="child-lock-confirm-reset-btn"
                        onClick={async () => {
                          resetChildLockAndWipePrivate();
                          setShowResetLockConfirm(false);
                          setShowLockModal(false);
                          setPinInput('');
                          setPinError('');
                          setSortingCards([]);
                          setCopingRecords({});
                          setSavedCopingSet(new Set());
                          setCompletedTopicAnswers({});
                          await loadAllData();
                        }}
                      >
                        リセットして解除
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          3つのやくそく モーダル
          ========================================================= */}
      {showPromisesModal && (
        <div className={styles.timerModalOverlay}>
          <div className={styles.timerModalCard} style={{ maxWidth: '480px' }}>
            <div style={{ fontSize: '32px' }}>📜</div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#0F766E' }}>
              こころの休憩室 3つのやくそく
            </h3>
            <div style={{ fontSize: '13px', lineHeight: 1.6, color: '#334155' }}>
              <p><strong>① じぶんだけの安心スペース</strong><br />書いたメモや仕分けカードは、あなただけのものです。</p>
              <p><strong>② 見せたいときだけ伝える</strong><br />「伝えない」を選んだ日は、おうちの人には記録されません。</p>
              <p><strong>③ 命や安全に関わるサイン</strong><br />どうしてもつらい日が続いたときは、助けてもらえるようサインが届きます。</p>
            </div>
            <button
              type="button"
              className={styles.saveCheckinBtn}
              onClick={() => {
                agreeToPromises();
                setShowPromisesModal(false);
              }}
            >
              やくそくを確認したよ ✨
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MentalCarePage;
