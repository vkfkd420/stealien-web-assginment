import { AlertOutlined, AppstoreOutlined, CalendarOutlined, TagsOutlined } from "@ant-design/icons";
import { Card, Empty, Skeleton } from "antd";
import type { ReactNode } from "react";
import type { App, CountItem, EventSummary } from "../../api/types";
import { detectCodeLabel } from "../../utils/format";
import TrendChart from "./TrendChart";

interface Props {
  summary: EventSummary | null;
  loading: boolean;
  /** 앱 OS 를 알기 위한 앱 목록(요약 응답에는 OS 별 집계가 없다) */
  apps: App[];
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

/** 타일 하나 = 질문 하나 + 큰 답 하나 (시안 D · Bento) */
function Tile({ className, icon, title, extra, children }: { className: string; icon: ReactNode; title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className={`tile ${className}`} aria-label={title}>
      <h3 className="tile-q">
        {icon}
        {title}
        {extra && <span className="tile-extra">{extra}</span>}
      </h3>
      {children}
    </section>
  );
}

export default function SummaryPanel({ summary, loading, apps }: Props) {
  if (loading && !summary) {
    return (
      <Card>
        <Skeleton active />
      </Card>
    );
  }
  if (!summary) return null;

  const { total, byDate, byApp, byDetectCode } = summary;
  const topApp = byApp[0] ?? null;
  const secondApp = byApp[1] ?? null;
  const max = byDate.length ? Math.max(...byDate.map((d) => d.count)) : 0;
  const peakDays = byDate.filter((d) => d.count === max);
  const osOf = new Map(apps.map((app) => [app.id, app.osType]));
  const iosCount = byApp.filter((app) => osOf.get(app.appId) === "ios").reduce((sum, app) => sum + app.count, 0);
  const topCode = byDetectCode.length ? [...byDetectCode].sort((a, b) => b.count - a.count)[0] : null;

  return (
    <div className={loading ? "bento-d is-loading" : "bento-d"}>
      <Tile className="tile-hero" icon={<AlertOutlined />} title="조건에 맞는 보안 이벤트">
        <div className="hero-num">
          {total.toLocaleString()}
          <small>건</small>
        </div>
        <p className="hero-lead">
          {topApp ? (
            <>
              <b>앱 {byApp.length}개</b>에서 {byDate.length}일에 걸쳐 탐지됐고, <b>{topApp.appName}</b>에서 가장 많이 나왔습니다.
            </>
          ) : (
            "조건에 맞는 이벤트가 없습니다."
          )}
        </p>
        <dl className="hero-foot">
          <div>
            <dt>발생일 평균</dt>
            <dd>{byDate.length ? (total / byDate.length).toFixed(1) : "0"}건</dd>
          </div>
          <div>
            <dt>탐지 유형</dt>
            <dd>{byDetectCode.length}종</dd>
          </div>
          <div>
            <dt>iOS 비율</dt>
            <dd>{total ? Math.round((iosCount / total) * 100) : 0}%</dd>
          </div>
        </dl>
      </Tile>

      <Tile className="tile-trend" icon={<CalendarOutlined />} title="일자별 발생 추이 (KST)">
        <div className="tile-chart">
          <TrendChart items={byDate} height={150} />
        </div>
      </Tile>

      <Tile className="tile-app" icon={<AppstoreOutlined />} title="가장 많은 앱">
        <div className="tile-a">
          <div className="tile-big tile-big-text" title={topApp?.appName}>
            {topApp?.appName ?? "-"}
          </div>
          <div className="tile-sub">
            {topApp ? <b>{topApp.count}건</b> : "-"}
            {secondApp && ` · 2위 ${secondApp.appName} ${secondApp.count}건`}
          </div>
        </div>
      </Tile>

      <Tile className="tile-peak" icon={<AlertOutlined />} title="가장 많은 날">
        <div className="tile-a">
          <div className="tile-big">
            {max}
            <small>건</small>
          </div>
          <div className="tile-sub">{peakDays.length ? `${peakDays.map((d) => d.key.slice(5)).join(" · ")} (${peakDays.length}일)` : "-"}</div>
        </div>
      </Tile>

      <Tile
        className="tile-codes"
        icon={<TagsOutlined />}
        title="탐지 유형별"
        extra={topCode ? `${byDetectCode.length}종 · 최다 ${detectCodeLabel(topCode.key)}` : undefined}
      >
        <BarList items={byDetectCode} total={total} label={detectCodeLabel} />
      </Tile>

      <Tile className="tile-apps" icon={<AppstoreOutlined />} title="앱별" extra={`${byApp.length}개`}>
        <BarList items={byApp.map((app) => ({ key: app.appName, count: app.count }))} total={total} />
      </Tile>
    </div>
  );
}
