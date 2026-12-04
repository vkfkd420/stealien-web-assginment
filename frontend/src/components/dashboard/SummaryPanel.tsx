import { AlertOutlined, AppstoreOutlined, CalendarOutlined, TagsOutlined } from "@ant-design/icons";
import { Card, Empty, Skeleton } from "antd";
import type { ReactNode } from "react";
import type { CountItem, EventSummary } from "../../api/types";
import { detectCodeLabel } from "../../utils/format";
import TrendChart from "./TrendChart";

interface Props {
  summary: EventSummary | null;
  loading: boolean;
}

/** 상위 항목 목록. 전체 대비 비율을 함께 보여준다(Cloudflare 의 Top N). */
function BarList({ items, total, label }: { items: CountItem[]; total: number; label?: (key: string) => string }) {
  if (!items.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="데이터 없음" />;
  const max = Math.max(...items.map((item) => item.count));
  return (
    <ul className="bar-list">
      {items.map((item) => (
        <li key={item.key}>
          <span className="bar-label" title={label ? label(item.key) : item.key}>
            {label ? label(item.key) : item.key}
          </span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(item.count / max) * 100}%` }} />
          </span>
          <span className="bar-count">{item.count}</span>
          <span className="bar-share">{total ? Math.round((item.count / total) * 100) : 0}%</span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ icon, label, value, unit, foot }: { icon: ReactNode; label: string; value: ReactNode; unit?: string; foot?: ReactNode }) {
  return (
    <div className="stat">
      <span className="stat-label">
        <span className="stat-icon">{icon}</span>
        {label}
      </span>
      <span className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
      {foot && <span className="stat-foot">{foot}</span>}
    </div>
  );
}

export default function SummaryPanel({ summary, loading }: Props) {
  if (loading && !summary) {
    return (
      <Card size="small">
        <Skeleton active />
      </Card>
    );
  }
  if (!summary) return null;

  // 일자별 집계는 날짜 오름차순이므로 마지막 항목이 가장 최근 발생일이다.
  const lastDate = summary.byDate.length ? summary.byDate[summary.byDate.length - 1] : null;
  const topCode = summary.byDetectCode.length ? [...summary.byDetectCode].sort((a, b) => b.count - a.count)[0] : null;
  const topApp = summary.byApp.length ? summary.byApp[0] : null;

  return (
    <>
      <div className={loading ? "stat-strip is-loading" : "stat-strip"}>
        <Stat
          icon={<AlertOutlined />}
          label="조건에 맞는 이벤트"
          value={summary.total.toLocaleString()}
          unit="건"
          foot={<TrendChart items={summary.byDate} height={28} sparkline />}
        />
        <Stat
          icon={<AppstoreOutlined />}
          label="탐지된 앱"
          value={summary.byApp.length}
          unit="개"
          foot={topApp ? `최다 ${topApp.appName}` : "-"}
        />
        <Stat
          icon={<TagsOutlined />}
          label="탐지 유형"
          value={summary.byDetectCode.length}
          unit="종"
          foot={topCode ? `최다 ${detectCodeLabel(topCode.key)}` : "-"}
        />
        <Stat
          icon={<CalendarOutlined />}
          label="최근 발생일 (KST)"
          value={lastDate ? lastDate.key.slice(5) : "-"}
          foot={summary.byDate.length ? `${summary.byDate.length}일간 발생 · 마지막 날 ${lastDate?.count ?? 0}건` : "-"}
        />
      </div>
      <div className="bento">
        <Card size="small" title="일자별 발생 추이 (KST)" className="bento-trend" loading={loading}>
          <TrendChart items={summary.byDate} />
        </Card>
        <Card size="small" title="탐지 유형별" loading={loading}>
          <BarList items={summary.byDetectCode} total={summary.total} label={detectCodeLabel} />
        </Card>
        <Card size="small" title="앱별" loading={loading}>
          <BarList items={summary.byApp.map((app) => ({ key: app.appName, count: app.count }))} total={summary.total} />
        </Card>
      </div>
    </>
  );
}
