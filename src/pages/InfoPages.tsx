import { useState } from 'react';
import { GROUPS, PAGE_TITLE, type RouteId } from '../components/nav-data.ts';
import { FAQ, CONTACT_EMAIL, sitePage, type SitePageId } from '../lib/site.ts';

export function ProsePage({ id }: { id: SitePageId }) {
  const page = sitePage(id);
  return (
    <article className="prose">
      {page.sections.map((section) => (
        <section key={section.h}>
          <h2 className="serif">{section.h}</h2>
          {section.p.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>
      ))}
    </article>
  );
}

export function FaqPage() {
  const [open, setOpen] = useState(0);
  return (
    <div className="faq">
      {FAQ.map((item, index) => {
        const on = open === index;
        return (
          <div className={on ? 'faq-item on' : 'faq-item'} key={item.q}>
            <button
              type="button"
              aria-expanded={on}
              onClick={() => setOpen(on ? -1 : index)}
            >
              <span>{item.q}</span>
              <i aria-hidden="true">{on ? '−' : '+'}</i>
            </button>
            {on && <p>{item.a}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const ready = CONTACT_EMAIL.includes('@');
  function send() {
    const subject = encodeURIComponent(`揆象反馈${name ? ` · ${name}` : ''}`);
    const body = encodeURIComponent(`${message}\n\n—— ${name || '未留名'}`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }
  return (
    <div className="prose">
      <p>计算都在你的浏览器里，这页只负责把话交给邮件软件。站点不保存表单内容。</p>
      {ready ? (
        <p>来信请寄 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>。</p>
      ) : (
        <p>联系邮箱尚未公布。下面的话可以先写好，等邮箱填上之后再寄出。</p>
      )}
      <form className="stack" onSubmit={(event) => { event.preventDefault(); if (ready) send(); }}>
        <label className="field">怎么称呼
          <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
        </label>
        <label className="field">想说的话
          <textarea rows={5} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <button className="btn" type="submit" disabled={!ready || message.trim().length === 0}>
          {ready ? '打开邮件' : '邮箱尚未公布'}
        </button>
      </form>
    </div>
  );
}

export function SitemapPage({ go }: { go: (id: RouteId) => void }) {
  const info: Array<[RouteId, string]> = [
    ['desk', '首页'],
    ['about', '关于揆象'],
    ['guide', '使用指南'],
    ['faq', '常见问题'],
    ['method', '玄算说明'],
    ['contact', '联系我们'],
    ['terms', '用户协议'],
    ['privacy', '隐私说明'],
    ['account', '账户'],
    ['invite', '引介'],
    ['recharge', '象筹'],
    ['offering', '献案'],
  ];
  return (
    <div className="sitemap">
      <ul>
        {info.map(([id, label]) => (
          <li key={id}><button type="button" onClick={() => go(id)}>{label}</button></li>
        ))}
      </ul>
      {GROUPS.map((group) => (
        <section key={group.id}>
          <h2 className="serif">
            <button type="button" onClick={() => go(`group-${group.slug}`)}>{group.label}</button>
          </h2>
          <ul>
            {group.items.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => go(item.id)}>{PAGE_TITLE[item.id]}</button>
                <span>{item.blurb}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function NotFoundPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <div className="not-found">
      <span className="desk-mark" aria-hidden="true" />
      <p>这个地址没有对应的页面。可能是旧链接写错了，或这一页还没有做。</p>
      <div className="row">
        <button className="btn" type="button" onClick={() => go('desk')}>回到首页</button>
        <button className="btn line" type="button" onClick={() => go('sitemap')}>站点地图</button>
      </div>
    </div>
  );
}
