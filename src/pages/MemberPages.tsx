import { useEffect, useState, type FormEvent } from 'react';
import { useAccount } from '../account.tsx';
import { copyText } from '../lib/clipboard.ts';
import QRCode from 'qrcode';
import { accountRequest, isValidPhone, normalizePhone, requestSmsCode, smsFailureMessage, type AccountUser } from '../lib/account-client.ts';
import { CREDIT_PACKS, formatChineseDateTime, formatYuan, OFFERING_SPENDS, PRODUCTS, type OfferingSpend } from '../lib/account-model.ts';
import type { RouteId } from '../components/nav-data.ts';

function Callout({ children }: { children: string }) {
  return <p className="callout">{children}</p>;
}

/** 发码倒计时（秒）。start 后每秒递减到 0；组件卸载自动清理。 */
function useCountdown(): { seconds: number; start: (from?: number) => void } {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return { seconds, start: (from = 60) => setSeconds(from) };
}

function maskPhone(phone: string): string {
  const digits = normalizePhone(phone);
  return digits.length === 11 ? `${digits.slice(0, 3)}****${digits.slice(7)}` : phone;
}

/** 账号页绑定 / 换绑手机号：短信发码（60 秒倒计时）+ 验证码绑定。 */
function BindPhone() {
  const { refresh, user, smsEnabled } = useAccount();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const countdown = useCountdown();
  const bound = user?.phone ? maskPhone(user.phone) : '';
  if (!smsEnabled) {
    return (
      <div className="stack">
        <h3 className="serif">绑定手机号</h3>
        <p className="note">{user?.phone ? `已绑定 ${maskPhone(user.phone)}。` : '短信暂未开通，暂时不能绑定手机号。请先用邮箱和密码。'}</p>
      </div>
    );
  }

  async function sendCode() {
    setError('');
    setText('');
    if (!isValidPhone(phone)) { setError('请填 11 位手机号。'); return; }
    setBusy(true);
    const result = await requestSmsCode(phone);
    setBusy(false);
    if (!result.ok) { setError(smsFailureMessage(result)); return; }
    countdown.start(60);
    setText('验证码已发送到手机，请查收短信后填入。');
  }

  async function bind(event: FormEvent) {
    event.preventDefault();
    setError('');
    setText('');
    if (!isValidPhone(phone)) { setError('请填 11 位手机号。'); return; }
    if (code.trim().length < 4) { setError('请填短信验证码。'); return; }
    setBusy(true);
    const result = await accountRequest<{ user?: AccountUser }>('/api/auth/phone/bind', {
      method: 'POST',
      body: JSON.stringify({ phone: normalizePhone(phone), code: code.trim() }),
    });
    setBusy(false);
    if (!result.ok) { setError(smsFailureMessage(result)); return; }
    setCode('');
    setText('手机号已绑定。之后可以用短信验证码登录。');
    await refresh();
  }

  return (
    <form className="stack" onSubmit={(event) => void bind(event)}>
      <h3 className="serif">绑定手机号</h3>
      <p className="note">{bound ? `已绑定 ${bound}。换绑会覆盖旧号码。` : '还没有绑定手机号。绑定后可以用短信验证码登录。'}</p>
      <label className="field">{bound ? '新手机号' : '手机号'}
        <input value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" inputMode="numeric" placeholder="11 位手机号" />
      </label>
      <div className="actions">
        <label className="field grow">短信验证码
          <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} placeholder="6 位验证码" />
        </label>
        <button className="btn line" type="button" disabled={busy || countdown.seconds > 0 || !isValidPhone(phone)} onClick={() => void sendCode()}>
          {countdown.seconds > 0 ? `重新发送（${countdown.seconds}秒）` : '获取验证码'}
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}
      {text && <p className="note">{text}</p>}
      <button className="btn line" type="submit" disabled={busy || !isValidPhone(phone) || code.trim().length < 4}>{bound ? '换绑手机号' : '绑定手机号'}</button>
    </form>
  );
}

