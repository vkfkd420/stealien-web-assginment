import { Empty } from "antd";
import dayjs from "dayjs";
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
 * 외부 차트 라이브러리 없이 그리는 일자별 추이.
 * 기본은 막대 그래프(BarTrend), sparkline 이면 지표 카드 안의 작은 SVG 추세선이다.
 */
export default function TrendChart({ items, height = 200, sparkline = false }: Props) {
  // useId 값에는 콜론 같은 문자가 섞일 수 있어 url(#id) 참조에 안전한 문자만 남긴다.
  const gradientId = `trend-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (!items.length) {
    return sparkline ? null : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="데이터 없음" />;
  }
  if (!sparkline) return <BarTrend items={items} height={height} />;

  // 점이 하나면 선을 그릴 수 없으므로 같은 값을 양 끝에 둔다.
  const points = items.length === 1 ? [items[0], items[0]] : items;
  const max = Math.max(...points.map((p) => p.count), 1);
  const top = 4;
  const xs = points.map((_, i) => (i / (points.length - 1)) * 100);
  const ys = points.map((p) => top + (1 - p.count / max) * (height - top - 2));
  const line = smoothPath(xs, ys);
  const area = `${line} L100,${height} L0,${height} Z`;

  // 가로로 늘려 그리되(preserveAspectRatio="none") 선 두께는 유지한다.
  return (
    <div className="trend sparkline">
      <svg className="trend-svg" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ height }} aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: "var(--accent)" }} stopOpacity={0.18} />
            <stop offset="100%" style={{ stopColor: "var(--accent)" }} stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} className="trend-line" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/** 시작일부터 마지막 날까지 이벤트가 없는 날도 0 으로 채워 시간 축을 고르게 만든다. */
function fillDays(items: CountItem[]): CountItem[] {
  const byKey = new Map(items.map((item) => [item.key, item.count]));
  const result: CountItem[] = [];
  let day = dayjs(items[0].key);
  const last = dayjs(items[items.length - 1].key);
  // 조회 기간이 아주 길어도 화면이 깨지지 않게 최대 400일까지만 채운다.
  while (!day.isAfter(last) && result.length < 400) {
    const key = day.format("YYYY-MM-DD");
    result.push({ key, count: byKey.get(key) ?? 0 });
    day = day.add(1, "day");
  }
  return result;
}

/** 위쪽으로 보기 좋은 눈금 최댓값(1·2·5 단위). */
function niceMax(value: number): number {
  if (value <= 4) return Math.max(value, 1);
  const pow = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= value) ?? 10;
  return step * pow;
}

/**
 * 일자별 막대 그래프(Cloudflare Security Events 의 시간대별 막대).
 * 막대는 HTML 로 그려 둥근 모서리와 마우스 강조가 비율과 상관없이 유지된다.
 */
function BarTrend({ items, height }: { items: CountItem[]; height: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const days = fillDays(items);
  const max = niceMax(Math.max(...days.map((d) => d.count)));
  const ticks = [max, max / 2, 0];
  // 날짜 글자가 겹치지 않게 최대 8개 정도만 표시한다.
  const labelEvery = Math.max(1, Math.ceil(days.length / 8));
  const hovered = hover === null ? null : days[hover];
  // 가장 많은 날의 막대만 진하게 칠해 눈이 먼저 가게 한다(시안 D).
  const peak = Math.max(...days.map((d) => d.count));

  return (
    <div className="bars">
      <div className="bars-plot" style={{ height }}>
        <div className="bars-grid" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="bars-grid-line">
              <em>{Number.isInteger(tick) ? tick : tick.toFixed(1)}</em>
            </span>
          ))}
        </div>
        <div className="bars-cols" onMouseLeave={() => setHover(null)}>
          {days.map((day, i) => (
            <div key={day.key} className={hover === i ? "bars-col active" : "bars-col"} onMouseEnter={() => setHover(i)}>
              <span className={peak > 0 && day.count === peak ? "bars-bar peak" : "bars-bar"} style={{ height: `${(day.count / max) * 100}%` }} />
            </div>
          ))}
        </div>
        {hovered && hover !== null && (
          <span
            className={hover / days.length > 0.7 ? "bars-tooltip left" : "bars-tooltip"}
            style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
          >
            <small>{hovered.key}</small>
            <strong>{hovered.count}건</strong>
          </span>
        )}
      </div>
      <div className="bars-axis">
        {days.map((day, i) => (
          <span key={day.key}>{i % labelEvery === 0 || i === days.length - 1 ? shortDate(day.key) : ""}</span>
        ))}
      </div>
    </div>
  );
}
