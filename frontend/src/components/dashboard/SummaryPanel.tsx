import { AlertOutlined, AppstoreOutlined, BugOutlined, CalendarOutlined } from "@ant-design/icons";
import { Card, Empty, Skeleton } from "antd";
import type { ReactNode } from "react";
import type { CountItem, EventSummary } from "../../api/types";
import { detectCodeLabel } from "../../utils/format";

interface Props {
  summary: EventSummary | null;
  loading: boolean;
}

function BarList({ items, label }: { items: CountItem[]; label?: (key: string) => string }) {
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
        </li>
      ))}
    </ul>
  );
}

function Kpi({ tone, icon, label, value, unit, hint }: { tone: string; icon: ReactNode; label: string; value: ReactNode; unit?: string; hint?: string }) {
  return (
    <div className={`kpi-card kpi-${tone}`}>
      <span className="kpi-icon">{icon}</span>
      <span className="kpi-body">
        <span className="kpi-label">{label}</span>
        <span className="kpi-value">
          {value}
          {unit && <small>{unit}</small>}
        </span>
        {hint && <span className="kpi-hint">{hint}</span>}
      </span>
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
  const lastDate = summary.byDate.length ? summary.byDate[summary.byDate.length - 1].key : null;

  return (
    <>
      <div className="kpi-grid">
        <Kpi tone="indigo" icon={<AlertOutlined />} label="조건에 맞는 이벤트" value={summary.total.toLocaleString()} unit="건" />
        <Kpi tone="cyan" icon={<AppstoreOutlined />} label="탐지된 앱" value={summary.byApp.length} unit="개" />
        <Kpi tone="amber" icon={<BugOutlined />} label="탐지 유형" value={summary.byDetectCode.length} unit="종" />
        <Kpi
          tone="emerald"
          icon={<CalendarOutlined />}
          label="최근 발생일 (KST)"
          value={lastDate ? lastDate.slice(5) : "-"}
          hint={summary.byDate.length ? `${summary.byDate.length}일간 발생` : undefined}
        />
      </div>
      <div className="summary-grid">
        <Card size="small" title="탐지 유형별" loading={loading}>
          <BarList items={summary.byDetectCode} label={detectCodeLabel} />
        </Card>
        <Card size="small" title="앱별" loading={loading}>
          <BarList items={summary.byApp.map((app) => ({ key: app.appName, count: app.count }))} />
        </Card>
        <Card size="small" title="일자별 (KST)" loading={loading}>
          <BarList items={summary.byDate} />
        </Card>
      </div>
    </>
  );
}
