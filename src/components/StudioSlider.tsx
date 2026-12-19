import type { CSSProperties } from 'react';

interface StudioSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  accentColor?: string;
  compact?: boolean;
  onChange: (value: number) => void;
}

export function StudioSlider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  accentColor,
  compact = false,
  onChange,
}: StudioSliderProps) {
  const sliderStyle = {
    '--attr-min': min,
    '--attr-max': max,
    '--control-value': value,
    ...(accentColor ? { '--slider-fill-color': accentColor } : {}),
  } as CSSProperties;

  return (
    <div className={compact ? 'track-mini-slider' : 'slider-field'}>
      <div className={compact ? 'track-mini-label' : 'slider-header'}>
        <label htmlFor={id}>{label}</label>
        <span className={compact ? undefined : 'slider-value'}>
          {displayValue ?? value}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="studio-range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={sliderStyle}
        aria-valuetext={displayValue ?? String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
