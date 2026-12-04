import { BookOutlined, CalendarOutlined, FilterOutlined } from "@ant-design/icons";
import { Alert, Button, Grid, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import type { EventOptions, EventPage, EventSummary, SavedQuery, SortDirection } from "../../api/types";
import { useAuth, useMe } from "../../auth/AuthContext";
import EventTable from "../../components/dashboard/EventTable";
import FilterChips from "../../components/dashboard/FilterChips";
import SavedQueryPanel from "../../components/dashboard/SavedQueryPanel";
import SearchFilter, { countActive } from "../../components/dashboard/SearchFilter";
import SummaryPanel from "../../components/dashboard/SummaryPanel";
import { useApiError } from "../../hooks/useApiError";
import { filtersToParams, fromSearchCondition, paramsToFilters, toSearchCondition, type DashboardFilters } from "../../utils/conditions";

/**
 * 조회 조건은 URL 쿼리스트링이 단일 기준이다.
 * 필터 조회·저장된 조건 적용·링크 공유 모두 URL 을 바꾸고, 데이터는 URL 변화에 따라 다시 읽는다.
 */
export default function DashboardPage() {
  const { api } = useAuth();
  const { user, accessibleApps } = useMe();
  const handleError = useApiError();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const filters = useMemo(() => paramsToFilters(new URLSearchParams(paramsKey)), [paramsKey]);
  const condition = useMemo(() => toSearchCondition(filters), [filters]);

  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [sort, setSort] = useState<SortDirection>("desc");
  const [events, setEvents] = useState<EventPage | null>(null);
  const [summary, setSummary] = useState<EventSummary | null>(null);
  const [options, setOptions] = useState<EventOptions | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  // 넓은 화면에서는 조회 조건·저장된 조건을 접어 두고 버튼으로 펼친다(시안 D). 좁은 화면은 기존처럼 늘 보인다.
  const wide = Grid.useBreakpoint().lg === true;
  const [panel, setPanel] = useState<"filter" | "saved" | null>(null);
  const togglePanel = (next: "filter" | "saved") => setPanel((cur) => (cur === next ? null : next));

  useEffect(() => {
    api.events.options().then(setOptions).catch(handleError);
  }, [api, handleError]);

  // 조건이 바뀌면 첫 페이지로
  useEffect(() => setPage(0), [paramsKey]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSummary(true);
    api.events
      .summary(condition)
      .then((result) => !cancelled && setSummary(result))
      .catch((e) => !cancelled && handleError(e))
      .finally(() => !cancelled && setLoadingSummary(false));
    return () => {
      cancelled = true;
    };
  }, [api, condition, handleError]);

  useEffect(() => {
    let cancelled = false;
    setLoadingEvents(true);
    api.events
      .search(condition, page, size, sort)
      .then((result) => !cancelled && setEvents(result))
      .catch((e) => !cancelled && handleError(e))
      .finally(() => !cancelled && setLoadingEvents(false));
    return () => {
      cancelled = true;
    };
  }, [api, condition, page, size, sort, handleError]);

  const applyFilters = (next: DashboardFilters) => setSearchParams(filtersToParams(next));
  const applySavedQuery = (query: SavedQuery) => applyFilters(fromSearchCondition(query.conditions));
  const activeCount = countActive(filters);
  const rangeText = filters.dateFrom || filters.dateTo ? `${filters.dateFrom ?? "처음"} ~ ${filters.dateTo ?? "최근"}` : "전체 기간";

  const excluded = events?.excludedAppIds ?? [];
  const noAccess = user.role !== "ADMIN" && accessibleApps.length === 0;

  return (
    <div className="page">
      <div className="dash-head">
        <div className="page-heading">
          <Typography.Title level={4}>대시보드</Typography.Title>
          <p className="page-subtitle">
            {user.role === "ADMIN"
              ? `전체 앱 ${accessibleApps.length}개의 보안 이벤트`
              : `${user.groupName ?? ""} · 조회 가능한 앱 ${accessibleApps.length}개의 보안 이벤트`}
          </p>
        </div>
        {wide && (
          <div className="dash-pills">
            <Button shape="round" size="large" icon={<CalendarOutlined />} onClick={() => togglePanel("filter")}>
              <span className="pill-key">기간</span>
              {rangeText}
            </Button>
            <Button
              shape="round"
              size="large"
              icon={<FilterOutlined />}
              aria-expanded={panel === "filter"}
              className={panel === "filter" ? "pill-on" : undefined}
              onClick={() => togglePanel("filter")}
            >
              조회 조건 <span className="pill-key">{activeCount}개</span>
            </Button>
            <Button
              shape="round"
              size="large"
              icon={<BookOutlined />}
              aria-expanded={panel === "saved"}
              className={panel === "saved" ? "pill-on" : undefined}
              onClick={() => togglePanel("saved")}
            >
              저장된 조건
            </Button>
          </div>
        )}
      </div>
      {noAccess && (
        <Alert
          type="warning"
          showIcon
          title="조회할 수 있는 앱이 없습니다."
          description="그룹관리자에게 앱 라이선스 부여를 요청해 주세요."
        />
      )}
      {excluded.length > 0 && (
        <Alert
          type="info"
          showIcon
          title={`조회 권한이 없는 앱 ${excluded.length}개는 결과에서 제외했습니다.`}
          description="공유받은 조회 조건은 내 앱 라이선스 범위 안에서만 실행됩니다."
        />
      )}
      {(!wide || panel === "saved") && <SavedQueryPanel currentCondition={condition} onApply={applySavedQuery} />}
      {(!wide || panel === "filter") && (
        <SearchFilter
          filters={filters}
          apps={accessibleApps}
          options={options}
          onSearch={(next) => {
            applyFilters(next);
            setPanel(null);
          }}
        />
      )}
      <FilterChips filters={filters} apps={accessibleApps} onChange={applyFilters} />
      <SummaryPanel summary={summary} loading={loadingSummary} apps={accessibleApps} />
      <EventTable
        data={events}
        loading={loadingEvents}
        sort={sort}
        onChange={(nextPage, nextSize, nextSort) => {
          setPage(nextPage);
          setSize(nextSize);
          setSort(nextSort);
        }}
        onFocus={(focus) =>
          applyFilters("appId" in focus ? { ...filters, appIds: [focus.appId] } : { ...filters, detectCodes: [focus.detectCode] })
        }
      />
    </div>
  );
}