function Checkin() {
  const { refresh } = useAccount();
  const [text, setText] = useState('');
  return (
    <div className="actions">
      <button className="btn" type="button" onClick={() => void accountRequest<{ user: AccountUser }>('/api/checkin', { method: 'POST', body: '{}' }).then(async (result) => {
        setText(result.ok ? '今日已签到，象筹已记上一笔。' : result.message);
        if (result.ok) await refresh();
      })}>今日签到</button>
      {text && <span className="note">{text}</span>}
    </div>
  );
}

function PasswordForm({ label, needsCurrent }: { label: string; needsCurrent: boolean }) {
  const [password, setPassword] = useState('');
  const [current, setCurrent] = useState('');
  const [text, setText] = useState('');
  return (
    <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      void accountRequest('/api/account/password', { method: 'POST', body: JSON.stringify({ password, current }) }).then((result) => {
        setText(result.ok ? (needsCurrent ? '密码已更新。' : '密码已设置。之后仍可用验证码登录。') : result.message);
      });
    }}>
      {needsCurrent && (
        <label className="field">当前密码
          <input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" />
        </label>
      )}
      <label className="field">{label}
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
      </label>
      <button className="btn line" type="submit">{label}</button>
      {text && <p className="note">{text}</p>}
    </form>
  );
}

function ProfileTools() {
  const { refresh, user } = useAccount();
  const [name, setName] = useState(user?.displayName ?? '');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [advice, setAdvice] = useState('');
  const [text, setText] = useState('');
  return (
    <div className="stack">
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        void accountRequest('/api/account/profile', { method: 'POST', body: JSON.stringify({ displayName: name, email }) }).then(async (result) => {
          setText(result.ok ? '资料已更新。' : result.message);
          if (result.ok) await refresh();
        });
      }}>
        <h3 className="serif">资料</h3>
        <label className="field">称号下的称呼
          <input value={name} maxLength={5} onChange={(event) => setName(event.target.value.slice(0, 5))} />
        </label>
        <label className="field">换绑邮箱
          <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="留空则不改" />
        </label>
        <label className="field">榜上怎么显示
          <select value={user?.boardName === 'nick' ? 'nick' : 'mask'} onChange={(event) => {
            const boardName = event.target.value === 'nick' ? 'nick' : 'mask';
            void accountRequest('/api/account/profile', { method: 'POST', body: JSON.stringify({ boardName }) }).then(async (result) => {
              setText(result.ok ? (boardName === 'nick' ? '榜上会显示称呼。' : '榜上仍打码。') : result.message);
              if (result.ok) await refresh();
            });
          }}>
            <option value="mask">打码</option>
            <option value="nick">称呼</option>
          </select>
        </label>
        <p className="note">预览：{user?.boardName === 'nick' ? (user?.displayName || '称呼') : `${(user?.displayName || '名').slice(0, 1)}*`}</p>
        <button className="btn line" type="submit">保存资料</button>
      </form>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        void accountRequest<{ credited: number }>('/api/account/redeem', { method: 'POST', body: JSON.stringify({ code }) }).then(async (result) => {
          setText(result.ok ? `兑换成功，+${result.data.credited}` : result.message);
          if (result.ok) await refresh();
        });
      }}>
        <h3 className="serif">仙缘兑换码</h3>
        <label className="field">兑换码
          <input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
        </label>
        <button className="btn line" type="submit">兑换</button>
      </form>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const prev = JSON.parse(localStorage.getItem('kuixiang-advice') ?? '[]') as string[];
        localStorage.setItem('kuixiang-advice', JSON.stringify([advice, ...prev].slice(0, 20)));
        setAdvice('');
        setText('建议已留在这台浏览器。邮件未接通时不会寄出。');
      }}>
        <h3 className="serif">售后与建议</h3>
        <label className="field">想说的话
          <textarea value={advice} maxLength={200} onChange={(event) => setAdvice(event.target.value)} />
        </label>
        <button className="btn line" type="submit">记下</button>
      </form>
      {text && <p className="note">{text}</p>}
    </div>
  );
}

