import React, { useRef, useState, useEffect, useCallback } from 'react';
import styles from './ScratchPadCanvas.module.css';

interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: Point[];
  color: string;
  width: number;
  isEraser: boolean;
}

export interface ScratchPadCanvasProps {
  initialHeight?: number;
  maxHeight?: number;
  className?: string;
  title?: string;
  onClose?: () => void;
  showCloseButton?: boolean;
  initialStrokes?: Stroke[];
  onStrokesChange?: (strokes: Stroke[]) => void;
}

export const ScratchPadCanvas: React.FC<ScratchPadCanvasProps> = ({
  initialHeight = 220,
  className,
  title,
  onClose,
  showCloseButton = false,
  initialStrokes,
  onStrokesChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<string>('#1e293b');
  const [width, setWidth] = useState<number>(3);
  const [height, setHeight] = useState<number>(initialHeight);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [canUndoClear, setCanUndoClear] = useState<boolean>(false);
  const [strokes, setStrokes] = useState<Stroke[]>(() => initialStrokes ? [...initialStrokes] : []);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const clearedStrokesRef = useRef<Stroke[] | null>(null);

  // 再描画関数
  const redrawAllStrokes = useCallback((ctx: CanvasRenderingContext2D, strokeList: Stroke[]) => {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    for (const s of strokeList) {
      if (s.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (s.isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = s.width;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
      }

      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  const activePointerIdRef = useRef<number | null>(null);
  const lastPenTimeRef = useRef<number>(0);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;

  // Canvasのサイズ設定（高DPI対応 + ResizeObserverによる画面回転・再表示時の自動追従）
  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    if (rect.width > 0 && rect.height > 0) {
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        redrawAllStrokes(ctx, strokesRef.current);
      }
    }
  }, [redrawAllStrokes]);

  useEffect(() => {
    syncCanvasSize();
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        syncCanvasSize();
      });
      ro.observe(canvas);
    }
    window.addEventListener('resize', syncCanvasSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [height, syncCanvasSize]);

  // ポインターイベントによる描画（マルチタッチ排他＋簡易パームリジェクション）
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // 既に別の指・ペンで描画中なら割り込みを無視
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }
    // スタイラス使用直後の手のひら接触（大きなタッチ面）を無視
    if (e.pointerType === 'pen') {
      lastPenTimeRef.current = Date.now();
    } else if (e.pointerType === 'touch') {
      const isLargePalm = (e.width && e.width > 35) || (e.height && e.height > 35);
      const recentPen = Date.now() - lastPenTimeRef.current < 1500;
      if (isLargePalm || recentPen) {
        return;
      }
    }

    activePointerIdRef.current = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // jsdom / fallback
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const newStroke: Stroke = {
      points: [{ x, y }],
      color,
      width: tool === 'eraser' ? 18 : width,
      isEraser: tool === 'eraser',
    };
    clearedStrokesRef.current = null;
    setCanUndoClear(false);
    currentStrokeRef.current = newStroke;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (newStroke.isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = newStroke.width;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = newStroke.color;
      ctx.lineWidth = newStroke.width;
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentStrokeRef.current) return;
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const stroke = currentStrokeRef.current;
    stroke.points.push({ x, y });

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (stroke.isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = stroke.width;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
    }

    const len = stroke.points.length;
    if (len >= 2) {
      ctx.beginPath();
      ctx.moveTo(stroke.points[len - 2].x, stroke.points[len - 2].y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (e && activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }
    activePointerIdRef.current = null;
    if (currentStrokeRef.current) {
      const finishedStroke = currentStrokeRef.current;
      setStrokes(prev => {
        const next = [...prev, finishedStroke];
        onStrokesChange?.(next);
        return next;
      });
      currentStrokeRef.current = null;
    }
  };

  const handleUndo = () => {
    if (strokes.length === 0) {
      // 全消去直後の誤タップ救済：消去前のストロークを復元
      if (clearedStrokesRef.current && clearedStrokesRef.current.length > 0) {
        const restored = clearedStrokesRef.current;
        clearedStrokesRef.current = null;
        setCanUndoClear(false);
        setStrokes(restored);
        onStrokesChange?.(restored);
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) redrawAllStrokes(ctx, restored);
        }
      }
      return;
    }
    clearedStrokesRef.current = null;
    setCanUndoClear(false);
    const updated = strokes.slice(0, -1);
    setStrokes(updated);
    onStrokesChange?.(updated);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) redrawAllStrokes(ctx, updated);
    }
  };

  const handleClear = () => {
    if (strokes.length > 0) {
      clearedStrokesRef.current = strokes;
      setCanUndoClear(true);
    }
    setStrokes([]);
    onStrokesChange?.([]);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const toggleExpand = () => {
    if (isExpanded) {
      setHeight(initialHeight);
      setIsExpanded(false);
    } else {
      setHeight(initialHeight + 160);
      setIsExpanded(true);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`${styles.container} ${className || ''}`.trim()}
      data-testid="scratch-pad-canvas"
    >
      <div className={styles.toolbar}>
        <div className={styles.toolGroup}>
          {title ? (
            <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-subtle)', marginRight: '4px' }}>
              {title}
            </span>
          ) : null}
          <button
            type="button"
            className={`${styles.toolBtn} ${tool === 'pen' && color === '#1e293b' ? styles.toolBtnActive : ''}`}
            onClick={() => {
              setTool('pen');
              setColor('#1e293b');
              setWidth(3);
            }}
            title="黒ペン"
            data-testid="scratch-pen-black"
          >
            <span className={styles.colorDot} style={{ background: '#1e293b' }} />
            <span>黒</span>
          </button>
          <button
            type="button"
            className={`${styles.toolBtn} ${tool === 'pen' && color === '#ef4444' ? styles.toolBtnActive : ''}`}
            onClick={() => {
              setTool('pen');
              setColor('#ef4444');
              setWidth(3);
            }}
            title="赤ペン"
            data-testid="scratch-pen-red"
          >
            <span className={styles.colorDot} style={{ background: '#ef4444' }} />
            <span>赤</span>
          </button>
          <button
            type="button"
            className={`${styles.toolBtn} ${tool === 'pen' && color === '#3b82f6' ? styles.toolBtnActive : ''}`}
            onClick={() => {
              setTool('pen');
              setColor('#3b82f6');
              setWidth(3);
            }}
            title="青ペン"
            data-testid="scratch-pen-blue"
          >
            <span className={styles.colorDot} style={{ background: '#3b82f6' }} />
            <span>青</span>
          </button>
          <button
            type="button"
            className={`${styles.toolBtn} ${tool === 'eraser' ? styles.toolBtnActive : ''}`}
            onClick={() => setTool('eraser')}
            title="消しゴム"
            data-testid="scratch-eraser-btn"
          >
            <span>🧽 消しゴム</span>
          </button>
        </div>

        <div className={styles.toolGroup}>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={handleUndo}
            disabled={strokes.length === 0 && !canUndoClear}
            title={canUndoClear ? '全消去を取り消す' : '1つ戻す'}
            data-testid="scratch-undo-btn"
          >
            <span>↩ もどす</span>
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={handleClear}
            disabled={strokes.length === 0}
            title="全消去"
            data-testid="scratch-clear-btn"
          >
            <span>🗑 全消去</span>
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={toggleExpand}
            title={isExpanded ? '高さを標準に戻す' : '広げる'}
            data-testid="scratch-expand-btn"
          >
            <span>{isExpanded ? '↕ 標準' : '↕ 広げる'}</span>
          </button>
          {showCloseButton && onClose && (
            <button
              type="button"
              className={styles.toolBtn}
              onClick={onClose}
              title="閉じる"
              data-testid="scratch-close-btn"
            >
              <span>✕ 閉じる</span>
            </button>
          )}
        </div>
      </div>

      <div
        className={styles.canvasWrapper}
        style={{ height: `${height}px` }}
        data-testid="scratch-canvas-wrapper"
      >
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          data-testid="scratch-canvas"
        />
        {strokes.length === 0 && (
          <div className={styles.emptyPlaceholder}>
            <span>✏️ ここに計算の過程やメモを自由に書けます</span>
          </div>
        )}
      </div>
    </div>
  );
};
