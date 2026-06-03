interface Props {
  min: number;
  max: number;
  value: number;
  onChange: (v: number) => void;
}

export function RaiseSlider({ min, max, value, onChange }: Props) {
  const step = Math.max(1, Math.floor((max - min) / 20));

  return (
    <div className="raise-control">
      <input
        type="range"
        className="raise-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
      />
      <span className="raise-value">{value}</span>
    </div>
  );
}