function AccountDesk() {
  const [rows, setRows] = useState<Array<{ id: string; delta: number; reason: string; label?: string; paymentMethod?: string }>>([]);
  const [coupons, setCoupons] = useState<Array<{ id: string; name: string; status: string; expiresAt?: number | null }>>([]);
  const [orders, setOrders] = useState<Array<{ id: string; productId?: string; status: string; amountCents?: number; cashCents?: number; creditUsed?: number; provider?: string | null; createdAt?: number; meta?: string }>>([]);
  useEffect(() => {
    void accountRequest<{ entries: Array<{ id: string; delta: number; reason: string; label?: string; paymentMethod?: string }> }>('/api/ledger').then((result) => {
      if (result.ok) setRows(result.data.entries ?? []);
    });
    void accountRequest<{ coupons: Array<{ id: string; name: string; status: string; expiresAt?: number | null }>; orders: Array<{ id: string; productId?: string; status: string; amountCents?: number; cashCents?: number; creditUsed?: number; provider?: string | null; createdAt?: number; meta?: string }> }>('/api/account').then((result) => {
      if (!result.ok) return;
      setCoupons(result.data.coupons ?? []);
      setOrders(result.data.orders ?? []);
    });
  }, []);
  return (
    <div className="stack">
      <section>
        <h3 className="serif">象筹流水</h3>
        {rows.length === 0 ? <p className="note">还没有流水。</p> : (
          <ul className="board">{rows.slice(0, 8).map((row) => <li key={row.id}>{row.label ?? row.reason} {row.delta > 0 ? '+' : ''}{row.delta} 象筹</li>)}</ul>
        )}
      </section>
      <section>
        <h3 className="serif">优惠券</h3>
        <p className="note">{coupons.filter((item) => item.status === 'open').length} 张可用</p>
        {coupons.length === 0 && <p className="note">卡包是空的。</p>}
        <ul className="coupon-pack">{coupons.map((item) => {
          const days = item.expiresAt ? Math.max(0, Math.ceil((item.expiresAt - Date.now()) / 86400000)) : null;
          return <li key={item.id}><b className="serif">{item.name}</b><span>{item.status === 'open' ? '可用' : item.status}</span>{days != null && <em>剩 {days} 天</em>}</li>;
        })}</ul>
      </section>
      <section>
        <h3 className="serif">充值记录</h3>
        {orders.length === 0 ? <p className="note">还没有充值订单。</p> : (
          <ul className="admin-log">
            {orders.slice(0, 12).map((item) => (
              <li key={item.id}>
                <b>{item.productId || '订单'}</b>
                <span>{item.provider === 'credits'
                  ? `象筹支付 ${item.creditUsed ?? 0} 象筹`
                  : (item.creditUsed ?? 0) > 0
                    ? `象筹抵扣 ${item.creditUsed} · 现金 ${((item.cashCents ?? 0) / 100).toFixed(2)} 元`
                    : `现金 ${((item.cashCents ?? item.amountCents ?? 0) / 100).toFixed(2)} 元`}</span>
                <em>{item.status === 'paid' ? '已支付' : item.status === 'pending' ? '待支付' : item.status}</em>
                <small>{item.meta || '—'}</small>
                <small>{item.createdAt ? new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false }) : ''}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function useInviteParam(): string {
  const [code] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('invite_code') || params.get('invite') || '').toUpperCase();
  });
  return code;
}

export function AccountPage({ go, dialog = false, onClose }: { go: (id: RouteId) => void; dialog?: boolean; onClose?: () => void }) {
  const { phase, user, message, refresh, smsEnabled } = useAccount();
  const invite = useInviteParam();
  const [mode, setMode] = useState<'login' | 'register' | 'otp'>(invite ? 'register' : 'login');
  const [otpChannel, setOtpChannel] = useState<'email' | 'phone'>('email');
  const countdown = useCountdown();
  const [code, setOtpCode] = useState('');
  const [login, setLogin] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [inviteCode, setCode] = useState(invite);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const blocked = phase === 'unconfigured' || phase === 'loading';

  async function sendOtpCode() {
    setError('');
    setNote('');
    if (otpChannel === 'phone' && !isValidPhone(phone)) { setError('请填 11 位手机号。'); return; }
    if (otpChannel === 'email' && !email.includes('@')) { setError('请填邮箱。'); return; }
    setBusy(true);
    const result = otpChannel === 'phone'
      ? await requestSmsCode(phone)
      : await accountRequest('/api/auth/otp/request', { method: 'POST', body: JSON.stringify({ email }) });
    setBusy(false);
    if (!result.ok) {
      setError(otpChannel === 'phone' ? smsFailureMessage(result) : result.message);
      return;
    }
    countdown.start(60);
    setNote(otpChannel === 'phone' ? '验证码已发送到手机，请查收短信。页面不会显示验证码。' : '验证码已发送到邮箱，请查收邮件。页面不会显示验证码。');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNote('');
    setBusy(true);
    const result = mode === 'login'
      ? await accountRequest<{ user: AccountUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ login, password }),
      })
      : mode === 'otp'
        ? await accountRequest<{ user: AccountUser }>(otpChannel === 'phone' ? '/api/auth/sms/verify' : '/api/auth/otp/verify', {
          method: 'POST',
          body: JSON.stringify(otpChannel === 'phone'
            ? { phone: normalizePhone(phone), code: code.trim(), displayName, invite: inviteCode.trim() }
            : { email, code: code.trim(), displayName, invite: inviteCode.trim() }),
        })
        : await accountRequest<{ user: AccountUser; invite: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, password, displayName, invite: inviteCode.trim() }),
        });
    setBusy(false);
    if (!result.ok) {
      setError(mode === 'otp' && otpChannel === 'phone' ? smsFailureMessage(result) : result.message);
      return;
    }
    if (mode === 'register' && 'invite' in result.data && result.data.invite === 'rejected') {
      setNote('账户已建好。引介码没有兑上，象筹没有增加。');
    }
    await refresh();
    onClose?.();
  }

  async function logout() {
    await accountRequest('/api/auth/logout', { method: 'POST', body: '{}' });
    await refresh();
  }

  return (
    <div className={dialog ? 'member auth-dialog' : 'member realm-page'}>
      {!dialog && <button className="btn line" type="button" onClick={() => go('desk')}>返回</button>}
      {dialog && <button className="dialog-x" type="button" onClick={onClose} aria-label="关闭">×</button>}
      <p className="lede">排盘仍在这台浏览器里完成。登录之后，命例会同步到这个账户。</p>
      {phase === 'unconfigured' && <Callout>{message || '账户服务还没有接通。排盘不受影响。'}</Callout>}
      {user ? (
        <section className="panel account-home">
          <div className="account-balance">
            <span>象筹</span>
            <b className="serif">{user.balance}</b>
            <em>{user.title}</em>
          </div>
          <div>
            <h2 className="serif">{user.displayName}</h2>
            <p className="note">{user.email || '未留邮箱'} · {user.phone || '未留手机号'}</p>
            <p className="note">献案已花 {user.offeringSpend} 象筹。100 象筹抵 1 元，最多抵一单的六成，不能提现。</p>
            <Checkin />
            <BindPhone />
            {user.hasPassword
              ? <PasswordForm label="修改密码" needsCurrent />
              : (
                <>
                  <p className="note">这个账户用验证码登录，没有密码，所以不提供修改密码。</p>
                  <PasswordForm label="设置密码" needsCurrent={false} />
                </>
              )}
            <div className="actions">
              {user.role === 'admin' && <button className="btn gold" type="button" onClick={() => go('admin')}>管理</button>}
              <button className="btn" type="button" onClick={() => go('offering')}>去献案</button>
              <button className="btn line" type="button" onClick={() => go('invite')}>引介</button>
              <button className="btn line" type="button" onClick={() => go('recharge')}>象筹</button>
              <button className="btn ghost" type="button" onClick={() => void logout()}>登出</button>
            </div>
            <section className="panel stack">
              <h3 className="serif">邀请好友</h3>
              <p className="note">新账户得 1000 象筹助力。好友实付再按一成记成象筹，没有累计上限。</p>
              <button className="btn line" type="button" onClick={() => go('invite')}>复制邀请码与链接</button>
            </section>
            <ProfileTools />
            <AccountDesk />
          </div>
        </section>
      ) : (
        <form className="panel auth-card" onSubmit={(event) => void submit(event)}>
          <div className="segmented" role="tablist" aria-label="登录或注册">
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>登录</button>
            <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>注册</button>
            <button type="button" className={mode === 'otp' ? 'on' : ''} onClick={() => { setMode('otp'); setOtpChannel(smsEnabled ? 'phone' : 'email'); }}>{smsEnabled ? '短信验证码' : '邮箱验证码'}</button>
          </div>
          {mode === 'login' ? (
            <>
              <label className="field">邮箱或手机号
                <input value={login} onChange={(event) => setLogin(event.target.value)} autoComplete="username" inputMode="email" />
              </label>
              {smsEnabled && <button className="btn line" type="button" onClick={() => { setMode('otp'); setOtpChannel('phone'); }}>用手机短信验证码登录 / 注册</button>}
            </>
          ) : mode === 'otp' ? (
            <>
              <p className="note">{otpChannel === 'phone' ? '手机号短信注册登录：填手机号获取验证码，新手机号验证后自动建号，老用户直接登录，不用设密码。' : '邮箱验证码注册登录：填邮箱获取验证码，新邮箱验证后自动建号，老用户直接登录，不用设密码。'}</p>
              {smsEnabled && (
              <div className="segmented" role="tablist" aria-label="验证码渠道">
                <button type="button" className={otpChannel === 'phone' ? 'on' : ''} onClick={() => setOtpChannel('phone')}>手机短信</button>
                <button type="button" className={otpChannel === 'email' ? 'on' : ''} onClick={() => setOtpChannel('email')}>邮箱</button>
              </div>
              )}
              {otpChannel === 'phone' ? (
                <label className="field">手机号
                  <input value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" inputMode="numeric" placeholder="11 位手机号" />
                </label>
              ) : (
                <label className="field">邮箱
                  <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" />
                </label>
              )}
              <div className="actions">
                <label className="field grow">验证码
                  <input value={code} onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} placeholder="6 位验证码" />
                </label>
                <button className="btn line" type="button" disabled={blocked || busy || countdown.seconds > 0 || (otpChannel === 'email' ? !email.includes('@') : !isValidPhone(phone))} onClick={() => void sendOtpCode()}>
                  {countdown.seconds > 0 ? `重新发送（${countdown.seconds}秒）` : '获取验证码'}
                </button>
              </div>
              <label className="field">怎么称呼（选填）
                <input value={displayName} onChange={(event) => setDisplayName(event.target.value.slice(0, 5))} autoComplete="nickname" maxLength={5} placeholder="最多五个字，可不填" />
              </label>
              <label className="field">邀请码（选填）
                <input value={inviteCode} onChange={(event) => setCode(event.target.value.toUpperCase())} autoComplete="off" maxLength={8} placeholder="没有邀请码可以留空" />
              </label>
              <p className="note">邀请码选填：没有邀请码也能注册登录，新人福报照常领取；填了好友的邀请码，你们各得一份回馈。</p>
            </>
          ) : (
            <>
              <label className="field">怎么称呼（选填）
                <input value={displayName} onChange={(event) => setDisplayName(event.target.value.slice(0, 5))} autoComplete="nickname" maxLength={5} placeholder="最多五个字，可不填" />
              </label>
              <label className="field">邮箱
                <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" />
              </label>
              <label className="field">邀请码（选填）
                <input value={inviteCode} onChange={(event) => setCode(event.target.value.toUpperCase())} autoComplete="off" maxLength={8} placeholder="没有邀请码可以留空" />
              </label>
              <p className="note">邀请码选填：没有邀请码也能注册，新人福报（1000 象筹和 3 张八折券）照常领取；填了好友的邀请码，你们各得一份回馈。</p>
              {smsEnabled && <button className="btn line" type="button" onClick={() => { setMode('otp'); setOtpChannel('phone'); }}>改用手机号短信验证码注册</button>}
            </>
          )}
          {mode !== 'otp' && (
            <label className="field">密码
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            </label>
          )}
          {error && <p className="field-error">{error}</p>}
          {note && <p className="note">{note}</p>}
          <button className="btn gold" type="submit" disabled={blocked || busy || (mode !== 'otp' && password.length < 8) || (mode === 'otp' && code.length < 6)}>
            {phase === 'unconfigured' ? '服务未接通' : busy ? '正在提交' : mode === 'login' ? '登录' : mode === 'otp' ? '用验证码登录 / 注册' : '注册'}
          </button>
          {mode === 'login' ? <p className="note">{smsEnabled ? '密码至少 8 位。忘了密码可以用短信或邮箱验证码登录。' : '密码至少 8 位。忘了密码可以用邮箱验证码登录。'}</p> : mode === 'otp' ? <p className="note">新账户送 1000 象筹，和 3 张七天内有效的八折券。100 象筹抵 1 元，最多抵一单的六成，不能和券一起用。验证码不会显示在页面上。</p> : <p className="note">密码至少 8 位。新账户送 1000 象筹，和 3 张七天内有效的八折券。100 象筹抵 1 元，最多抵一单的六成，不能和券一起用。</p>}
        </form>
      )}
    </div>
  );
}

