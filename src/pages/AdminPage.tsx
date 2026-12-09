import { useEffect, useState } from 'react';
import { useAccount } from '../account.tsx';
import { accountRequest } from '../lib/account-client.ts';

type ListedUser = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  username: string | null;
  balance: number;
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

function when(ms: number): string {
  return new Date(ms).toLocaleString('zh-CN', { hour12: false });
}

export function AdminPage() {
  const { phase, user } = useAccount();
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
    if (activity.ok) setLog(activity.data.entries);
  }

  useEffect(() => {
    if (user?.role === 'admin') void load('');
  }, [user?.id, user?.role]);

  if (phase === 'loading') return <p className="note">正在读取会话…</p>;
  if (!user) return <section className="panel admin-page"><h1 className="serif">管理</h1><p>请先用管理员账户登录。</p></section>;
  if (user.role !== 'admin') return <section className="panel admin-page"><h1 className="serif">管理</h1><p>没有管理权限。</p></section>;

  return (
    <div className="admin-page">
      <header>
        <h1 className="serif">管理</h1>
        <p className="note">用户、余额和流水。每一笔加减都要写说明。</p>
      </header>
      {error && <p className="field-error">{error}</p>}
      {note && <p className="note">{note}</p>}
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
                <button type="button" className={picked?.id === item.id ? 'on' : ''} onClick={() => setPicked(item)}>
                  <b>{item.displayName}</b>
                  <span>{item.phone || item.email || item.username || item.id}</span>
                  <em>{item.balance} 象筹{item.disabled ? ' · 已停用' : ''}{item.role === 'admin' ? ' · 管理' : ''}</em>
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
          <h2 className="serif">{picked.displayName}</h2>
          <p className="note">{picked.id} · 现有 {picked.balance} 象筹</p>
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
          <form className="admin-row" onSubmit={(event) => {
            event.preventDefault();
            void accountRequest(`/api/admin/users/${picked.id}/password`, {
              method: 'POST',
              body: JSON.stringify({ password: nextPassword }),
            }).then((result) => {
              if (!result.ok) { setError(result.message); return; }
              setNote('密码已重置，旧登录已退出。');
              setNextPassword('');
            });
          }}>
            <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} placeholder="新密码" aria-label="新密码" autoComplete="new-password" />
            <button className="btn line" type="submit">重置密码</button>
            <button className="btn line" type="button" onClick={() => void accountRequest(`/api/admin/users/${picked.id}/status`, {
              method: 'POST',
              body: JSON.stringify({ disabled: !picked.disabled }),
            }).then((result) => {
              if (!result.ok) { setError(result.message); return; }
              setNote(picked.disabled ? '已启用。' : '已停用。');
              void load(query);
            })}>{picked.disabled ? '启用' : '停用'}</button>
          </form>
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
    </div>
  );
}
