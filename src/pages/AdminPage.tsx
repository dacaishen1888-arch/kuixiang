import { useEffect, useState, type CSSProperties } from 'react';
import { useAccount } from '../account.tsx';
import { accountRequest, downloadCsv } from '../lib/account-client.ts';
import { copyText } from '../lib/clipboard.ts';

/* 后台分区：总览统计 / 订单 / 用户 / 内容 / 操作日志。
   接口按契约对接，响应字段做防御式解析；接口未就绪时各分区独立报错，不崩页面。
   样式只用基础 flex/grid + 内联样式，兼容 Win7 老 Chrome 与 Firefox ESR 115。 */

type ListedUser = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  username: string | null;
  balance: number;
  creditsBySource?: CreditsBySource;
  role: 'user' | 'admin';
  disabled: boolean;
};

type LogRow = {
  id: string;
  kind: 'recharge' | 'adjust';
  userLabel: string;
  actorLabel: string;
  amount: number;
  note: string;
  createdAt: number;
};

type Window3 = { today: number; d7: number; d30: number };
type CreditsBySource = { recharge: number; adjust: number; grant: number; spent: number };
type TrendDay = { day: string; newUsers: number; revenueCents: number };
type AdminStats = {
  totalUsers: number;
  newUsers: Window3;
  activeUsers: Window3;
  revenueCents: Window3;
  creditsSpent: Window3;
  creditsBySource: CreditsBySource;
  trend30: TrendDay[];
};

type AdminOrder = {
  id: string;
  userLabel: string;
  note: string;
  amountCents: number;
  totalCents: number;
  cashCents: number;
  creditUsed: number;
  paymentMethod: string;
  status: string;
  createdAt: unknown;
};

type ContentItem = { key: string; title: string; value: string; defaultValue: string; overridden: boolean; updatedAt: unknown };
type AuditRow = { id: string; actor: string; action: string; target: string; detail: string; createdAt: unknown };

