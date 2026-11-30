import { Empty } from "antd";
import { useId, useState } from "react";
import type { CountItem } from "../../api/types";

interface Props {
  /** 날짜(YYYY-MM-DD) 오름차순 건수 */
  items: CountItem[];
  height?: number;
  /** true 면 축·툴팁 없이 작은 추세선(스파크라인)만 그린다. */
  sparkline?: boolean;
}

const shortDate = (key: string) => key.slice(5);

/**
 * 단조 3차 보간(Fritsch–Carlson)으로 부드러운 곡선 경로를 만든다.
 * 값 사이를 넘어서는 출렁임(overshoot)이 없어 0 아래로 내려가거나 최댓값을 넘지 않는다.
 */
function smoothPath(xs: number[], ys: number[]): string {
  const n = xs.length;
  const slopes = xs.slice(0, -1).map((x, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - x));
  const tangents = xs.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === n - 1) return slopes[n - 2];
    return slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2;
  });
  slopes.forEach((m, i) => {
    if (m === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      return;
    }
    const a = tangents[i] / m;
    const b = tangents[i + 1] / m;
    const sum = a * a + b * b;
    if (sum > 9) {
      const tau = 3 / Math.sqrt(sum);
      tangents[i] = tau * a * m;
      tangents[i + 1] = tau * b * m;
    }
  });
  let d = `M${xs[0]},${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (xs[i + 1] - xs[i]) / 3;
    d += ` C${xs[i] + dx},${ys[i] + tangents[i] * dx} ${xs[i + 1] - dx},${ys[i + 1] - tangents[i + 1] * dx} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return d;
}

/**
 * 외부 차트 라이브러리 없이 SVG 로 그리는 일자별 영역 차트.
 * 그래프는 가로로 늘려 그리고(preserveAspectRatio="none"), 글자·점·툴팁은 HTML 로 올려 비율이 깨지지 않게 한다.
 */
export default function TrendChart({ items, height = 220, sparkline = false }: Props) {
  // useId 값에는 콜론 같은 문자가 섞일 수 있어 url(#id) 참조에 안전한 문자만 남긴다.
  const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [hover, setHover] = useState<number | null>(null);

  if (!items.length) {
    return sparkline ? null : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="데이터 없음" />;
  }

  // 점이 하나면 선을 그릴 수 없으므로 같은 값을 양 끝에 둔다.
  const points = items.length === 1 ? [items[0], items[0]] : items;
  const max = Math.max(...points.map((p) => p.count), 1);
  const top = sparkline ? 4 : 12;
  const xs = points.map((_, i) => (i / (points.length - 1)) * 100);
  const ys = points.map((p) => top + (1 - p.count / max) * (height - top - 2));
  const line = smoothPath(xs, ys);
  const area = `${line} L100,${height} L0,${height} Z`;

  const svg = (
    <svg className="trend-svg" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={sparkline ? { height } : undefined} aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--accent)" }} stopOpacity={sparkline ? 0.22 : 0.28} />
          <stop offset="100%" style={{ stopColor: "var(--accent)" }} stopOpacity={0} />
        </linearGradient>
      </defs>
      {!sparkline &&
        [0.25, 0.5, 0.75].map((r) => (
          <line key={r} x1="0" x2="100" y1={top + r * (height - top)} y2={top + r * (height - top)} className="trend-grid" vectorEffect="non-scaling-stroke" />
        ))}
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} className="trend-line" vectorEffect="non-scaling-stroke" />
    </svg>
  );

  if (sparkline) return <div className="trend sparkline">{svg}</div>;

  const hovered = hover === null ? null : items[hover];
  const hoverX = hover === null ? 0 : items.length === 1 ? 50 : xs[hover];
  const hoverY = hover === null ? 0 : items.length === 1 ? ys[0] : ys[hover];

  return (
    <div className="trend">
      <div
        className="trend-plot"
        style={{ minHeight: height }}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
          setHover(Math.round(ratio * (items.length - 1)));
        }}
      >
        <span className="trend-max">{max}</span>
        {svg}
        {hovered && (
          <>
            <span className="trend-cursor" style={{ left: `${hoverX}%` }} />
            <span className="trend-dot" style={{ left: `${hoverX}%`, top: `${(hoverY / height) * 100}%` }} />
            <span className={hoverX > 70 ? "trend-tooltip left" : "trend-tooltip"} style={{ left: `${hoverX}%` }}>
              <small>{hovered.key}</small>
              <strong>{hovered.count}건</strong>
            </span>
          </>
        )}
      </div>
      <div className="trend-axis">
        <span>{shortDate(items[0].key)}</span>
        {items.length > 2 && <span>{shortDate(items[Math.floor((items.length - 1) / 2)].key)}</span>}
        {items.length > 1 && <span>{shortDate(items[items.length - 1].key)}</span>}
      </div>
    </div>
  );
}
