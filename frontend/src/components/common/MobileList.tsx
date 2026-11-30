import { Empty, Spin } from "antd";
import type { Key, ReactNode } from "react";

export interface MobileListItem {
  key: Key;
  title: ReactNode;
  /** 제목 오른쪽(상태 태그 등) */
  extra?: ReactNode;
  subtitle?: ReactNode;
  /** 태그 목록 등 본문 */
  body?: ReactNode;
  actions?: ReactNode;
}

interface Props {
  items: MobileListItem[];
  loading?: boolean;
  emptyText?: string;
}

/** 좁은 화면에서 표 대신 쓰는 카드 목록. 관리 화면(앱·그룹·사용자)이 같이 쓴다. */
export default function MobileList({ items, loading = false, emptyText = "데이터가 없습니다." }: Props) {
  return (
    <Spin spinning={loading}>
      {items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
      ) : (
        <ul className="mobile-list">
          {items.map((item) => (
            <li key={item.key} className="mobile-list-card">
              <div className="mobile-list-head">
                <div className="mobile-list-title">
                  <strong>{item.title}</strong>
                  {item.subtitle && <span>{item.subtitle}</span>}
                </div>
                {item.extra}
              </div>
              {item.body && <div className="mobile-list-body">{item.body}</div>}
              {item.actions && <div className="mobile-list-actions">{item.actions}</div>}
            </li>
          ))}
        </ul>
      )}
    </Spin>
  );
}
