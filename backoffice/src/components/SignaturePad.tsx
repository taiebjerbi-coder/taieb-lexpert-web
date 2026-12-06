import {Eraser, PenTool} from 'lucide-react';
import * as react from 'react';

interface SignaturePadProps {
  onChange: (dataUri: string) => void;
  clearLabel: string;
  hintLabel: string;
  disabled?: boolean;
}

/** Interactive HTML5 Canvas stylus/mouse signature pad for on-site Feuille de Présence. */
export function SignaturePad({
  onChange,
  clearLabel,
  hintLabel,
  disabled = false,
}: SignaturePadProps) {
  const canvasRef = react.useRef<HTMLCanvasElement | null>(null);
  const drawingRef = react.useRef(false);
  const [hasStroke, setHasStroke] = react.useState(false);

  const getPos = (
    e: react.MouseEvent<HTMLCanvasElement> | react.TouchEvent<HTMLCanvasElement>,
  ): {x: number; y: number} => {
    const canvas = canvasRef.current;
    if (!canvas) return {x: 0, y: 0};
    const rect = canvas.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;
    if ('touches' in e && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if ('clientX' in e) {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleStart = (
    e: react.MouseEvent<HTMLCanvasElement> | react.TouchEvent<HTMLCanvasElement>,
  ) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const {x, y} = getPos(e);
    const ink =
      getComputedStyle(document.body)
        .getPropertyValue('--tl-ink-primary')
        .trim() || '#2F3E28';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handleMove = (
    e: react.MouseEvent<HTMLCanvasElement> | react.TouchEvent<HTMLCanvasElement>,
  ) => {
    if (!drawingRef.current || disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const {x, y} = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasStroke(true);
  };

  const handleEnd = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasStroke) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onChange('');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <PenTool className="h-3.5 w-3.5" />
          {hintLabel}
        </span>
        <button
          type="button"
          onClick={handleClear}
          disabled={disabled}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface disabled:opacity-50">
          <Eraser className="h-3.5 w-3.5" />
          {clearLabel}
        </button>
      </div>
      <div className="relative overflow-hidden rounded-lg border border-dashed border-outline bg-surface-elevated">
        <canvas
          ref={canvasRef}
          width={480}
          height={130}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
          className={`block h-32 w-full touch-none ${disabled ? 'cursor-not-allowed opacity-40' : 'cursor-crosshair'}`}
        />
      </div>
    </div>
  );
}
