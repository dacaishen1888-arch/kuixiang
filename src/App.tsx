import { lazy, Suspense, useEffect, useState } from 'react';
import { Shell } from './components/Shell.tsx';
import { DeskPage } from './pages/DeskPage.tsx';
import { GroupPage } from './pages/GroupPage.tsx';
import { RecordsPage } from './pages/RecordsPage.tsx';
import { ShushuPage } from './pages/ShushuPage.tsx';
import { ContactPage, FaqPage, NotFoundPage, ProsePage, SitemapPage } from './pages/InfoPages.tsx';
import { XiangweiPage } from './pages/XiangweiPage.tsx';
import { readRoute, routePath, type RouteId } from './components/nav-data.ts';
import { applySeo } from './lib/seo.ts';
import { AccountProvider } from './account.tsx';
import { ProfileProvider } from './state.tsx';

const BaziPage = lazy(() => import('./pages/BaziPage.tsx').then((m) => ({ default: m.BaziPage })));
const ZiweiPage = lazy(() => import('./pages/ZiweiPage.tsx').then((m) => ({ default: m.ZiweiPage })));
const QimenPage = lazy(() => import('./pages/QimenPage.tsx').then((m) => ({ default: m.QimenPage })));
const FengshuiPage = lazy(() => import('./pages/FengshuiPage.tsx').then((m) => ({ default: m.FengshuiPage })));
const AlmanacPage = lazy(() => import('./pages/AlmanacPage.tsx').then((m) => ({ default: m.AlmanacPage })));
const LotsPage = lazy(() => import('./pages/LotsPage.tsx').then((m) => ({ default: m.LotsPage })));
const DreamsPage = lazy(() => import('./pages/DreamsPage.tsx').then((m) => ({ default: m.DreamsPage })));
const NamingPage = lazy(() => import('./pages/NamingPage.tsx').then((m) => ({ default: m.NamingPage })));
const MatchPage = lazy(() => import('./pages/MatchPage.tsx').then((m) => ({ default: m.MatchPage })));
const LiuyaoPage = lazy(() => import('./pages/LiuyaoPage.tsx').then((m) => ({ default: m.LiuyaoPage })));
const TarotPage = lazy(() => import('./pages/TarotPage.tsx').then((m) => ({ default: m.TarotPage })));
const LanternPage = lazy(() => import('./pages/LanternPage.tsx').then((m) => ({ default: m.LanternPage })));
const QuietPage = lazy(() => import('./pages/QuietPage.tsx').then((m) => ({ default: m.QuietPage })));
const MeihuaPage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.MeihuaPage })));
const LiurenPage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.LiurenPage })));
const XiaoPage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.XiaoPage })));
const LenoPage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.LenoPage })));
const AstroPage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.AstroPage })));
const ZheriPage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.ZheriPage })));
const KlinePage = lazy(() => import('./pages/NewModules.tsx').then((m) => ({ default: m.KlinePage })));
const AccountPage = lazy(() => import('./pages/MemberPages.tsx').then((m) => ({ default: m.AccountPage })));
const InvitePage = lazy(() => import('./pages/MemberPages.tsx').then((m) => ({ default: m.InvitePage })));
const RechargePage = lazy(() => import('./pages/MemberPages.tsx').then((m) => ({ default: m.RechargePage })));
const OfferingPage = lazy(() => import('./pages/MemberPages.tsx').then((m) => ({ default: m.OfferingPage })));
const PalmPage = lazy(() => import('./pages/PalmPage.tsx').then((m) => ({ default: m.PalmPage })));
const DestinyPage = lazy(() => import('./pages/DestinyPage.tsx').then((m) => ({ default: m.DestinyPage })));
const BarrelDemoPage = lazy(() => import('./pages/BarrelDemoPage.tsx').then((m) => ({ default: m.BarrelDemoPage })));

function bootRoute(): RouteId {
  const hash = window.location.hash;
  if (hash.length > 1) {
    const route = readRoute(hash);
    window.history.replaceState(null, '', routePath(route));
    return route;
  }
  return readRoute(window.location.pathname);
}

export default function App() {
  const [page, setPage] = useState<RouteId>(bootRoute);
  useEffect(() => {
    const onPop = () => setPage(readRoute(window.location.pathname));
    const onHash = () => {
      if (window.location.hash.length <= 1) return;
      const route = readRoute(window.location.hash);
      window.history.replaceState(null, '', routePath(route));
      setPage(route);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);
  useEffect(() => { applySeo(page); }, [page]);
  function go(id: RouteId) {
    const path = routePath(id);
    if (window.location.pathname !== path) window.history.pushState(null, '', path);
    setPage(id);
    window.scrollTo(0, 0);
  }
  const feature = page.startsWith('group-') ? null : page;
  return (
    <ProfileProvider>
      <AccountProvider>
      <Shell page={page} go={go}>
        <Suspense fallback={<p className="note">正在打开这一页…</p>}>
          {page === 'desk' && <DeskPage go={go} />}
          {page.startsWith('group-') && <GroupPage slug={page.slice('group-'.length) as 'mingli' | 'zhanbu' | 'qianpai' | 'tangwu'} go={go} />}
          {feature === 'shushu' && <ShushuPage go={go} />}
          {feature === 'records' && <RecordsPage />}
          {feature === 'bazi' && <BaziPage />}
          {feature === 'ziwei' && <ZiweiPage />}
          {feature === 'qimen' && <QimenPage />}
          {feature === 'fengshui' && <FengshuiPage />}
          {feature === 'almanac' && <AlmanacPage />}
          {feature === 'lots' && <LotsPage />}
          {feature === 'dreams' && <DreamsPage />}
          {feature === 'naming' && <NamingPage />}
          {feature === 'match' && <MatchPage />}
          {feature === 'liuyao' && <LiuyaoPage />}
          {feature === 'tarot' && <TarotPage />}
          {feature === 'lantern' && <LanternPage go={go} />}
          {feature === 'quiet' && <QuietPage />}
          {feature === 'meihua' && <MeihuaPage />}
          {feature === 'liuren' && <LiurenPage />}
          {feature === 'xiaoliuren' && <XiaoPage />}
          {feature === 'lenormand' && <LenoPage />}
          {feature === 'astro' && <AstroPage />}
          {feature === 'zheri' && <ZheriPage />}
          {feature === 'kline' && <KlinePage />}
          {feature === 'about' && <ProsePage id="about" />}
          {feature === 'guide' && <ProsePage id="guide" />}
          {feature === 'terms' && <ProsePage id="terms" />}
          {feature === 'privacy' && <ProsePage id="privacy" />}
          {feature === 'method' && <ProsePage id="method" />}
          {feature === 'faq' && <FaqPage />}
          {feature === 'contact' && <ContactPage />}
          {feature === 'sitemap' && <SitemapPage go={go} />}
          {feature === 'account' && <AccountPage go={go} />}
          {feature === 'invite' && <InvitePage />}
          {feature === 'recharge' && <RechargePage />}
          {feature === 'offering' && <OfferingPage />}
          {feature === 'palm' && <PalmPage />}
          {feature === 'xiangwei' && <XiangweiPage go={go} />}
          {feature === 'destiny' && <DestinyPage go={go} />}
          {feature === 'barrel' && <BarrelDemoPage />}
          {feature === 'unknown' && <NotFoundPage go={go} />}
        </Suspense>
      </Shell>
      </AccountProvider>
    </ProfileProvider>
  );
}