const inputStyle: CSSProperties = {
  minWidth: 0, height: 44, padding: '0 10px', borderRadius: 8,
  border: '1px solid rgba(201, 162, 90, 0.45)', background: 'rgba(18, 10, 20, 0.72)',
  color: '#f6efe2', boxSizing: 'border-box',
};
const cardStyle: CSSProperties = {
  padding: '14px 16px', borderRadius: 12, border: '1px solid rgba(201, 162, 90, 0.4)',
  background: 'rgba(42, 29, 48, 0.55)', color: '#f6efe2', minWidth: 0,
};
const tableWrapStyle: CSSProperties = { overflowX: 'auto', maxWidth: '100%' };
const tableStyle: CSSProperties = { width: '100%', minWidth: 560, borderCollapse: 'collapse', fontSize: 14 };
const cellStyle: CSSProperties = {
  padding: '8px 10px', textAlign: 'left', verticalAlign: 'top',
  borderBottom: '1px solid rgba(231, 201, 138, 0.2)', wordBreak: 'break-all',
};
const headCellStyle: CSSProperties = { ...cellStyle, color: '#e9cf8e', whiteSpace: 'nowrap' };

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}
function str(value: unknown): string {
  return value == null ? '' : String(value);
}
function pickList(data: unknown, keys: string[]): unknown[] {
  if (Array.isArray(data)) return data;
  const obj = rec(data);
  for (const key of keys) if (Array.isArray(obj[key])) return obj[key] as unknown[];
  return [];
}
function when(value: unknown): string {
  if (value == null || value === '') return '—';
  const ms = typeof value === 'number' ? (value < 10000000000 ? value * 1000 : value) : Date.parse(str(value));
  return Number.isFinite(ms) ? new Date(ms).toLocaleString('zh-CN', { hour12: false }) : str(value);
}
function yuan(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`;
}
const ORDER_STATUS: Record<string, string> = {
  pending: '待支付', paid: '已支付', cancelled: '已取消', canceled: '已取消',
  expired: '已过期', refunded: '已退款', failed: '失败',
};
function statusLabel(status: string): string {
  return ORDER_STATUS[status] ?? (status || '—');
}

function Pager({ page, total, pageSize, onPage }: { page: number; total: number | null; pageSize: number; onPage: (page: number) => void }) {
  const pages = total != null ? Math.max(1, Math.ceil(total / pageSize)) : null;
  return (
    <div className="admin-row">
      <button className="btn line" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>上一页</button>
      <span className="note">第 {page} 页{pages != null ? ` / 共 ${pages} 页（${total} 条）` : ''}</span>
      <button className="btn line" type="button" disabled={pages != null && page >= pages} onClick={() => onPage(page + 1)}>下一页</button>
    </div>
  );
}

/* ---------- 总览：统计卡片 + 近 30 天走势 ---------- */

function parseStats(data: unknown): AdminStats {
  const root = rec(data);
  const s = Object.keys(rec(root.stats)).length ? rec(root.stats) : root;
  const win = (value: unknown): Window3 => {
    const o = rec(value);
    return { today: num(o.today), d7: num(o.d7), d30: num(o.d30) };
  };
  return {
    totalUsers: num(s.totalUsers),
    newUsers: win(s.newUsers),
    activeUsers: win(s.activeUsers),
    revenueCents: win(s.revenueCents),
    creditsSpent: win(s.creditsSpent),
    creditsBySource: (() => { const o = rec(s.creditsBySource); return { recharge: num(o.recharge), adjust: num(o.adjust), grant: num(o.grant), spent: num(o.spent) }; })(),
    trend30: (Array.isArray(s.trend30) ? s.trend30 : []).map((row) => {
      const o = rec(row);
      return { day: str(o.day), newUsers: num(o.newUsers), revenueCents: num(o.revenueCents) };
    }),
  };
}

function TrendChart({ trend }: { trend: TrendDay[] }) {
  if (trend.length === 0) return <p className="note">近 30 天还没有走势数据。</p>;
  const width = 720;
  const height = 240;
  const padL = 44;
  const padR = 52;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const maxUsers = Math.max(1, ...trend.map((d) => d.newUsers));
  const maxRevenue = Math.max(1, ...trend.map((d) => d.revenueCents));
  const step = innerW / trend.length;
  const barW = Math.max(2, step * 0.55);
  const x = (i: number) => padL + step * i + step / 2;
  const yUsers = (v: number) => padT + innerH - (v / maxUsers) * innerH;
  const yRevenue = (v: number) => padT + innerH - (v / maxRevenue) * innerH;
  const line = trend.map((d, i) => `${x(i).toFixed(1)},${yRevenue(d.revenueCents).toFixed(1)}`).join(' ');
  const dayLabel = (day: string) => (day.length >= 10 ? day.slice(5) : day);
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="近30天新增用户与收入走势" style={{ display: 'block', maxWidth: '100%' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={padL} x2={width - padR} y1={padT + innerH * f} y2={padT + innerH * f} stroke="rgba(231,201,138,0.18)" strokeWidth="1" />
        ))}
        {trend.map((d, i) => (
          <rect key={d.day || i} x={x(i) - barW / 2} y={yUsers(d.newUsers)} width={barW} height={Math.max(0, padT + innerH - yUsers(d.newUsers))} fill="rgba(154,107,192,0.75)" rx="1">
            <title>{`${d.day} 新增 ${d.newUsers} 人，收入 ${yuan(d.revenueCents)}`}</title>
          </rect>
        ))}
        <polyline points={line} fill="none" stroke="#e9cf8e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {trend.map((d, i) => (
          <circle key={`p-${d.day || i}`} cx={x(i)} cy={yRevenue(d.revenueCents)} r="2.5" fill="#e9cf8e">
            <title>{`${d.day} 收入 ${yuan(d.revenueCents)}`}</title>
          </circle>
        ))}
        <text x={padL - 6} y={padT + 4} textAnchor="end" fontSize="11" fill="#cbb892">{maxUsers}人</text>
        <text x={padL - 6} y={padT + innerH} textAnchor="end" fontSize="11" fill="#cbb892">0</text>
        <text x={width - padR + 6} y={padT + 4} fontSize="11" fill="#e9cf8e">{yuan(maxRevenue)}</text>
        <text x={width - padR + 6} y={padT + innerH} fontSize="11" fill="#e9cf8e">¥0</text>
        <text x={padL} y={height - 8} fontSize="11" fill="#cbb892">{dayLabel(trend[0].day)}</text>
        <text x={width - padR} y={height - 8} textAnchor="end" fontSize="11" fill="#cbb892">{dayLabel(trend[trend.length - 1].day)}</text>
      </svg>
      <p className="note">
        <span style={{ color: '#b98fd6' }}>■</span> 每日新增用户（左轴）　
        <span style={{ color: '#e9cf8e' }}>—</span> 每日收入（右轴）
      </p>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="admin-stat" style={cardStyle}>
      <p className="note admin-stat-label" style={{ margin: 0 }}>{label}</p>
      <p className="serif" style={{ margin: '4px 0', fontSize: 28, color: '#fff3d6' }}>{value}</p>
      <p className="note" style={{ margin: 0 }}>{sub}</p>
    </div>
  );
}

function StatsSection() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    const result = await accountRequest<unknown>('/api/admin/stats');
    setLoading(false);
    if (!result.ok) { setError(result.message); setStats(null); return; }
    setError('');
    setStats(parseStats(result.data));
  }

  useEffect(() => { void load(); }, []);

  return (
    <section className="panel stack">
      <div className="admin-row" style={{ justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ margin: 0 }}>总览</h2>
        <button className="btn line" type="button" disabled={loading} onClick={() => void load()}>{loading ? '读取中…' : '刷新'}</button>
      </div>
      {error && <p className="field-error">统计还没读到：{error}</p>}
      {!stats && !error && <p className="note">正在读取统计…</p>}
      {stats && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(138px, 1fr))', gap: 12 }}>
            <StatCard label="总用户" value={String(stats.totalUsers)} sub={`今日新增 ${stats.newUsers.today}`} />
            <StatCard label="新增用户" value={String(stats.newUsers.today)} sub={`近7天 ${stats.newUsers.d7} · 近30天 ${stats.newUsers.d30}`} />
            <StatCard label="活跃用户" value={String(stats.activeUsers.today)} sub={`近7天 ${stats.activeUsers.d7} · 近30天 ${stats.activeUsers.d30}`} />
            <StatCard label="现金收入（今日）" value={yuan(stats.revenueCents.today)} sub={`近7天 ${yuan(stats.revenueCents.d7)} · 近30天 ${yuan(stats.revenueCents.d30)} · 只算现金`} />
            <StatCard label="象筹消耗（今日）" value={`${stats.creditsSpent.today} 象筹`} sub={`近7天 ${stats.creditsSpent.d7} · 近30天 ${stats.creditsSpent.d30} · 不计现金收入`} />
            <StatCard label="充值入账象筹（累计）" value={`${stats.creditsBySource.recharge} 象筹`} sub="用户现金充值买的象筹" />
            <StatCard label="后台调整象筹（累计）" value={`${stats.creditsBySource.adjust} 象筹`} sub="管理员调整，与充值分开" />
            <StatCard label="赠送签到象筹（累计）" value={`${stats.creditsBySource.grant} 象筹`} sub={`已消耗 ${stats.creditsBySource.spent} 象筹`} />
          </div>
          <h3 className="serif">近 30 天走势</h3>
          <TrendChart trend={stats.trend30} />
        </>
      )}
    </section>
  );
}

/* ---------- 订单：筛选 / 分页 / 导出 ---------- */

function parseOrder(row: unknown): AdminOrder {
  const o = rec(row);
  return {
    id: str(o.id || o.orderId || o.no),
    userLabel: str(o.userLabel || o.userName || o.displayName || o.email || o.phone || o.userId || o.user),
    note: str(o.note || o.productName || o.productId || o.sku),
    amountCents: num(o.cashCents ?? o.amountCents ?? o.totalCents ?? o.amount),
    totalCents: num(o.totalCents ?? o.amountCents ?? o.cashCents ?? o.amount),
    cashCents: num(o.cashCents ?? o.amountCents ?? o.amount),
    creditUsed: num(o.creditUsed),
    paymentMethod: str(o.paymentMethod || (o.provider === 'credits' ? '象筹支付' : '')),
    status: str(o.status),
    createdAt: o.createdAt ?? o.created_at ?? o.time,
  };
}

function OrdersSection() {
  const [user, setUser] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  function queryString(withPage: boolean, pageOverride?: number): string {
    const params = new URLSearchParams();
    if (user.trim()) params.set('user', user.trim());
    if (status) params.set('status', status);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (withPage) {
      params.set('page', String(pageOverride ?? page));
      params.set('pageSize', String(pageSize));
    }
    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }

  async function load(nextPage = page) {
    setLoading(true);
    setError('');
    const result = await accountRequest<unknown>(`/api/admin/orders${queryString(true, nextPage)}`);
    setLoading(false);
    setLoaded(true);
    if (!result.ok) { setError(result.message); setOrders([]); setTotal(null); return; }
    const root = rec(result.data);
    setOrders(pickList(result.data, ['orders', 'items', 'rows', 'list']).map(parseOrder));
    setTotal(root.total != null ? num(root.total) : root.count != null ? num(root.count) : null);
    setPage(nextPage);
  }

  useEffect(() => { void load(1); }, []);

  async function exportCsv() {
    setError('');
    setNote('');
    const result = await downloadCsv(`/api/admin/orders/export${queryString(false)}`, 'kuixiang-orders.csv');
    if (!result.ok) setError(result.message);
    else setNote('CSV 已开始下载（按当前筛选条件导出）。');
  }

  return (
    <section className="panel stack">
      <h2 className="serif">订单</h2>
      <form className="admin-row" onSubmit={(event) => { event.preventDefault(); void load(1); }}>
        <input style={{ ...inputStyle, flex: '1 1 160px' }} value={user} onChange={(event) => setUser(event.target.value)} placeholder="用户：手机 / 邮箱 / 编号" aria-label="按用户筛选" />
        <select style={{ ...inputStyle, flex: '0 1 130px' }} value={status} onChange={(event) => setStatus(event.target.value)} aria-label="按状态筛选">
          <option value="">全部状态</option>
          <option value="pending">待支付</option>
          <option value="paid">已支付</option>
          <option value="cancelled">已取消</option>
          <option value="expired">已过期</option>
        </select>
        <input style={{ ...inputStyle, flex: '0 1 150px' }} type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="开始日期" />
        <input style={{ ...inputStyle, flex: '0 1 150px' }} type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="结束日期" />
        <button className="btn gold" type="submit" disabled={loading}>{loading ? '读取中…' : '查询'}</button>
        <button className="btn line" type="button" onClick={() => void exportCsv()}>导出 CSV</button>
      </form>
      {error && <p className="field-error">订单还没读到：{error}</p>}
      {note && <p className="note">{note}</p>}
      {loaded && !error && orders.length === 0 && <p className="note">没有符合条件的订单。</p>}
      {orders.length > 0 && (
        <div style={tableWrapStyle}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={headCellStyle}>订单号</th>
                <th style={headCellStyle}>用户</th>
                <th style={headCellStyle}>备注</th>
                <th style={headCellStyle}>金额</th>
                <th style={headCellStyle}>支付方式</th>
                <th style={headCellStyle}>状态</th>
                <th style={headCellStyle}>创建时间</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order, index) => (
                <tr key={order.id || index}>
                  <td style={cellStyle}>{order.id || '—'}</td>
                  <td style={cellStyle}>{order.userLabel || '—'}</td>
                  <td style={cellStyle}>{order.note || '—'}</td>
                  <td style={{ ...cellStyle, whiteSpace: 'nowrap' }}>{yuan(order.totalCents || order.amountCents)}</td>
                  <td style={{ ...cellStyle, whiteSpace: 'nowrap' }}>{order.paymentMethod || '—'}{order.creditUsed > 0 ? ` · ${order.creditUsed} 象筹` : ''}{order.status === 'paid' && order.cashCents > 0 ? ` · 现金 ${yuan(order.cashCents)}` : ''}</td>
                  <td style={{ ...cellStyle, whiteSpace: 'nowrap' }}>{statusLabel(order.status)}</td>
                  <td style={{ ...cellStyle, whiteSpace: 'nowrap' }}>{when(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} total={total} pageSize={pageSize} onPage={(next) => void load(Math.max(1, next))} />
    </section>
  );
}

/* ---------- 内容管理 ---------- */

function parseContent(data: unknown): ContentItem[] {
  const list = pickList(data, ['items', 'content', 'contents', 'rows', 'list']);
  if (list.length) {
    return list.map((row, index) => {
      const o = rec(row);
      const rawValue = o.value ?? o.body ?? o.content ?? o.text ?? '';
      return {
        key: str(o.key || o.id || o.name || index),
        title: str(o.title || o.label || o.name || o.key || o.id || `内容 ${index + 1}`),
        value: typeof rawValue === 'string' ? rawValue : JSON.stringify(rawValue, null, 2),
        defaultValue: str(o.defaultValue),
        overridden: Boolean(o.overridden),
        updatedAt: o.updatedAt ?? o.updated_at,
      };
    });
  }
  const root = rec(data);
  const map = Object.keys(rec(root.content)).length ? rec(root.content) : root;
  return Object.keys(map)
    .filter((key) => key !== 'ok')
    .map((key) => {
      const value = map[key];
      const o = rec(value);
      const rawValue = Object.keys(o).length ? (o.value ?? o.body ?? o.content ?? o.text ?? value) : value;
      return {
        key,
        title: str(o.title || o.label || key),
        value: typeof rawValue === 'string' ? rawValue : JSON.stringify(rawValue, null, 2),
        defaultValue: '',
        overridden: false,
        updatedAt: o.updatedAt ?? o.updated_at,
      };
    });
}

function ContentSection() {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [pickedKey, setPickedKey] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const picked = items.find((item) => item.key === pickedKey) ?? items[0] ?? null;
  const keyword = search.trim().toLowerCase();
  const visible = (keyword
    ? items.filter((item) => item.title.toLowerCase().indexOf(keyword) >= 0 || item.key.toLowerCase().indexOf(keyword) >= 0)
    : items).slice(0, 300);

  async function load() {
    setLoading(true);
    const result = await accountRequest<unknown>('/api/admin/content');
    setLoading(false);
    if (!result.ok) { setError(result.message); setItems([]); return; }
    setError('');
    const parsed = parseContent(result.data);
    setItems(parsed);
    if (parsed.length) {
      setPickedKey(parsed[0].key);
      setDraft(parsed[0].value);
    }
  }

  useEffect(() => { void load(); }, []);

  async function put(value: string, doneNote: string) {
    if (!picked) return;
    setSaving(true);
    setError('');
    setNote('');
    const result = await accountRequest<{ item?: unknown }>('/api/admin/content', {
      method: 'PUT',
      body: JSON.stringify({ key: picked.key, value }),
    });
    setSaving(false);
    if (!result.ok) { setError(result.message); return; }
    const fresh = result.data.item ? parseContent([result.data.item])[0] : null;
    const next = fresh ?? { ...picked, value: value || picked.defaultValue, overridden: Boolean(value) };
    setItems(items.map((item) => (item.key === picked.key ? next : item)));
    setDraft(next.value);
    setNote(doneNote);
  }

  return (
    <section className="panel stack">
      <div className="admin-row" style={{ justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ margin: 0 }}>内容管理</h2>
        <button className="btn line" type="button" disabled={loading} onClick={() => void load()}>{loading ? '读取中…' : '刷新'}</button>
      </div>
      {error && <p className="field-error">内容还没读到 / 没保存上：{error}</p>}
      {note && <p className="note">{note}</p>}
      {!loading && !error && items.length === 0 && <p className="note">还没有可编辑的内容。</p>}
      {picked && (
        <>
          <label className="field">搜索内容（共 {items.length} 项，可搜签号、页面或键名）
            <input style={{ ...inputStyle, width: '100%' }} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="例如：第8签、首页、faq" />
          </label>
          <label className="field">选择内容
            <select
              style={{ ...inputStyle, width: '100%' }}
              value={picked.key}
              onChange={(event) => {
                const next = items.find((item) => item.key === event.target.value);
                setPickedKey(event.target.value);
                setDraft(next ? next.value : '');
                setNote('');
              }}
            >
              {visible.map((item) => <option key={item.key} value={item.key}>{item.title}（{item.key}）{item.overridden ? ' · 已改' : ''}</option>)}
            </select>
          </label>
          <p className="note">{picked.overridden ? `已修改过${picked.updatedAt != null ? `，上次更新 ${when(picked.updatedAt)}` : ''}。` : '当前是内置默认文案。'}</p>
          <label className="field">内容
            <textarea
              style={{ ...inputStyle, height: 'auto', minHeight: 180, padding: 10, width: '100%', lineHeight: 1.6 }}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={10}
            />
          </label>
          <div className="admin-row">
            <button className="btn gold" type="button" disabled={saving || draft === picked.value || !draft.trim()} onClick={() => void put(draft, `「${picked.title}」已保存。`)}>
              {saving ? '保存中…' : '保存'}
            </button>
            {picked.overridden && (
              <button className="btn line" type="button" disabled={saving} onClick={() => void put('', `「${picked.title}」已恢复内置默认。`)}>恢复内置默认</button>
            )}
            {draft !== picked.value && <span className="note">有未保存的修改。</span>}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- 操作日志 ---------- */

const AUDIT_ACTION: Record<string, string> = {
  'user.disable': '封禁用户', 'user.enable': '解封用户',
  'user.password_reset': '重置密码', 'user.adjust': '调整余额',
  'user.create': '新建账户', 'content.update': '修改内容', 'content.revert': '恢复内容默认',
};

function parseAudit(row: unknown, index: number): AuditRow {
  const o = rec(row);
  const rawDetail = o.detail ?? o.note ?? o.reason ?? o.message ?? o.description;
  let detail = '';
  if (typeof rawDetail === 'string') detail = rawDetail;
  else if (rawDetail && typeof rawDetail === 'object') {
    const d = rec(rawDetail);
    detail = str(d.reason || d.preview || d.note || '') || JSON.stringify(rawDetail);
  }
  const action = str(o.action || o.kind || o.type || o.event);
  return {
    id: str(o.id || index),
    actor: str(o.actorLabel || o.actor || o.adminLabel || o.admin || o.operator),
    action: AUDIT_ACTION[action] ?? action,
    target: str(o.targetLabel || o.target || o.userLabel || o.userId || o.subject),
    detail,
    createdAt: o.createdAt ?? o.created_at ?? o.time,
  };
}

function AuditSection() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function load(nextPage = page) {
    setLoading(true);
    const result = await accountRequest<unknown>(`/api/admin/audit?page=${nextPage}&pageSize=${pageSize}`);
    setLoading(false);
    setLoaded(true);
    if (!result.ok) { setError(result.message); setRows([]); setTotal(null); return; }
    setError('');
    const root = rec(result.data);
    setRows(pickList(result.data, ['entries', 'items', 'logs', 'rows', 'list', 'audit']).map(parseAudit));
    setTotal(root.total != null ? num(root.total) : root.count != null ? num(root.count) : null);
    setPage(nextPage);
  }

  useEffect(() => { void load(1); }, []);

  return (
    <section className="panel stack">
      <div className="admin-row" style={{ justifyContent: 'space-between' }}>
        <h2 className="serif" style={{ margin: 0 }}>操作日志</h2>
        <button className="btn line" type="button" disabled={loading} onClick={() => void load(page)}>{loading ? '读取中…' : '刷新'}</button>
      </div>
      {error && <p className="field-error">操作日志还没读到：{error}</p>}
      {loaded && !error && rows.length === 0 && <p className="note">还没有操作记录。</p>}
      {rows.length > 0 && (
        <div style={tableWrapStyle}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={headCellStyle}>时间</th>
                <th style={headCellStyle}>操作者</th>
                <th style={headCellStyle}>动作</th>
                <th style={headCellStyle}>对象</th>
                <th style={headCellStyle}>详情 / 原因</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td style={{ ...cellStyle, whiteSpace: 'nowrap' }}>{when(row.createdAt)}</td>
                  <td style={cellStyle}>{row.actor || '—'}</td>
                  <td style={cellStyle}>{row.action || '—'}</td>
                  <td style={cellStyle}>{row.target || '—'}</td>
                  <td style={cellStyle}>{row.detail || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} total={total} pageSize={pageSize} onPage={(next) => void load(Math.max(1, next))} />
    </section>
  );
}

/* ---------- 用户：原有查找 / 新建 / 调整 + 封禁解封 / 重置密码 ---------- */

function UsersSection() {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<ListedUser[]>([]);
  const [log, setLog] = useState<LogRow[]>([]);
  const [picked, setPicked] = useState<ListedUser | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [balance, setBalance] = useState('0');
  const [openNote, setOpenNote] = useState('开户');
  const [delta, setDelta] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [banReason, setBanReason] = useState('');
  const [oneTimePassword, setOneTimePassword] = useState('');
  const [copied, setCopied] = useState(false);

  async function load(q = query) {
    const [people, activity] = await Promise.all([
      accountRequest<{ users: ListedUser[] }>(`/api/admin/users?q=${encodeURIComponent(q)}`),
      accountRequest<{ entries: LogRow[] }>('/api/admin/log'),
    ]);
    if (!people.ok) {
      setError(people.message);
      return;
    }
    setError('');
    setUsers(people.data.users);
    setPicked((current) => (current ? people.data.users.find((item) => item.id === current.id) ?? current : current));
    if (activity.ok) setLog(activity.data.entries);
  }

  useEffect(() => { void load(''); }, []);

  async function toggleStatus() {
    if (!picked) return;
    const disabling = !picked.disabled;
    if (!banReason.trim()) {
      setError(disabling ? '封禁必须填写原因。' : '解封必须填写原因。');
      return;
    }
    setError('');
    const result = await accountRequest(`/api/admin/users/${picked.id}/status`, {
      method: 'POST',
      body: JSON.stringify({ disabled: disabling, reason: banReason.trim() }),
    });
    if (!result.ok) { setError(result.message); return; }
    setNote(disabling ? `已封禁 ${picked.displayName}。` : `已解封 ${picked.displayName}。`);
    setBanReason('');
    void load(query);
  }

  async function resetPassword() {
    if (!picked) return;
    setError('');
    setOneTimePassword('');
    setCopied(false);
    const body = nextPassword ? { password: nextPassword } : {};
    const result = await accountRequest<{ password?: string }>(`/api/admin/users/${picked.id}/password`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (!result.ok) { setError(result.message); return; }
    setNextPassword('');
    if (result.data.password) {
      setOneTimePassword(result.data.password);
      setNote(`已重置 ${picked.displayName} 的密码，旧登录已退出。新密码只显示这一次：`);
    } else {
      setNote('密码已重置，旧登录已退出。');
    }
  }

  return (
    <>
      {error && <p className="field-error">{error}</p>}
      {note && <p className="note">{note}</p>}
      {oneTimePassword && (
        <div style={{ ...cardStyle, borderColor: '#e9cf8e' }} role="alert">
          <p className="note" style={{ margin: '0 0 6px' }}>一次性新密码（只显示这一次，关掉后无法再看，请马上转交用户）：</p>
          <div className="admin-row">
            <b className="serif" style={{ fontSize: 20, letterSpacing: 1, wordBreak: 'break-all' }}>{oneTimePassword}</b>
            <button className="btn line" type="button" onClick={() => void copyText(oneTimePassword).then(() => setCopied(true))}>{copied ? '已复制' : '复制'}</button>
            <button className="btn ghost" type="button" onClick={() => { setOneTimePassword(''); setCopied(false); }}>我已记下，关闭</button>
          </div>
        </div>
      )}
      <div className="admin-grid">
        <section className="panel stack">
          <h2 className="serif">查找用户</h2>
          <form className="admin-row" onSubmit={(event) => { event.preventDefault(); void load(query); }}>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="手机、邮箱或编号" aria-label="搜索用户" />
            <button className="btn gold" type="submit">搜索</button>
          </form>
          <ul className="admin-users">
            {users.map((item) => (
              <li key={item.id}>
                <button type="button" className={picked?.id === item.id ? 'on' : ''} onClick={() => { setPicked(item); setOneTimePassword(''); }}>
                  <b>{item.displayName}</b>
                  <span>{item.phone || item.email || item.username || item.id}</span>
                  <em>{item.balance} 象筹{item.disabled ? ' · 已封禁' : ''}{item.role === 'admin' ? ' · 管理' : ''}</em>
                </button>
              </li>
            ))}
          </ul>
          {users.length === 0 && <p className="note">没有匹配的用户。</p>}
        </section>
        <section className="panel stack">
          <h2 className="serif">新建账户</h2>
          <form className="stack" onSubmit={(event) => {
            event.preventDefault();
            void accountRequest('/api/admin/users', {
              method: 'POST',
              body: JSON.stringify({
                username, email, phone, password,
                balance: Number(balance),
                note: openNote,
                displayName: username || email || phone,
              }),
            }).then((result) => {
              if (!result.ok) { setError(result.message); return; }
              setNote('账户已建好。');
              setPassword('');
              void load(query);
            });
          }}>
            <label className="field">用户名<input value={username} onChange={(event) => setUsername(event.target.value)} /></label>
            <label className="field">邮箱<input value={email} onChange={(event) => setEmail(event.target.value)} inputMode="email" /></label>
            <label className="field">手机号<input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="numeric" /></label>
            <label className="field">初始密码<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" /></label>
            <label className="field">初始象筹<input value={balance} onChange={(event) => setBalance(event.target.value)} inputMode="numeric" /></label>
            <label className="field">说明<input value={openNote} onChange={(event) => setOpenNote(event.target.value)} /></label>
            <button className="btn gold" type="submit">创建账户</button>
          </form>
        </section>
      </div>
      {picked && (
        <section className="panel stack">
          <h2 className="serif">{picked.displayName}{picked.disabled ? '（已封禁）' : ''}</h2>
          <p className="note">{picked.id} · 现有 {picked.balance} 象筹</p>
          {picked.creditsBySource && <p className="note">余额构成：充值入账 {picked.creditsBySource.recharge} · 后台调整 {picked.creditsBySource.adjust} · 赠送签到 {picked.creditsBySource.grant} · 已消耗 {picked.creditsBySource.spent} 象筹</p>}
          <form className="admin-row" onSubmit={(event) => {
            event.preventDefault();
            void accountRequest(`/api/admin/users/${picked.id}/adjust`, {
              method: 'POST',
              body: JSON.stringify({ delta: Number(delta), note: adjustNote }),
            }).then((result) => {
              if (!result.ok) { setError(result.message); return; }
              setNote('余额已记下。');
              setAdjustNote('');
              setDelta('');
              void load(query);
            });
          }}>
            <input value={delta} onChange={(event) => setDelta(event.target.value)} placeholder="正数充入，负数扣减" aria-label="调整金额" inputMode="numeric" />
            <input value={adjustNote} onChange={(event) => setAdjustNote(event.target.value)} placeholder="说明，必填" aria-label="调整说明" />
            <button className="btn gold" type="submit">入账</button>
          </form>
          <div className="admin-row">
            <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} placeholder="新密码（留空则系统生成）" aria-label="新密码" autoComplete="new-password" />
            <button className="btn line" type="button" onClick={() => void resetPassword()}>重置密码</button>
          </div>
          <div className="admin-row">
            <input
              value={banReason}
              onChange={(event) => setBanReason(event.target.value)}
              placeholder={picked.disabled ? '解封原因（必填）' : '封禁原因（必填）'}
              aria-label="封禁或解封原因"
            />
            <button className="btn line" type="button" onClick={() => void toggleStatus()}>{picked.disabled ? '解封' : '封禁'}</button>
          </div>
        </section>
      )}
      <section className="panel stack">
        <h2 className="serif">充值与调整</h2>
        {log.length === 0 ? <p className="note">还没有记录。</p> : (
          <ul className="admin-log">
            {log.map((row) => (
              <li key={`${row.kind}-${row.id}`}>
                <b>{row.kind === 'adjust' ? '调整' : '充值'}</b>
                <span>{row.userLabel}</span>
                <em>{row.amount > 0 ? '+' : ''}{row.amount}</em>
                <small>{row.note || '—'}</small>
                <small>{row.actorLabel} · {when(row.createdAt)}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/* ---------- 页面 ---------- */

const TABS = [
  { id: 'stats', label: '总览' },
  { id: 'orders', label: '订单' },
  { id: 'users', label: '用户' },
  { id: 'content', label: '内容' },
  { id: 'audit', label: '日志' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function AdminPage() {
  const { phase, user } = useAccount();
  const [tab, setTab] = useState<TabId>('stats');

  if (phase === 'loading') return <p className="note">正在读取会话…</p>;
  if (!user) return <section className="panel admin-page admin-empty"><p>请先用管理员账户登录，再回到这一页。</p><button className="btn gold" type="button" onClick={() => window.dispatchEvent(new Event('kuixiang-open-login'))}>去登录</button></section>;
  if (user.role !== 'admin') return <section className="panel admin-page admin-empty"><p>当前账户没有管理权限，请换管理员账户登录。</p><button className="btn gold" type="button" onClick={() => window.dispatchEvent(new Event('kuixiang-open-login'))}>换账户登录</button></section>;

  return (
    <div className="admin-page">
      <header>
        <p className="note">统计、订单、用户、内容和操作日志。每一笔加减、每一次封禁都要写说明。</p>
      </header>
      <div className="segmented admin-tabs" role="tablist" aria-label="后台分区">
        {TABS.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'on' : ''} onClick={() => setTab(item.id)}>{item.label}</button>
        ))}
      </div>
      {tab === 'stats' && <StatsSection />}
      {tab === 'orders' && <OrdersSection />}
      {tab === 'users' && <UsersSection />}
      {tab === 'content' && <ContentSection />}
      {tab === 'audit' && <AuditSection />}
    </div>
  );
}
