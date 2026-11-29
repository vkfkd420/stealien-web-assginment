import { Card, Empty, Skeleton, Statistic } from "antd";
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

export default function SummaryPanel({ summary, loading }: Props) {
  if (loading && !summary) {
    return (
      <Card size="small">
        <Skeleton active />
      </Card>
    );
  }
  if (!summary) return null;

  return (
    <div className="summary-grid">
      <Card size="small" loading={loading}>
        <Statistic title="조건에 맞는 이벤트" value={summary.total} suffix="건" />
        <Statistic title="앱 수" value={summary.byApp.length} suffix="개" className="mt-16" />
      </Card>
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
  );
}