type InviteItem = { code: string; usesLeft: number; createdAt: number };

export function InvitePage() {
  const { phase, user, message } = useAccount();
  const [invites, setInvites] = useState<InviteItem[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  async function load() {
    const result = await accountRequest<{ invites: InviteItem[] }>('/api/invites');
    if (result.ok) setInvites(result.data.invites);
  }

  useEffect(() => {
    if (user) void load();
  }, [user]);

  async function create() {
    setError('');
    const result = await accountRequest<{ code: string }>('/api/invites', { method: 'POST', body: '{}' });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await load();
  }

  async function copy(code: string) {
    const link = `${window.location.origin}/account?invite=${code}`;
    await copyText(link);
    setCopied(code);
  }

  async function poster(code: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1080;
    const pen = canvas.getContext('2d');
    if (!pen) return;
    const linkText = `${window.location.origin}/account?invite=${code}`;
    const qr = document.createElement('canvas');
    await QRCode.toCanvas(qr, linkText, { width: 360, margin: 1, color: { dark: '#160a16', light: '#f6e7c4' } });
    pen.fillStyle = '#160a16';
    pen.fillRect(0, 0, 720, 1080);
    pen.strokeStyle = '#e4d2a8';
    pen.strokeRect(36, 36, 648, 1008);
    pen.fillStyle = '#f6e7c4';
    pen.font = '64px serif';
    pen.fillText('揆象', 80, 160);
    pen.font = '28px sans-serif';
    pen.fillText(code, 80, 230);
    pen.drawImage(qr, 180, 300, 360, 360);
    pen.font = '22px sans-serif';
    pen.fillText(linkText, 80, 740);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `揆象-邀请-${code}.png`;
    link.click();
  }

  return (
    <div className="member invite-page">
      <section className="panel invite-hero">
        <p className="mast-kicker">引介</p>
        <h2 className="serif">{invites[0]?.code ?? '尚无引介码'}</h2>
        <div className="invite-rules">
          <p><b>新户</b>1000 象筹</p>
          <p><b>回馈</b>实付一成</p>
          <p><b>上限</b>一码五人</p>
        </div>
        {invites[0] && <button className="btn gold" type="button" onClick={() => void copy(invites[0].code)}>复制链接</button>}
      </section>
      <p className="lede">一枚引介码最多给 5 个新账户用。新账户另得 30 象筹，你得 15。好友以后实付的金额，再按一成记成象筹，券和象筹抵掉的部分不算。每人只能兑现一次，也不能用自己的码。</p>
      {phase === 'unconfigured' && <Callout>{message || '账户服务还没有接通。'}</Callout>}
      {!user && phase !== 'loading' && <Callout>登录之后才能生成引介码。</Callout>}
      <section className="panel">
        <div className="section-title">
          <h2 className="serif">我的引介码</h2>
          <button className="btn" type="button" onClick={() => void create()} disabled={!user || phase === 'unconfigured'}>生成</button>
        </div>
        {error && <p className="field-error">{error}</p>}
        {invites.length === 0 ? (
          <div className="empty-state">
            <span className="desk-mark" aria-hidden="true" />
            <p>还没有引介码。每人最多三枚。</p>
          </div>
        ) : (
          <ul className="invite-list">
            {invites.map((item) => (
              <li key={item.code}>
                <b className="serif">{item.code}</b>
                <span>还可用 {item.usesLeft} 次</span>
                <button className="btn line" type="button" onClick={() => void copy(item.code)}>{copied === item.code ? '已复制' : '复制链接'}</button>
                <button className="btn line" type="button" onClick={() => void poster(item.code)}>保存海报</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

type OrderItem = {
  id: string;
  sku: string;
  productId?: string;
  amountCents: number;
  cashCents?: number;
  points: number;
  status: 'pending' | 'paid' | 'cancelled' | 'expired';
  createdAt: number;
  expiresAt?: number;
};

const STATUS_LABEL = { pending: '待支付', paid: '已支付', cancelled: '已取消', expired: '已过期' };

function orderName(id: string): string {
  return CREDIT_PACKS.find((item) => item.id === id)?.name ?? PRODUCTS.find((item) => item.id === id)?.name ?? id;
}

function orderCredits(id: string): number {
  return CREDIT_PACKS.find((item) => item.id === id)?.credits ?? 0;
}

export function RechargePage() {
  const { phase, user, message, refresh } = useAccount();
  const [packId, setPackId] = useState<(typeof CREDIT_PACKS)[number]['id']>(CREDIT_PACKS[0].id);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const pack = CREDIT_PACKS.find((item) => item.id === packId) ?? CREDIT_PACKS[0];

  async function load() {
    const result = await accountRequest<{ orders: OrderItem[] }>('/api/recharge/orders');
    if (result.ok) setOrders(result.data.orders);
  }

  useEffect(() => {
    if (user) void load();
  }, [user]);

  async function confirm(provider: 'alipay' | 'wechat') {
    if (!user) {
      setNotice('请先登录。未登录不会生成订单。');
      return;
    }
    setBusy(provider);
    setNotice('');
    const result = await accountRequest<{
      order: OrderItem;
      message: string;
      checkout: { mode: string; url?: string; message?: string };
    }>('/api/recharge/orders', {
      method: 'POST',
      body: JSON.stringify({ productId: pack.id, provider }),
    });
    setBusy('');
    if (!result.ok) {
      setNotice(result.message);
      return;
    }
    if (result.data.checkout.mode === 'redirect' && result.data.checkout.url) {
      window.location.assign(result.data.checkout.url);
      return;
    }
    setNotice(result.data.checkout.message || result.data.message);
    await refresh();
    await load();
  }

  return (
    <div className="member recharge-page">
      <p className="lede">充值按档购买象筹。付清的通知到达之后才会入账，而且同一张订单只入一次。象筹仍只能抵扣事项，不能提现，也不能转让。</p>
      <p className="note">一百象筹抵一元，一单最多抵六成，不能和券一起用。</p>
      {phase === 'unconfigured' && <Callout>{message || '账户服务还没有接通，现在不能下单。'}</Callout>}
      <div className="recharge-layout">
        <section className="stack">
          <div className="panel balance-strip">
            <span>当前象筹</span>
            <b className="serif">{user ? user.balance : '—'}</b>
            <em>{user ? '未支付的订单不会改这个数字' : '登录后显示余额'}</em>
          </div>
          <div className="sku-grid">
            {CREDIT_PACKS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === pack.id ? 'panel sku on' : 'panel sku'}
                onClick={() => setPackId(item.id)}
              >
                <h2 className="serif">{item.name}</h2>
                <b>{formatYuan(item.amountCents)}</b>
                <p>{item.credits} 象筹</p>
                <p className="note">{item.note}</p>
              </button>
            ))}
          </div>
        </section>
        <aside className="panel stack order-summary">
          <h2 className="serif">本次订单</h2>
          <p><b>{pack.name}</b></p>
          <p>应付 {formatYuan(pack.amountCents)}</p>
          <p>付清后到账 {pack.credits} 象筹</p>
          <p className="note">现在 {user ? user.balance : 0}。若这单付清，会变成 {(user ? user.balance : 0) + pack.credits}。在那之前保持不变。</p>
          <button className="btn" type="button" disabled={!user || phase === 'unconfigured' || busy !== ''} onClick={() => void confirm('alipay')}>
            {busy === 'alipay' ? '正在记下' : '用支付宝支付'}
          </button>
          <button className="btn line" type="button" disabled={!user || phase === 'unconfigured' || busy !== ''} onClick={() => void confirm('wechat')}>
            {busy === 'wechat' ? '正在记下' : '用微信支付'}
          </button>
          {notice && <p className="callout">{notice}</p>}
        </aside>
      </div>
      <section className="panel">
        <h2 className="serif">订单</h2>
        {orders.length === 0 ? (
          <div className="empty-state">
            <span className="desk-mark" aria-hidden="true" />
            <p>{user ? '还没有订单。确认上面的档位后，会先出现待支付。' : '登录后才能看到自己的订单。'}</p>
          </div>
        ) : (
          <ul className="order-list">
            {orders.map((item) => {
              const id = item.productId || item.sku;
              const credits = orderCredits(id);
              return (
                <li key={item.id}>
                  <b>{orderName(id)}</b>
                  <span>{formatYuan(item.cashCents ?? item.amountCents)}{credits ? ` · 到账 ${credits} 象筹` : ''}</span>
                  <time>{formatChineseDateTime(item.createdAt)}</time>
                  <em className={`status is-${item.status}`}>{STATUS_LABEL[item.status]}</em>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

type BoardRow = {
  id: string;
  rank: number;
  name: string;
  title: string;
  offeringTitle: string;
  body: string;
  spend: number;
  likes: number;
};

export function OfferingPage() {
  const { phase, user, message, refresh } = useAccount();
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [spend, setSpend] = useState<OfferingSpend>(8);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState('');

  async function load() {
    const result = await accountRequest<{ offerings: BoardRow[] }>('/api/leaderboard');
    if (!result.ok) {
      setRows([]);
      setOffline(result.message);
      return;
    }
    setOffline('');
    setRows(result.data.offerings);
  }

  useEffect(() => { void load(); }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const result = await accountRequest('/api/offerings', {
      method: 'POST',
      body: JSON.stringify({ title, body, spend }),
    });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setTitle('');
    setBody('');
    await refresh();
    await load();
  }

  async function like(id: string) {
    const result = await accountRequest(`/api/offerings/${id}/like`, { method: 'POST', body: '{}' });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await load();
  }

  return (
    <div className="member offering-page">
      <p className="lede">献案按这一条花掉的象筹排列。名字打码，称号看累计花费。不寄物品，也不提供符咒。</p>
      <div className="danmaku" aria-hidden="true">
        {(rows ?? []).slice(0, 8).map((row) => <span key={row.id}>{row.offeringTitle} · {row.title}</span>)}
      </div>
      {(phase === 'unconfigured' || offline) && <Callout>{offline || message || '榜单还读不到。排盘不受影响。'}</Callout>}
      <div className="offering-layout">
        <form className="panel" onSubmit={(event) => void submit(event)}>
          <h2 className="serif">写一条</h2>
          <label className="field">标题
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={16} />
          </label>
          <label className="field">祝愿
            <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={80} rows={4} />
          </label>
          <fieldset className="spend-picks">
            <legend>花费</legend>
            {OFFERING_SPENDS.map((amount) => (
              <label key={amount} className={spend === amount ? 'on' : ''}>
                <input type="radio" name="spend" checked={spend === amount} onChange={() => setSpend(amount)} />
                {amount} 象筹
              </label>
            ))}
          </fieldset>
          {error && <p className="field-error">{error}</p>}
          <button className="btn" type="submit" disabled={!user || phase === 'unconfigured'}>
            {user ? `用 ${spend} 象筹写下` : '请先登录'}
          </button>
          {user && <p className="note">当前 {user.balance} 象筹。不够就不会写上，余额也不变。</p>}
        </form>
        <section className="panel">
          <h2 className="serif">案上</h2>
          {rows == null ? <p className="note">正在读取…</p> : offline ? (
            <div className="empty-state">
              <span className="desk-mark" aria-hidden="true" />
              <p>榜单还读不到。接通账户服务之后，这里按花费排列。</p>
            </div>
          ) : rows.length === 0 ? (
            <div className="empty-state">
              <span className="desk-mark" aria-hidden="true" />
              <p>案上还没有献词。</p>
            </div>
          ) : (
            <ol className="board">
              {rows.map((row) => (
                <li key={row.id} className="board-row">
                  <b className="rank">{row.rank}</b>
                  <div>
                    <strong className="serif">{row.offeringTitle}</strong>
                    <p>{row.body}</p>
                    <span className="note">{row.name} · {row.title}</span>
                  </div>
                  <div className="board-meta">
                    <span>{row.spend}</span>
                    <button className="btn ghost" type="button" onClick={() => void like(row.id)}>赞 {row.likes}</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
